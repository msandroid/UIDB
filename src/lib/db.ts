import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type {
  CodeSnippet,
  Collection,
  DatabaseStats,
  FacetCount,
  GalleryItem,
  GuideItem,
  LinkedGuideSummary,
  MediaAsset,
  ResourceItem,
} from './types';
import { classifyGalleryItem, expandSearchTerms, parseStylePrompt } from './taxonomy';

const DATA_DIR = path.join(process.cwd(), 'data');
export const MEDIA_DIR = path.join(DATA_DIR, 'media');
const DB_PATH = path.join(DATA_DIR, 'uidb.sqlite');

declare global {
  // eslint-disable-next-line no-var
  var __uidbInstance: DatabaseSync | undefined;
}

export function getDb(): DatabaseSync {
  if (!globalThis.__uidbInstance) {
    fs.mkdirSync(MEDIA_DIR, { recursive: true });
    const db = new DatabaseSync(DB_PATH);
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA busy_timeout = 5000;');
    db.exec('PRAGMA foreign_keys = ON;');
    initSchema(db);
    globalThis.__uidbInstance = db;
  }
  return globalThis.__uidbInstance;
}

function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS gallery_items (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'ui',
      categories_json TEXT NOT NULL DEFAULT '[]',
      author TEXT NOT NULL DEFAULT '',
      source_url TEXT NOT NULL DEFAULT '',
      source_domain TEXT NOT NULL DEFAULT '',
      published_at TEXT NOT NULL DEFAULT '',
      width INTEGER,
      height INTEGER,
      aspect_group TEXT NOT NULL DEFAULT '',
      cover_remote_url TEXT NOT NULL DEFAULT '',
      cover_local_path TEXT,
      video_remote_url TEXT,
      video_local_path TEXT,
      media_json TEXT NOT NULL DEFAULT '[]',
      description TEXT NOT NULL DEFAULT '',
      prompt_raw TEXT NOT NULL DEFAULT '',
      prompt_positive TEXT NOT NULL DEFAULT '',
      prompt_negative TEXT NOT NULL DEFAULT '',
      prompt_params TEXT NOT NULL DEFAULT '',
      ui_components_json TEXT NOT NULL DEFAULT '[]',
      platforms_json TEXT NOT NULL DEFAULT '[]',
      theme_tone TEXT NOT NULL DEFAULT '',
      material_traits_json TEXT NOT NULL DEFAULT '[]',
      color_tags_json TEXT NOT NULL DEFAULT '[]',
      manual_tags_json TEXT NOT NULL DEFAULT '[]',
      search_tokens TEXT NOT NULL DEFAULT '',
      is_favorite INTEGER NOT NULL DEFAULT 0,
      user_notes TEXT NOT NULL DEFAULT '',
      custom_code TEXT NOT NULL DEFAULT '',
      is_custom INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_gallery_category ON gallery_items(category);
    CREATE INDEX IF NOT EXISTS idx_gallery_published ON gallery_items(published_at DESC);
    CREATE INDEX IF NOT EXISTS idx_gallery_favorite ON gallery_items(is_favorite);

    CREATE VIRTUAL TABLE IF NOT EXISTS fts_items USING fts5(
      slug UNINDEXED,
      title,
      author,
      description,
      prompt_positive,
      tags_and_notes,
      tokenize = 'unicode61'
    );

    CREATE TABLE IF NOT EXISTS resources (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      resource_type TEXT NOT NULL DEFAULT 'dev',
      source_name TEXT NOT NULL DEFAULT '',
      original_url TEXT NOT NULL DEFAULT '',
      cover_remote_url TEXT NOT NULL DEFAULT '',
      cover_local_path TEXT,
      published_at TEXT NOT NULL DEFAULT '',
      user_notes TEXT NOT NULL DEFAULT '',
      is_favorite INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS guides (
      slug TEXT PRIMARY KEY,
      title_ja TEXT NOT NULL,
      title_en TEXT NOT NULL DEFAULT '',
      description_ja TEXT NOT NULL DEFAULT '',
      description_en TEXT NOT NULL DEFAULT '',
      published_at TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT '',
      tags_json TEXT NOT NULL DEFAULT '[]',
      body_markdown_ja TEXT NOT NULL DEFAULT '',
      body_markdown_en TEXT NOT NULL DEFAULT '',
      canonical_url TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS code_snippets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guide_slug TEXT NOT NULL REFERENCES guides(slug) ON DELETE CASCADE,
      language TEXT NOT NULL,
      heading TEXT NOT NULL DEFAULT '',
      code TEXT NOT NULL,
      order_index INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS guide_item_links (
      guide_slug TEXT NOT NULL REFERENCES guides(slug) ON DELETE CASCADE,
      item_slug TEXT NOT NULL,
      PRIMARY KEY (guide_slug, item_slug)
    );

    CREATE TABLE IF NOT EXISTS collections (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS collection_items (
      collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
      item_id TEXT NOT NULL REFERENCES gallery_items(id) ON DELETE CASCADE,
      added_at TEXT NOT NULL,
      PRIMARY KEY (collection_id, item_id)
    );

    CREATE TABLE IF NOT EXISTS sync_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      started_at TEXT NOT NULL,
      finished_at TEXT,
      gallery_total INTEGER NOT NULL DEFAULT 0,
      gallery_inserted INTEGER NOT NULL DEFAULT 0,
      gallery_updated INTEGER NOT NULL DEFAULT 0,
      images_downloaded INTEGER NOT NULL DEFAULT 0,
      resources_synced INTEGER NOT NULL DEFAULT 0,
      guides_synced INTEGER NOT NULL DEFAULT 0,
      snippets_extracted INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'running',
      message TEXT NOT NULL DEFAULT ''
    );
  `);
}

function safeJsonArray(val: unknown): string[] {
  if (typeof val !== 'string' || !val) return [];
  try {
    const parsed = JSON.parse(val);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function extractDomain(urlStr: string): string {
  if (!urlStr) return '';
  try {
    const u = new URL(urlStr);
    return u.hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function toMediaApiUrl(localRelPath: string | null | undefined, fallbackRemote: string): string {
  if (localRelPath) {
    const normalized = localRelPath.replace(/\\/g, '/').replace(/^\/+/, '');
    if (fs.existsSync(path.join(MEDIA_DIR, normalized))) {
      return `/api/media/${normalized}`;
    }
  }
  return fallbackRemote;
}

export function syncItemFts(db: DatabaseSync, slug: string): void {
  db.prepare('DELETE FROM fts_items WHERE slug = ?').run(slug);
  const row = db
    .prepare(
      `SELECT slug, title, author, description, prompt_positive, search_tokens, manual_tags_json, user_notes, custom_code
       FROM gallery_items WHERE slug = ?`
    )
    .get(slug) as Record<string, unknown> | undefined;
  if (!row) return;
  const manualTags = safeJsonArray(row.manual_tags_json).join(' ');
  const combinedTags = [row.search_tokens, manualTags, row.user_notes, row.custom_code]
    .filter(Boolean)
    .join(' ');
  db.prepare(
    `INSERT INTO fts_items (slug, title, author, description, prompt_positive, tags_and_notes)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    String(row.slug),
    String(row.title ?? ''),
    String(row.author ?? ''),
    String(row.description ?? ''),
    String(row.prompt_positive ?? ''),
    combinedTags
  );
}

function mapGalleryRow(
  row: Record<string, unknown>,
  collectionMap: Map<string, string[]>,
  linkedGuides?: LinkedGuideSummary[]
): GalleryItem {
  const id = String(row.id);
  const coverRemoteUrl = String(row.cover_remote_url ?? '');
  const coverLocalPath = row.cover_local_path ? String(row.cover_local_path) : null;
  const videoRemoteUrl = row.video_remote_url ? String(row.video_remote_url) : null;
  const videoLocalPath = row.video_local_path ? String(row.video_local_path) : null;
  const width = typeof row.width === 'number' ? row.width : null;
  const height = typeof row.height === 'number' ? row.height : null;

  const coverDisplayUrl = toMediaApiUrl(coverLocalPath, coverRemoteUrl);
  const videoDisplayUrl = videoRemoteUrl || videoLocalPath ? toMediaApiUrl(videoLocalPath, videoRemoteUrl ?? '') : null;

  let mediaList: MediaAsset[] = [];
  if (typeof row.media_json === 'string' && row.media_json) {
    try {
      const parsed = JSON.parse(row.media_json);
      if (Array.isArray(parsed)) mediaList = parsed;
    } catch {
      mediaList = [];
    }
  }
  if (mediaList.length === 0) {
    if (videoDisplayUrl) {
      mediaList.push({
        kind: 'video',
        url: videoRemoteUrl ?? videoDisplayUrl,
        localUrl: videoDisplayUrl,
        width,
        height,
      });
    }
    if (coverDisplayUrl) {
      mediaList.push({
        kind: 'image',
        url: coverRemoteUrl || coverDisplayUrl,
        localUrl: coverDisplayUrl,
        width,
        height,
      });
    }
  } else {
    mediaList = mediaList.map((m) => ({
      ...m,
      localUrl: m.kind === 'video' ? videoDisplayUrl ?? m.url : coverDisplayUrl || m.url,
    }));
  }

  return {
    id,
    slug: String(row.slug),
    title: String(row.title ?? ''),
    category: (String(row.category ?? 'ui') as 'ui' | 'art' | 'video'),
    categories: safeJsonArray(row.categories_json),
    author: String(row.author ?? ''),
    sourceUrl: String(row.source_url ?? ''),
    sourceDomain: String(row.source_domain ?? ''),
    publishedAt: String(row.published_at ?? ''),
    width,
    height,
    aspectGroup: String(row.aspect_group ?? ''),
    coverRemoteUrl,
    coverLocalPath,
    coverDisplayUrl,
    videoRemoteUrl,
    videoLocalPath,
    videoDisplayUrl,
    mediaList,
    description: String(row.description ?? ''),
    promptRaw: String(row.prompt_raw ?? ''),
    promptPositive: String(row.prompt_positive ?? ''),
    promptNegative: String(row.prompt_negative ?? ''),
    promptParams: String(row.prompt_params ?? ''),
    uiComponents: safeJsonArray(row.ui_components_json),
    platforms: safeJsonArray(row.platforms_json),
    themeTone: String(row.theme_tone ?? ''),
    materialTraits: safeJsonArray(row.material_traits_json),
    colorTags: safeJsonArray(row.color_tags_json),
    manualTags: safeJsonArray(row.manual_tags_json),
    isFavorite: Number(row.is_favorite) === 1,
    userNotes: String(row.user_notes ?? ''),
    customCode: String(row.custom_code ?? ''),
    isCustom: Number(row.is_custom) === 1,
    collectionIds: collectionMap.get(id) ?? [],
    linkedGuides,
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? ''),
  };
}

function getCollectionMembershipsMap(db: DatabaseSync): Map<string, string[]> {
  const rows = db.prepare('SELECT item_id, collection_id FROM collection_items').all() as Array<{
    item_id: string;
    collection_id: string;
  }>;
  const map = new Map<string, string[]>();
  for (const r of rows) {
    const arr = map.get(r.item_id) ?? [];
    arr.push(r.collection_id);
    map.set(r.item_id, arr);
  }
  return map;
}

export interface GalleryQueryFilters {
  q?: string;
  category?: string; // 'all' | 'ui' | 'art' | 'video'
  uiComponent?: string;
  platform?: string;
  themeTone?: string;
  materialTrait?: string;
  colorTag?: string;
  aspectGroup?: string;
  manualTag?: string;
  favoritesOnly?: boolean;
  hasPromptOnly?: boolean;
  hasCodeOnly?: boolean;
  collectionId?: string;
  sort?: 'latest' | 'oldest' | 'shuffle' | 'title';
  seed?: number;
  limit?: number;
  offset?: number;
}

export function queryGalleryItems(filters: GalleryQueryFilters): { items: GalleryItem[]; total: number } {
  const db = getDb();
  const where: string[] = [];
  const params: Array<string | number> = [];

  if (filters.category && filters.category !== 'all') {
    if (filters.category === 'video') {
      where.push(`(video_remote_url IS NOT NULL AND video_remote_url != '' OR category = 'video')`);
    } else {
      where.push(`category = ?`);
      params.push(filters.category);
    }
  }

  if (filters.uiComponent) {
    where.push(`ui_components_json LIKE ?`);
    params.push(`%"${filters.uiComponent}"%`);
  }
  if (filters.platform) {
    where.push(`platforms_json LIKE ?`);
    params.push(`%"${filters.platform}"%`);
  }
  if (filters.themeTone) {
    where.push(`theme_tone = ?`);
    params.push(filters.themeTone);
  }
  if (filters.materialTrait) {
    where.push(`material_traits_json LIKE ?`);
    params.push(`%"${filters.materialTrait}"%`);
  }
  if (filters.colorTag) {
    where.push(`color_tags_json LIKE ?`);
    params.push(`%"${filters.colorTag}"%`);
  }
  if (filters.aspectGroup) {
    where.push(`aspect_group = ?`);
    params.push(filters.aspectGroup);
  }
  if (filters.manualTag) {
    where.push(`manual_tags_json LIKE ?`);
    params.push(`%"${filters.manualTag}"%`);
  }
  if (filters.favoritesOnly) {
    where.push(`is_favorite = 1`);
  }
  if (filters.hasPromptOnly) {
    where.push(`prompt_positive != ''`);
  }
  if (filters.hasCodeOnly) {
    where.push(
      `(custom_code != '' OR slug IN (SELECT item_slug FROM guide_item_links))`
    );
  }
  if (filters.collectionId) {
    where.push(`id IN (SELECT item_id FROM collection_items WHERE collection_id = ?)`);
    params.push(filters.collectionId);
  }

  if (filters.q && filters.q.trim()) {
    const rawTerms = filters.q.trim().split(/[\s　]+/).filter(Boolean);
    for (const rawTerm of rawTerms) {
      const variants = expandSearchTerms(rawTerm);
      const subClauses: string[] = [];
      for (const v of variants) {
        const pat = `%${v}%`;
        subClauses.push(
          `(title LIKE ? OR author LIKE ? OR description LIKE ? OR prompt_raw LIKE ? OR search_tokens LIKE ? OR manual_tags_json LIKE ? OR user_notes LIKE ? OR custom_code LIKE ?)`
        );
        params.push(pat, pat, pat, pat, pat, pat, pat, pat);
      }
      where.push(`(${subClauses.join(' OR ')})`);
    }
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const countRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM gallery_items ${whereSql}`)
    .get(...params) as { cnt: number };

  let orderSql = `ORDER BY published_at DESC, slug ASC`;
  if (filters.sort === 'oldest') {
    orderSql = `ORDER BY published_at ASC, slug ASC`;
  } else if (filters.sort === 'title') {
    orderSql = `ORDER BY title COLLATE NOCASE ASC`;
  } else if (filters.sort === 'shuffle') {
    const seed = Math.abs(Math.floor(filters.seed ?? 42)) % 99991 || 42;
    // Deterministic hash order using SQLite unicode/length arithmetic
    orderSql = `ORDER BY ((UNICODE(SUBSTR(id, 1, 1)) * ${seed} + UNICODE(SUBSTR(slug, 1, 1)) * 31 + LENGTH(title) * 17) % 10007) ASC, id ASC`;
  }

  const limit = Math.min(Math.max(filters.limit ?? 60, 1), 300);
  const offset = Math.max(filters.offset ?? 0, 0);

  const rows = db
    .prepare(`SELECT * FROM gallery_items ${whereSql} ${orderSql} LIMIT ? OFFSET ?`)
    .all(...params, limit, offset) as Array<Record<string, unknown>>;

  const collectionMap = getCollectionMembershipsMap(db);
  // Also attach linked guides count/summaries efficiently
  const linkRows = db
    .prepare(
      `SELECT gil.item_slug, g.slug, g.title_ja, g.title_en, g.tags_json,
              (SELECT COUNT(*) FROM code_snippets cs WHERE cs.guide_slug = g.slug) AS snippet_count
       FROM guide_item_links gil
       JOIN guides g ON g.slug = gil.guide_slug`
    )
    .all() as Array<Record<string, unknown>>;

  const guideMap = new Map<string, LinkedGuideSummary[]>();
  for (const lr of linkRows) {
    const itemSlug = String(lr.item_slug);
    const list = guideMap.get(itemSlug) ?? [];
    list.push({
      slug: String(lr.slug),
      titleJa: String(lr.title_ja),
      titleEn: String(lr.title_en),
      tags: safeJsonArray(lr.tags_json),
      snippetCount: Number(lr.snippet_count ?? 0),
    });
    guideMap.set(itemSlug, list);
  }

  const items = rows.map((r) => mapGalleryRow(r, collectionMap, guideMap.get(String(r.slug)) ?? []));
  return { items, total: Number(countRow.cnt ?? 0) };
}

export function getGalleryItemBySlug(slug: string): GalleryItem | null {
  const db = getDb();
  const row = db.prepare(`SELECT * FROM gallery_items WHERE slug = ?`).get(slug) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;
  const collectionMap = getCollectionMembershipsMap(db);
  const linkRows = db
    .prepare(
      `SELECT g.slug, g.title_ja, g.title_en, g.tags_json,
              (SELECT COUNT(*) FROM code_snippets cs WHERE cs.guide_slug = g.slug) AS snippet_count
       FROM guide_item_links gil
       JOIN guides g ON g.slug = gil.guide_slug
       WHERE gil.item_slug = ?`
    )
    .all(slug) as Array<Record<string, unknown>>;
  const linkedGuides: LinkedGuideSummary[] = linkRows.map((lr) => ({
    slug: String(lr.slug),
    titleJa: String(lr.title_ja),
    titleEn: String(lr.title_en),
    tags: safeJsonArray(lr.tags_json),
    snippetCount: Number(lr.snippet_count ?? 0),
  }));
  return mapGalleryRow(row, collectionMap, linkedGuides);
}

export function updateGalleryItemUserFields(
  slug: string,
  patch: {
    isFavorite?: boolean;
    userNotes?: string;
    customCode?: string;
    manualTags?: string[];
    collectionIds?: string[];
  }
): GalleryItem | null {
  const db = getDb();
  const existing = db.prepare(`SELECT id, slug FROM gallery_items WHERE slug = ?`).get(slug) as
    | { id: string; slug: string }
    | undefined;
  if (!existing) return null;

  const now = new Date().toISOString();
  if (typeof patch.isFavorite === 'boolean') {
    db.prepare(`UPDATE gallery_items SET is_favorite = ?, updated_at = ? WHERE slug = ?`).run(
      patch.isFavorite ? 1 : 0,
      now,
      slug
    );
  }
  if (typeof patch.userNotes === 'string') {
    db.prepare(`UPDATE gallery_items SET user_notes = ?, updated_at = ? WHERE slug = ?`).run(
      patch.userNotes,
      now,
      slug
    );
  }
  if (typeof patch.customCode === 'string') {
    db.prepare(`UPDATE gallery_items SET custom_code = ?, updated_at = ? WHERE slug = ?`).run(
      patch.customCode,
      now,
      slug
    );
  }
  if (Array.isArray(patch.manualTags)) {
    const clean = [...new Set(patch.manualTags.map((t) => t.trim()).filter(Boolean))];
    db.prepare(`UPDATE gallery_items SET manual_tags_json = ?, updated_at = ? WHERE slug = ?`).run(
      JSON.stringify(clean),
      now,
      slug
    );
  }
  if (Array.isArray(patch.collectionIds)) {
    db.prepare(`DELETE FROM collection_items WHERE item_id = ?`).run(existing.id);
    const ins = db.prepare(
      `INSERT OR IGNORE INTO collection_items (collection_id, item_id, added_at) VALUES (?, ?, ?)`
    );
    for (const cid of patch.collectionIds) {
      ins.run(cid, existing.id, now);
    }
  }

  syncItemFts(db, slug);
  return getGalleryItemBySlug(slug);
}

export function createCustomGalleryItem(input: {
  title: string;
  category: 'ui' | 'art' | 'video';
  author?: string;
  sourceUrl?: string;
  coverRemoteUrl?: string;
  coverLocalPath?: string | null;
  videoRemoteUrl?: string | null;
  width?: number | null;
  height?: number | null;
  description?: string;
  promptRaw?: string;
  manualTags?: string[];
  userNotes?: string;
  customCode?: string;
}): GalleryItem {
  const db = getDb();
  const id = crypto.randomUUID();
  const baseSlug =
    input.title
      .toLowerCase()
      .replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9faf]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'custom-ui';
  const slug = `${baseSlug}-${id.slice(0, 6)}`;
  const now = new Date().toISOString();
  const parsedPrompt = parseStylePrompt(input.promptRaw ?? '');
  const classified = classifyGalleryItem({
    title: input.title,
    category: input.category,
    description: input.description ?? '',
    promptPositive: parsedPrompt.positive,
    promptParams: parsedPrompt.parameters,
    hasVideo: Boolean(input.videoRemoteUrl),
    width: input.width ?? null,
    height: input.height ?? null,
  });
  const manualTags = [...new Set((input.manualTags ?? []).map((t) => t.trim()).filter(Boolean))];

  db.prepare(
    `INSERT INTO gallery_items (
      id, slug, title, category, categories_json, author, source_url, source_domain,
      published_at, width, height, aspect_group, cover_remote_url, cover_local_path,
      video_remote_url, video_local_path, media_json, description,
      prompt_raw, prompt_positive, prompt_negative, prompt_params,
      ui_components_json, platforms_json, theme_tone, material_traits_json,
      color_tags_json, manual_tags_json, search_tokens,
      is_favorite, user_notes, custom_code, is_custom, created_at, updated_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, NULL, '[]', ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?,
      0, ?, ?, 1, ?, ?
    )`
  ).run(
    id,
    slug,
    input.title.trim(),
    input.category,
    JSON.stringify(classified.categoriesJa),
    (input.author ?? '自社・個人登録').trim(),
    (input.sourceUrl ?? '').trim(),
    extractDomain(input.sourceUrl ?? ''),
    now,
    input.width ?? null,
    input.height ?? null,
    classified.aspectGroup,
    (input.coverRemoteUrl ?? '').trim(),
    input.coverLocalPath ?? null,
    input.videoRemoteUrl ?? null,
    (input.description ?? '').trim(),
    parsedPrompt.raw,
    parsedPrompt.positive,
    parsedPrompt.negative,
    parsedPrompt.parameters,
    JSON.stringify(classified.uiComponents),
    JSON.stringify(classified.platforms),
    classified.themeTone,
    JSON.stringify(classified.materialTraits),
    JSON.stringify(classified.colorTags),
    JSON.stringify(manualTags),
    classified.searchTokens,
    (input.userNotes ?? '').trim(),
    (input.customCode ?? '').trim(),
    now,
    now
  );

  syncItemFts(db, slug);
  return getGalleryItemBySlug(slug)!;
}

export function deleteCustomGalleryItem(slug: string): boolean {
  const db = getDb();
  const res = db.prepare(`DELETE FROM gallery_items WHERE slug = ? AND is_custom = 1`).run(slug);
  if (res.changes > 0) {
    db.prepare(`DELETE FROM fts_items WHERE slug = ?`).run(slug);
    return true;
  }
  return false;
}

export function queryResources(filters?: { q?: string; type?: string }): ResourceItem[] {
  const db = getDb();
  const where: string[] = [];
  const params: string[] = [];
  if (filters?.type && filters.type !== 'all') {
    where.push(`resource_type = ?`);
    params.push(filters.type);
  }
  if (filters?.q && filters.q.trim()) {
    const pat = `%${filters.q.trim()}%`;
    where.push(`(title LIKE ? OR subtitle LIKE ? OR source_name LIKE ? OR user_notes LIKE ?)`);
    params.push(pat, pat, pat, pat);
  }
  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM resources ${whereSql} ORDER BY published_at DESC, title ASC`)
    .all(...params) as Array<Record<string, unknown>>;

  return rows.map((r) => {
    const coverRemote = String(r.cover_remote_url ?? '');
    const coverLocal = r.cover_local_path ? String(r.cover_local_path) : null;
    const rType = String(r.resource_type ?? 'dev') === 'design' ? 'design' : 'dev';
    return {
      id: String(r.id),
      slug: String(r.slug),
      title: String(r.title ?? ''),
      subtitle: String(r.subtitle ?? ''),
      resourceType: rType,
      resourceTypeLabel: rType === 'design' ? 'デザイン素材' : '開発ライブラリ',
      sourceName: String(r.source_name ?? ''),
      originalUrl: String(r.original_url ?? ''),
      coverRemoteUrl: coverRemote,
      coverLocalPath: coverLocal,
      coverDisplayUrl: toMediaApiUrl(coverLocal, coverRemote),
      publishedAt: String(r.published_at ?? ''),
      userNotes: String(r.user_notes ?? ''),
      isFavorite: Number(r.is_favorite) === 1,
    };
  });
}

export function queryGuides(filters?: { q?: string; tag?: string }): GuideItem[] {
  const db = getDb();
  const where: string[] = [];
  const params: string[] = [];
  if (filters?.tag && filters.tag !== 'all') {
    where.push(`tags_json LIKE ?`);
    params.push(`%"${filters.tag}"%`);
  }
  if (filters?.q && filters.q.trim()) {
    const terms = expandSearchTerms(filters.q);
    const sub: string[] = [];
    for (const t of terms) {
      const pat = `%${t}%`;
      sub.push(
        `(title_ja LIKE ? OR title_en LIKE ? OR description_ja LIKE ? OR body_markdown_ja LIKE ? OR tags_json LIKE ?)`
      );
      params.push(pat, pat, pat, pat, pat);
    }
    where.push(`(${sub.join(' OR ')})`);
  }
  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM guides ${whereSql} ORDER BY published_at DESC, slug ASC`)
    .all(...params) as Array<Record<string, unknown>>;

  const snippetRows = db
    .prepare(
      `SELECT cs.*, g.title_ja AS guide_title_ja
       FROM code_snippets cs
       JOIN guides g ON g.slug = cs.guide_slug
       ORDER BY cs.guide_slug, cs.order_index ASC`
    )
    .all() as Array<Record<string, unknown>>;

  const snippetMap = new Map<string, CodeSnippet[]>();
  for (const sr of snippetRows) {
    const gs = String(sr.guide_slug);
    const arr = snippetMap.get(gs) ?? [];
    arr.push({
      id: Number(sr.id),
      guideSlug: gs,
      guideTitleJa: String(sr.guide_title_ja ?? ''),
      language: String(sr.language ?? 'text'),
      heading: String(sr.heading ?? ''),
      code: String(sr.code ?? ''),
      orderIndex: Number(sr.order_index ?? 0),
    });
    snippetMap.set(gs, arr);
  }

  const linkRows = db.prepare(`SELECT guide_slug, item_slug FROM guide_item_links`).all() as Array<{
    guide_slug: string;
    item_slug: string;
  }>;
  const linkMap = new Map<string, string[]>();
  for (const lr of linkRows) {
    const arr = linkMap.get(lr.guide_slug) ?? [];
    arr.push(lr.item_slug);
    linkMap.set(lr.guide_slug, arr);
  }

  return rows.map((r) => {
    const slug = String(r.slug);
    return {
      slug,
      titleJa: String(r.title_ja ?? ''),
      titleEn: String(r.title_en ?? ''),
      descriptionJa: String(r.description_ja ?? ''),
      descriptionEn: String(r.description_en ?? ''),
      publishedAt: String(r.published_at ?? ''),
      updatedAt: String(r.updated_at ?? ''),
      tags: safeJsonArray(r.tags_json),
      bodyMarkdownJa: String(r.body_markdown_ja ?? ''),
      bodyMarkdownEn: String(r.body_markdown_en ?? ''),
      canonicalUrl: String(r.canonical_url ?? ''),
      snippets: snippetMap.get(slug) ?? [],
      linkedGallerySlugs: linkMap.get(slug) ?? [],
    };
  });
}

export function listCollections(): Collection[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT c.*,
              (SELECT COUNT(*) FROM collection_items ci WHERE ci.collection_id = c.id) AS item_count
       FROM collections c
       ORDER BY c.updated_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  return rows.map((r) => {
    const cid = String(r.id);
    const previews = db
      .prepare(
        `SELECT gi.cover_local_path, gi.cover_remote_url
         FROM collection_items ci
         JOIN gallery_items gi ON gi.id = ci.item_id
         WHERE ci.collection_id = ?
         ORDER BY ci.added_at DESC
         LIMIT 4`
      )
      .all(cid) as Array<{ cover_local_path: string | null; cover_remote_url: string }>;

    return {
      id: cid,
      name: String(r.name),
      description: String(r.description ?? ''),
      itemCount: Number(r.item_count ?? 0),
      coverPreviewUrls: previews.map((p) => toMediaApiUrl(p.cover_local_path, p.cover_remote_url)),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  });
}

export function createCollection(name: string, description = ''): Collection {
  const db = getDb();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO collections (id, name, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`
  ).run(id, name.trim(), description.trim(), now, now);
  return {
    id,
    name: name.trim(),
    description: description.trim(),
    itemCount: 0,
    coverPreviewUrls: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function deleteCollection(id: string): boolean {
  const db = getDb();
  const res = db.prepare(`DELETE FROM collections WHERE id = ?`).run(id);
  return res.changes > 0;
}

export function toggleCollectionItem(collectionId: string, itemId: string): boolean {
  const db = getDb();
  const now = new Date().toISOString();
  const exists = db
    .prepare(`SELECT 1 FROM collection_items WHERE collection_id = ? AND item_id = ?`)
    .get(collectionId, itemId);
  if (exists) {
    db.prepare(`DELETE FROM collection_items WHERE collection_id = ? AND item_id = ?`).run(
      collectionId,
      itemId
    );
    db.prepare(`UPDATE collections SET updated_at = ? WHERE id = ?`).run(now, collectionId);
    return false;
  } else {
    db.prepare(`INSERT INTO collection_items (collection_id, item_id, added_at) VALUES (?, ?, ?)`).run(
      collectionId,
      itemId,
      now
    );
    db.prepare(`UPDATE collections SET updated_at = ? WHERE id = ?`).run(now, collectionId);
    return true;
  }
}

function tallyJsonArrays(rows: Array<Record<string, unknown>>, col: string): FacetCount[] {
  const counts = new Map<string, number>();
  for (const r of rows) {
    for (const v of safeJsonArray(r[col])) {
      counts.set(v, (counts.get(v) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, 'ja'));
}

function tallyStrings(rows: Array<Record<string, unknown>>, col: string): FacetCount[] {
  const counts = new Map<string, number>();
  for (const r of rows) {
    const v = String(r[col] ?? '').trim();
    if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, 'ja'));
}

export function getDatabaseStats(): DatabaseStats {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT category, video_remote_url, prompt_positive, is_favorite, is_custom,
              ui_components_json, platforms_json, theme_tone, material_traits_json,
              color_tags_json, aspect_group, manual_tags_json
       FROM gallery_items`
    )
    .all() as Array<Record<string, unknown>>;

  let uiCount = 0;
  let artCount = 0;
  let videoCount = 0;
  let promptCount = 0;
  let favoriteCount = 0;
  let customCount = 0;

  for (const r of rows) {
    if (r.category === 'ui') uiCount++;
    if (r.category === 'art') artCount++;
    if ((r.video_remote_url && String(r.video_remote_url) !== '') || r.category === 'video') {
      videoCount++;
    }
    if (r.prompt_positive && String(r.prompt_positive) !== '') promptCount++;
    if (Number(r.is_favorite) === 1) favoriteCount++;
    if (Number(r.is_custom) === 1) customCount++;
  }

  const resourceCount = Number(
    (db.prepare(`SELECT COUNT(*) AS c FROM resources`).get() as { c: number }).c
  );
  const guideCount = Number(
    (db.prepare(`SELECT COUNT(*) AS c FROM guides`).get() as { c: number }).c
  );
  const snippetCount = Number(
    (db.prepare(`SELECT COUNT(*) AS c FROM code_snippets`).get() as { c: number }).c
  );
  const collectionCount = Number(
    (db.prepare(`SELECT COUNT(*) AS c FROM collections`).get() as { c: number }).c
  );
  const lastSyncRow = db
    .prepare(`SELECT finished_at FROM sync_runs WHERE status = 'completed' ORDER BY id DESC LIMIT 1`)
    .get() as { finished_at: string } | undefined;

  return {
    totalItems: rows.length,
    uiCount,
    artCount,
    videoCount,
    promptCount,
    favoriteCount,
    customCount,
    resourceCount,
    guideCount,
    snippetCount,
    collectionCount,
    lastSyncedAt: lastSyncRow?.finished_at ?? null,
    facets: {
      uiComponents: tallyJsonArrays(rows, 'ui_components_json'),
      platforms: tallyJsonArrays(rows, 'platforms_json'),
      themeTones: tallyStrings(rows, 'theme_tone'),
      materialTraits: tallyJsonArrays(rows, 'material_traits_json'),
      colorTags: tallyJsonArrays(rows, 'color_tags_json'),
      aspectGroups: tallyStrings(rows, 'aspect_group'),
      manualTags: tallyJsonArrays(rows, 'manual_tags_json'),
    },
  };
}

export function buildAgentSpecMarkdown(item: GalleryItem): string {
  const lines: string[] = [
    `# UIデザイン仕様書: ${item.title}`,
    ``,
    `## 基本メタデータ`,
    `- スラッグ: \`${item.slug}\``,
    `- 制作者: ${item.author || '不明'}`,
    `- カテゴリ: ${item.categories.join(' / ')}`,
    `- 解像度: ${item.width && item.height ? `${item.width} x ${item.height}` : '未指定'} (${item.aspectGroup})`,
    `- 出典URL: ${item.sourceUrl || `https://liquidglassdesign.com/gallery/${item.slug}`}`,
    ``,
    `## UI構造・分類プロファイル`,
    `- UI部品種別: ${item.uiComponents.join('、') || 'なし'}`,
    `- 想定プラットフォーム: ${item.platforms.join('、') || '汎用'}`,
    `- 明暗テーマ: ${item.themeTone}`,
    `- 材質・光学特性: ${item.materialTraits.join('、') || 'なし'}`,
    `- 配色傾向: ${item.colorTags.join('、') || '指定なし'}`,
  ];

  if (item.manualTags.length > 0) {
    lines.push(`- カスタムタグ: ${item.manualTags.join('、')}`);
  }

  if (item.description) {
    lines.push(``, `## 作品解説`, item.description);
  }

  if (item.promptPositive) {
    lines.push(
      ``,
      `## ビジュアル生成スタイルプロンプト`,
      `### ポジティブ指定`,
      '```text',
      item.promptPositive,
      '```'
    );
    if (item.promptNegative) {
      lines.push(`### ネガティブ指定（除外要素）`, '```text', item.promptNegative, '```');
    }
    if (item.promptParams) {
      lines.push(`### 推奨パラメータ`, `\`${item.promptParams}\``);
    }
  }

  if (item.userNotes) {
    lines.push(``, `## 設計メモ`, item.userNotes);
  }

  if (item.customCode) {
    lines.push(``, `## 紐付け実装コード`, '```', item.customCode, '```');
  }

  if (item.linkedGuides && item.linkedGuides.length > 0) {
    lines.push(``, `## 関連する実装ガイド記事`);
    for (const g of item.linkedGuides) {
      lines.push(`- ${g.titleJa} (\`/guides/${g.slug}\`, コード断片 ${g.snippetCount} 件)`);
    }
  }

  return lines.join('\n');
}

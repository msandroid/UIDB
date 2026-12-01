import fs from 'node:fs';
import path from 'node:path';
import { getDb, MEDIA_DIR, extractDomain, syncItemFts } from './db';
import { classifyGalleryItem, parseStylePrompt } from './taxonomy';
import type { SyncRunResult } from './types';

const BASE_URL = 'https://liquidglassdesign.com';
const USER_AGENT = 'LiquidGlassUIDB-LocalSync/1.0';

async function fetchText(url: string, retries = 2): Promise<string> {
  let lastErr: unknown;
  for (let i = 0; i <= retries; i++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} for ${url}`);
      }
      return await res.text();
    } catch (err) {
      lastErr = err;
      if (i < retries) {
        await new Promise((r) => setTimeout(r, 500 * (i + 1)));
      }
    }
  }
  throw lastErr;
}

async function downloadFileIfMissing(remoteUrl: string, subDir: string, baseName: string): Promise<{ relPath: string | null; downloaded: boolean }> {
  if (!remoteUrl || !remoteUrl.startsWith('http')) {
    return { relPath: null, downloaded: false };
  }
  let ext = '.webp';
  try {
    const pathname = new URL(remoteUrl).pathname;
    const parsedExt = path.extname(pathname).toLowerCase();
    if (['.webp', '.png', '.jpg', '.jpeg', '.gif', '.avif', '.svg', '.mp4', '.webm'].includes(parsedExt)) {
      ext = parsedExt;
    }
  } catch {
    ext = '.webp';
  }

  const safeBase = baseName.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
  const relPath = `${subDir}/${safeBase}${ext}`;
  const fullPath = path.join(MEDIA_DIR, relPath);

  if (fs.existsSync(fullPath) && fs.statSync(fullPath).size > 128) {
    return { relPath, downloaded: false };
  }

  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  try {
    const res = await fetch(remoteUrl, { headers: { 'User-Agent': USER_AGENT } });
    if (!res.ok) return { relPath: null, downloaded: false };
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 128) return { relPath: null, downloaded: false };
    fs.writeFileSync(fullPath, buf);
    return { relPath, downloaded: true };
  } catch {
    return { relPath: null, downloaded: false };
  }
}

export function extractRscText(html: string): string {
  const chunks: string[] = [];
  const re = /self\.__next_f\.push\(\[1,"((?:\\.|[^"\\])*)"\]\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    try {
      chunks.push(JSON.parse(`"${m[1]}"`));
    } catch {
      // ignore malformed chunk
    }
  }
  return chunks.join('');
}

export function extractBalancedJson<T = unknown>(text: string, marker: string, startIndex = 0): T | null {
  const idx = text.indexOf(marker, startIndex);
  if (idx === -1) return null;
  let pos = idx + marker.length;
  while (pos < text.length && /\s/.test(text[pos])) pos++;
  const openChar = text[pos];
  if (openChar !== '{' && openChar !== '[') return null;
  const closeChar = openChar === '{' ? '}' : ']';

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = pos; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === openChar) {
      depth++;
    } else if (ch === closeChar) {
      depth--;
      if (depth === 0) {
        const jsonStr = text.slice(pos, i + 1);
        try {
          return JSON.parse(jsonStr) as T;
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

function extractJsonLdCreativeWork(html: string): Record<string, unknown> | null {
  const re = /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    try {
      const obj = JSON.parse(m[1]) as Record<string, unknown>;
      if (obj['@type'] === 'CreativeWork') return obj;
    } catch {
      // continue
    }
  }
  return null;
}

async function runPool<T, R>(items: T[], concurrency: number, worker: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  async function next(): Promise<void> {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx], idx);
    }
  }
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => next());
  await Promise.all(workers);
  return results;
}

interface RawCatalogItem {
  id: string;
  slug: string;
  title: string;
  category: string;
  rawTag?: string;
  coverUrl: string;
  width: number | null;
  height: number | null;
  author: string;
  sourceUrl: string;
  videoUrl: string | null;
  publishedAt: string;
  description: string;
  stylePrompt: string;
}

function parseFrontmatterAndBody(md: string): { meta: Record<string, unknown>; body: string } {
  const trimmed = md.replace(/^\uFEFF/, '');
  const fmMatch = trimmed.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!fmMatch) {
    return { meta: {}, body: trimmed };
  }
  const yamlBlock = fmMatch[1];
  const body = fmMatch[2].trim();
  const meta: Record<string, unknown> = {};

  for (const line of yamlBlock.split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z0-9_-]+):\s*(.+)$/);
    if (!kv) continue;
    const key = kv[1];
    const val = kv[2].trim();
    if (val.startsWith('[') && val.endsWith(']')) {
      try {
        meta[key] = JSON.parse(val);
      } catch {
        meta[key] = [];
      }
    } else {
      meta[key] = val.replace(/^["']|["']$/g, '');
    }
  }
  return { meta, body };
}

function extractCodeBlocksFromMarkdown(md: string): Array<{ language: string; heading: string; code: string }> {
  const lines = md.split(/\r?\n/);
  let currentHeading = '';
  let inFence = false;
  let fenceLang = 'text';
  let buffer: string[] = [];
  const snippets: Array<{ language: string; heading: string; code: string }> = [];

  for (const line of lines) {
    if (!inFence) {
      const hMatch = line.match(/^#{2,3}\s+(.+)$/);
      if (hMatch) {
        currentHeading = hMatch[1].trim();
        continue;
      }
      const openFence = line.match(/^```([a-zA-Z0-9_-]*)\s*$/);
      if (openFence) {
        inFence = true;
        fenceLang = (openFence[1] || 'text').toLowerCase();
        buffer = [];
      }
    } else {
      if (/^```\s*$/.test(line)) {
        inFence = false;
        const code = buffer.join('\n').trim();
        if (code.length > 0) {
          snippets.push({
            language: fenceLang,
            heading: currentHeading,
            code,
          });
        }
      } else {
        buffer.push(line);
      }
    }
  }
  return snippets;
}

function htmlMainToCleanMarkdown(html: string): { title: string; description: string; markdown: string } {
  const titleMatch = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const metaDesc = html.match(/<meta[^>]*name="description"[^>]*content="([^"]*)"/i);
  const mainMatch = html.match(/<main[\s\S]*?<\/main>/i);
  const rawMain = mainMatch ? mainMatch[0] : html;

  let text = rawMain
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<nav[\s\S]*?<\/nav>/gi, '')
    .replace(/<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/gi, (_m, code) => {
      const cleanCode = String(code)
        .replace(/<[^>]+>/g, '')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&')
        .replace(/&#x27;/g, "'")
        .replace(/&quot;/g, '"');
      return `\n\`\`\`\n${cleanCode.trim()}\n\`\`\`\n`;
    })
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, '\n# $1\n')
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '\n## $1\n')
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, '\n### $1\n')
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '- $1\n')
    .replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, '\n$1\n')
    .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, '`$1`')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const cleanTitle = (titleMatch ? titleMatch[1].replace(/<[^>]+>/g, '') : 'Liquid Glassとは？').trim();
  const cleanDesc = (metaDesc ? metaDesc[1] : '').trim();
  return { title: cleanTitle, description: cleanDesc, markdown: text };
}

let activeSyncPromise: Promise<SyncRunResult> | null = null;

export function isSyncRunning(): boolean {
  return activeSyncPromise !== null;
}

export async function runDatabaseSync(options?: {
  forceDetailRefresh?: boolean;
  onLog?: (msg: string) => void;
}): Promise<SyncRunResult> {
  if (activeSyncPromise) {
    return activeSyncPromise;
  }

  activeSyncPromise = executeSyncInternal(options).finally(() => {
    activeSyncPromise = null;
  });
  return activeSyncPromise;
}

async function executeSyncInternal(options?: {
  forceDetailRefresh?: boolean;
  onLog?: (msg: string) => void;
}): Promise<SyncRunResult> {
  const log = options?.onLog ?? ((m: string) => console.log(m));
  const db = getDb();
  const startedAt = new Date().toISOString();

  const runInsert = db
    .prepare(`INSERT INTO sync_runs (started_at, status, message) VALUES (?, 'running', '同期処理を開始しました')`)
    .run(startedAt);
  const runId = Number(runInsert.lastInsertRowid);

  let galleryInserted = 0;
  let galleryUpdated = 0;
  let imagesDownloaded = 0;
  let resourcesSynced = 0;
  let guidesSynced = 0;
  let snippetsExtracted = 0;

  try {
    log('[INFO] Fetching catalog index from /prompts and /gallery...');
    const [promptsHtml, galleryIndexHtml, homeHtml, artHtml] = await Promise.all([
      fetchText(`${BASE_URL}/prompts`),
      fetchText(`${BASE_URL}/gallery`),
      fetchText(`${BASE_URL}/ui`),
      fetchText(`${BASE_URL}/art`),
    ]);

    const catalogMap = new Map<string, RawCatalogItem>();

    // 1. Parse /prompts RSC items (208 items with stylePrompt + cover dimensions)
    const promptsRsc = extractRscText(promptsHtml);
    const promptItems = extractBalancedJson<Array<Record<string, unknown>>>(promptsRsc, '"items":') ?? [];
    for (const raw of promptItems) {
      const slug = String(raw.slug ?? '');
      if (!slug) continue;
      const cover = (raw.cover ?? {}) as Record<string, unknown>;
      catalogMap.set(slug, {
        id: String(raw.id ?? slug),
        slug,
        title: String(raw.title ?? slug),
        category: String(raw.category ?? 'ui'),
        coverUrl: String(cover.url ?? ''),
        width: typeof cover.width === 'number' ? cover.width : null,
        height: typeof cover.height === 'number' ? cover.height : null,
        author: String(raw.author ?? ''),
        sourceUrl: '',
        videoUrl: raw.videoUrl ? String(raw.videoUrl) : null,
        publishedAt: String(raw.publishedAt ?? ''),
        description: '',
        stylePrompt: String(raw.stylePrompt ?? ''),
      });
    }

    // 2. Parse /ui and /art initialItems for any item without prompt
    for (const pageHtml of [homeHtml, artHtml]) {
      const rsc = extractRscText(pageHtml);
      const initItems = extractBalancedJson<Array<Record<string, unknown>>>(rsc, '"initialItems":') ?? [];
      for (const raw of initItems) {
        const slug = String(raw.slug ?? '');
        if (!slug) continue;
        const cover = (raw.cover ?? {}) as Record<string, unknown>;
        const existing = catalogMap.get(slug);
        if (!existing) {
          catalogMap.set(slug, {
            id: String(raw.id ?? slug),
            slug,
            title: String(raw.title ?? slug),
            category: String(raw.category ?? 'ui'),
            coverUrl: String(cover.url ?? ''),
            width: typeof cover.width === 'number' ? cover.width : null,
            height: typeof cover.height === 'number' ? cover.height : null,
            author: String(raw.author ?? ''),
            sourceUrl: '',
            videoUrl: raw.videoUrl ? String(raw.videoUrl) : null,
            publishedAt: String(raw.publishedAt ?? ''),
            description: '',
            stylePrompt: '',
          });
        } else {
          if (!existing.coverUrl && cover.url) existing.coverUrl = String(cover.url);
          if (!existing.width && typeof cover.width === 'number') existing.width = cover.width;
          if (!existing.height && typeof cover.height === 'number') existing.height = cover.height;
          if (!existing.videoUrl && raw.videoUrl) existing.videoUrl = String(raw.videoUrl);
        }
      }
    }

    // 3. Ensure every slug on /gallery A-Z index is included
    const indexSlugs = [
      ...new Set([...galleryIndexHtml.matchAll(/href="\/gallery\/([^"?#]+)"/g)].map((m) => decodeURIComponent(m[1]))),
    ];
    for (const slug of indexSlugs) {
      if (!catalogMap.has(slug)) {
        catalogMap.set(slug, {
          id: slug,
          slug,
          title: slug,
          category: 'ui',
          coverUrl: '',
          width: null,
          height: null,
          author: '',
          sourceUrl: '',
          videoUrl: null,
          publishedAt: '',
          description: '',
          stylePrompt: '',
        });
      }
    }

    log(`[INFO] Discovered ${catalogMap.size} unique gallery works.`);

    // Check which slugs need detail page fetch (missing source_url/description in DB or forceDetailRefresh)
    const existingDbRows = db
      .prepare(`SELECT slug, source_url, description, cover_local_path, is_custom FROM gallery_items`)
      .all() as Array<{
      slug: string;
      source_url: string;
      description: string;
      cover_local_path: string | null;
      is_custom: number;
    }>;
    const existingMap = new Map(existingDbRows.map((r) => [r.slug, r]));

    const slugsToEnrich = [...catalogMap.keys()].filter((slug) => {
      if (options?.forceDetailRefresh) return true;
      const row = existingMap.get(slug);
      if (!row) return true;
      if (!row.source_url) return true;
      return false;
    });

    if (slugsToEnrich.length > 0) {
      log(`[INFO] Fetching detail pages for ${slugsToEnrich.length} items (concurrency=12)...`);
      await runPool(slugsToEnrich, 12, async (slug, idx) => {
        const entry = catalogMap.get(slug)!;
        try {
          const detailHtml = await fetchText(`${BASE_URL}/gallery/${encodeURIComponent(slug)}`);
          const rsc = extractRscText(detailHtml);
          const initDetail = extractBalancedJson<{ item?: Record<string, unknown> }>(rsc, '"initialDetail":');
          const dItem = initDetail?.item;

          if (dItem) {
            if (dItem.id) entry.id = String(dItem.id);
            if (dItem.title) entry.title = String(dItem.title);
            if (dItem.category) entry.category = String(dItem.category);
            if (dItem.rawTag) entry.rawTag = String(dItem.rawTag);
            if (dItem.author) entry.author = String(dItem.author);
            if (dItem.source) entry.sourceUrl = String(dItem.source);
            if (dItem.videoUrl) entry.videoUrl = String(dItem.videoUrl);
            if (dItem.publishedAt) entry.publishedAt = String(dItem.publishedAt);
            if (dItem.stylePrompt) entry.stylePrompt = String(dItem.stylePrompt);
            const desc = String(dItem.bodyMarkdown || dItem.description || '').trim();
            if (desc) entry.description = desc;

            if (typeof dItem.cover === 'object' && dItem.cover !== null) {
              const c = dItem.cover as Record<string, unknown>;
              if (c.url) entry.coverUrl = String(c.url);
              if (typeof c.width === 'number') entry.width = c.width;
              if (typeof c.height === 'number') entry.height = c.height;
            }
          }

          // Fallback to JSON-LD CreativeWork if any key field is still blank
          const ld = extractJsonLdCreativeWork(detailHtml);
          if (ld) {
            if (!entry.sourceUrl && ld.sameAs) entry.sourceUrl = String(ld.sameAs);
            if (!entry.description && ld.description) entry.description = String(ld.description).trim();
            if (!entry.publishedAt && ld.datePublished) entry.publishedAt = String(ld.datePublished);
            if (!entry.coverUrl && typeof ld.image === 'object' && ld.image !== null) {
              const imgObj = ld.image as Record<string, unknown>;
              if (imgObj.url) entry.coverUrl = String(imgObj.url);
            }
            if (!entry.videoUrl && typeof ld.video === 'object' && ld.video !== null) {
              const vidObj = ld.video as Record<string, unknown>;
              if (vidObj.contentUrl) entry.videoUrl = String(vidObj.contentUrl);
            }
          }
        } catch (err) {
          log(`[WARN] Detail fetch skipped for ${slug}: ${String(err)}`);
        }
        if ((idx + 1) % 50 === 0 || idx + 1 === slugsToEnrich.length) {
          log(`[INFO] Enriched ${idx + 1}/${slugsToEnrich.length} detail pages.`);
        }
      });
    }

    // 4. Download cover still images locally (concurrency=12)
    const allCatalogItems = [...catalogMap.values()];
    const localCoverMap = new Map<string, string | null>();
    log(`[INFO] Verifying/downloading still images for ${allCatalogItems.length} gallery items...`);
    await runPool(allCatalogItems, 12, async (item) => {
      if (!item.coverUrl) {
        localCoverMap.set(item.slug, null);
        return;
      }
      const dl = await downloadFileIfMissing(item.coverUrl, 'gallery', item.id || item.slug);
      localCoverMap.set(item.slug, dl.relPath);
      if (dl.downloaded) imagesDownloaded++;
    });

    // 5. Upsert all gallery items into SQLite (preserving user fields!)
    const now = new Date().toISOString();
    const insertStmt = db.prepare(`
      INSERT INTO gallery_items (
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
        ?, '[]', ?,
        0, '', '', 0, ?, ?
      )
    `);

    const updateStmt = db.prepare(`
      UPDATE gallery_items SET
        title = ?,
        category = ?,
        categories_json = ?,
        author = ?,
        source_url = CASE WHEN ? != '' THEN ? ELSE source_url END,
        source_domain = CASE WHEN ? != '' THEN ? ELSE source_domain END,
        published_at = CASE WHEN ? != '' THEN ? ELSE published_at END,
        width = COALESCE(?, width),
        height = COALESCE(?, height),
        aspect_group = ?,
        cover_remote_url = CASE WHEN ? != '' THEN ? ELSE cover_remote_url END,
        cover_local_path = COALESCE(?, cover_local_path),
        video_remote_url = COALESCE(?, video_remote_url),
        description = CASE WHEN ? != '' THEN ? ELSE description END,
        prompt_raw = CASE WHEN ? != '' THEN ? ELSE prompt_raw END,
        prompt_positive = CASE WHEN ? != '' THEN ? ELSE prompt_positive END,
        prompt_negative = CASE WHEN ? != '' THEN ? ELSE prompt_negative END,
        prompt_params = CASE WHEN ? != '' THEN ? ELSE prompt_params END,
        ui_components_json = ?,
        platforms_json = ?,
        theme_tone = ?,
        material_traits_json = ?,
        color_tags_json = ?,
        search_tokens = ?,
        updated_at = ?
      WHERE slug = ? AND is_custom = 0
    `);

    db.exec('BEGIN');
    try {
      for (const item of allCatalogItems) {
        const existing = existingMap.get(item.slug);
        if (existing?.is_custom === 1) continue;

        const effectiveDesc = item.description || existing?.description || '';
        const effectiveSource = item.sourceUrl || existing?.source_url || '';
        const parsedPrompt = parseStylePrompt(item.stylePrompt);
        const classified = classifyGalleryItem({
          title: item.title,
          category: item.category,
          rawTag: item.rawTag,
          description: effectiveDesc,
          promptPositive: parsedPrompt.positive,
          promptParams: parsedPrompt.parameters,
          hasVideo: Boolean(item.videoUrl),
          width: item.width,
          height: item.height,
        });
        const localCover = localCoverMap.get(item.slug) ?? existing?.cover_local_path ?? null;
        const domain = extractDomain(effectiveSource);

        if (!existing) {
          insertStmt.run(
            item.id,
            item.slug,
            item.title,
            item.category,
            JSON.stringify(classified.categoriesJa),
            item.author,
            effectiveSource,
            domain,
            item.publishedAt,
            item.width,
            item.height,
            classified.aspectGroup,
            item.coverUrl,
            localCover,
            item.videoUrl,
            effectiveDesc,
            parsedPrompt.raw,
            parsedPrompt.positive,
            parsedPrompt.negative,
            parsedPrompt.parameters,
            JSON.stringify(classified.uiComponents),
            JSON.stringify(classified.platforms),
            classified.themeTone,
            JSON.stringify(classified.materialTraits),
            JSON.stringify(classified.colorTags),
            classified.searchTokens,
            now,
            now
          );
          galleryInserted++;
        } else {
          updateStmt.run(
            item.title,
            item.category,
            JSON.stringify(classified.categoriesJa),
            item.author,
            effectiveSource,
            effectiveSource,
            domain,
            domain,
            item.publishedAt,
            item.publishedAt,
            item.width,
            item.height,
            classified.aspectGroup,
            item.coverUrl,
            item.coverUrl,
            localCover,
            item.videoUrl,
            effectiveDesc,
            effectiveDesc,
            parsedPrompt.raw,
            parsedPrompt.raw,
            parsedPrompt.positive,
            parsedPrompt.positive,
            parsedPrompt.negative,
            parsedPrompt.negative,
            parsedPrompt.parameters,
            parsedPrompt.parameters,
            JSON.stringify(classified.uiComponents),
            JSON.stringify(classified.platforms),
            classified.themeTone,
            JSON.stringify(classified.materialTraits),
            JSON.stringify(classified.colorTags),
            classified.searchTokens,
            now,
            item.slug
          );
          galleryUpdated++;
        }
        syncItemFts(db, item.slug);
      }
      db.exec('COMMIT');
    } catch (txErr) {
      db.exec('ROLLBACK');
      throw txErr;
    }

    // 6. Sync Resources (/resources)
    log('[INFO] Fetching /resources...');
    const resHtml = await fetchText(`${BASE_URL}/resources`);
    const resRsc = extractRscText(resHtml);
    const resItems = extractBalancedJson<Array<Record<string, unknown>>>(resRsc, '"items":') ?? [];

    for (const r of resItems) {
      const rSlug = String(r.slug ?? '');
      if (!rSlug) continue;
      const rId = String(r.id ?? rSlug);
      const coverObj = (r.cover ?? {}) as Record<string, unknown>;
      const coverUrl = String(coverObj.url ?? '');
      const dl = await downloadFileIfMissing(coverUrl, 'resources', rId);
      if (dl.downloaded) imagesDownloaded++;

      db.prepare(`
        INSERT INTO resources (
          id, slug, title, subtitle, resource_type, source_name, original_url,
          cover_remote_url, cover_local_path, published_at, user_notes, is_favorite, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', 0, ?)
        ON CONFLICT(slug) DO UPDATE SET
          title = excluded.title,
          subtitle = excluded.subtitle,
          resource_type = excluded.resource_type,
          source_name = excluded.source_name,
          original_url = excluded.original_url,
          cover_remote_url = excluded.cover_remote_url,
          cover_local_path = COALESCE(excluded.cover_local_path, resources.cover_local_path),
          published_at = excluded.published_at,
          updated_at = excluded.updated_at
      `).run(
        rId,
        rSlug,
        String(r.title ?? rSlug),
        String(r.subtitle ?? ''),
        String(r.category ?? 'dev') === 'design' ? 'design' : 'dev',
        String(r.source ?? ''),
        String(r.originalLink ?? ''),
        coverUrl,
        dl.relPath,
        String(r.publishedAt ?? ''),
        now
      );
      resourcesSynced++;
    }

    // 7. Sync Blog Implementation Guides (Japanese + English Markdown) + Explainer
    log('[INFO] Fetching /llms.txt and syncing Japanese + English implementation guides...');
    const llmsTxt = await fetchText(`${BASE_URL}/llms.txt`);
    const blogSlugs = [
      ...new Set(
        [...llmsTxt.matchAll(/https:\/\/liquidglassdesign\.com\/blog\/([a-z0-9-]+)\.md/g)].map((m) => m[1])
      ),
    ];

    await runPool(blogSlugs, 6, async (bSlug) => {
      try {
        const [jaMd, enMd] = await Promise.all([
          fetchText(`${BASE_URL}/ja/blog/${bSlug}.md`).catch(() => ''),
          fetchText(`${BASE_URL}/blog/${bSlug}.md`).catch(() => ''),
        ]);
        if (!jaMd && !enMd) return;

        const jaParsed = jaMd ? parseFrontmatterAndBody(jaMd) : { meta: {}, body: '' };
        const enParsed = enMd ? parseFrontmatterAndBody(enMd) : { meta: {}, body: '' };

        const titleJa = String(jaParsed.meta.title || enParsed.meta.title || bSlug);
        const titleEn = String(enParsed.meta.title || titleJa);
        const descJa = String(jaParsed.meta.description || enParsed.meta.description || '');
        const descEn = String(enParsed.meta.description || descJa);
        const pubAt = String(jaParsed.meta.published || enParsed.meta.published || '');
        const updAt = String(jaParsed.meta.updated || enParsed.meta.updated || pubAt);
        const tags = Array.isArray(jaParsed.meta.tags)
          ? jaParsed.meta.tags.map(String)
          : Array.isArray(enParsed.meta.tags)
          ? enParsed.meta.tags.map(String)
          : [];

        const primaryBody = jaParsed.body || enParsed.body;
        const snippets = extractCodeBlocksFromMarkdown(primaryBody);
        const linkedSlugs = [
          ...new Set(
            [...(jaMd + '\n' + enMd).matchAll(/https:\/\/liquidglassdesign\.com\/gallery\/([a-zA-Z0-9_()%-]+)/g)].map(
              (m) => {
                let s = decodeURIComponent(m[1]);
                while (s.endsWith(')') && (s.match(/\(/g)?.length ?? 0) < (s.match(/\)/g)?.length ?? 0)) {
                  s = s.slice(0, -1);
                }
                return s;
              }
            )
          ),
        ];

        db.exec('BEGIN');
        try {
          db.prepare(`
            INSERT INTO guides (
              slug, title_ja, title_en, description_ja, description_en,
              published_at, updated_at, tags_json, body_markdown_ja, body_markdown_en, canonical_url
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(slug) DO UPDATE SET
              title_ja = excluded.title_ja,
              title_en = excluded.title_en,
              description_ja = excluded.description_ja,
              description_en = excluded.description_en,
              published_at = excluded.published_at,
              updated_at = excluded.updated_at,
              tags_json = excluded.tags_json,
              body_markdown_ja = excluded.body_markdown_ja,
              body_markdown_en = excluded.body_markdown_en,
              canonical_url = excluded.canonical_url
          `).run(
            bSlug,
            titleJa,
            titleEn,
            descJa,
            descEn,
            pubAt,
            updAt,
            JSON.stringify(tags),
            jaParsed.body || enParsed.body,
            enParsed.body,
            `${BASE_URL}/ja/blog/${bSlug}`
          );

          db.prepare(`DELETE FROM code_snippets WHERE guide_slug = ?`).run(bSlug);
          const snippetIns = db.prepare(`
            INSERT INTO code_snippets (guide_slug, language, heading, code, order_index)
            VALUES (?, ?, ?, ?, ?)
          `);
          snippets.forEach((sn, idx) => {
            snippetIns.run(bSlug, sn.language, sn.heading, sn.code, idx);
            snippetsExtracted++;
          });

          db.prepare(`DELETE FROM guide_item_links WHERE guide_slug = ?`).run(bSlug);
          const linkIns = db.prepare(
            `INSERT OR IGNORE INTO guide_item_links (guide_slug, item_slug) VALUES (?, ?)`
          );
          for (const gSlug of linkedSlugs) {
            linkIns.run(bSlug, gSlug);
          }
          db.exec('COMMIT');
          guidesSynced++;
        } catch (err) {
          db.exec('ROLLBACK');
          throw err;
        }
      } catch (err) {
        log(`[WARN] Guide sync failed for ${bSlug}: ${String(err)}`);
      }
    });

    // Also sync the flagship Explainer (/ja/what-is-liquid-glass)
    try {
      const [jaExpHtml, enExpHtml] = await Promise.all([
        fetchText(`${BASE_URL}/ja/what-is-liquid-glass`),
        fetchText(`${BASE_URL}/what-is-liquid-glass`),
      ]);
      const jaExp = htmlMainToCleanMarkdown(jaExpHtml);
      const enExp = htmlMainToCleanMarkdown(enExpHtml);
      const expSlug = 'what-is-liquid-glass';
      const expSnippets = extractCodeBlocksFromMarkdown(jaExp.markdown);

      db.prepare(`
        INSERT INTO guides (
          slug, title_ja, title_en, description_ja, description_en,
          published_at, updated_at, tags_json, body_markdown_ja, body_markdown_en, canonical_url
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(slug) DO UPDATE SET
          title_ja = excluded.title_ja,
          title_en = excluded.title_en,
          description_ja = excluded.description_ja,
          description_en = excluded.description_en,
          body_markdown_ja = excluded.body_markdown_ja,
          body_markdown_en = excluded.body_markdown_en
      `).run(
        expSlug,
        jaExp.title || 'Liquid Glassとは？（基本概念・歴史・実装総覧）',
        enExp.title || 'What Is Liquid Glass?',
        jaExp.description,
        enExp.description,
        '2026-08-03',
        '2026-11-30',
        JSON.stringify(['基礎解説', 'Apple プラットフォーム', 'Web', 'コード']),
        jaExp.markdown,
        enExp.markdown,
        `${BASE_URL}/ja/what-is-liquid-glass`
      );
      db.prepare(`DELETE FROM code_snippets WHERE guide_slug = ?`).run(expSlug);
      const snippetIns = db.prepare(`
        INSERT INTO code_snippets (guide_slug, language, heading, code, order_index)
        VALUES (?, ?, ?, ?, ?)
      `);
      expSnippets.forEach((sn, idx) => {
        snippetIns.run(expSlug, sn.language, sn.heading, sn.code, idx);
        snippetsExtracted++;
      });
      guidesSynced++;
    } catch (err) {
      log(`[WARN] Explainer sync skipped: ${String(err)}`);
    }

    const finishedAt = new Date().toISOString();
    const summaryMsg = `同期完了: 作品合計 ${allCatalogItems.length}件 (新規 ${galleryInserted} / 更新 ${galleryUpdated}), 画像保存 ${imagesDownloaded}件, リソース ${resourcesSynced}件, 実装ガイド ${guidesSynced}件, コード断片 ${snippetsExtracted}件`;

    db.prepare(`
      UPDATE sync_runs SET
        finished_at = ?,
        gallery_total = ?,
        gallery_inserted = ?,
        gallery_updated = ?,
        images_downloaded = ?,
        resources_synced = ?,
        guides_synced = ?,
        snippets_extracted = ?,
        status = 'completed',
        message = ?
      WHERE id = ?
    `).run(
      finishedAt,
      allCatalogItems.length,
      galleryInserted,
      galleryUpdated,
      imagesDownloaded,
      resourcesSynced,
      guidesSynced,
      snippetsExtracted,
      summaryMsg,
      runId
    );

    log(`[DONE] ${summaryMsg}`);
    return {
      runId,
      startedAt,
      finishedAt,
      galleryTotal: allCatalogItems.length,
      galleryInserted,
      galleryUpdated,
      imagesDownloaded,
      resourcesSynced,
      guidesSynced,
      snippetsExtracted,
      status: 'completed',
      message: summaryMsg,
    };
  } catch (err) {
    const finishedAt = new Date().toISOString();
    const errMsg = err instanceof Error ? err.message : String(err);
    db.prepare(`UPDATE sync_runs SET finished_at = ?, status = 'failed', message = ? WHERE id = ?`).run(
      finishedAt,
      errMsg,
      runId
    );
    log(`[ERROR] Sync failed: ${errMsg}`);
    throw err;
  }
}

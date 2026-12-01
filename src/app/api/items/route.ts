import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createCustomGalleryItem, MEDIA_DIR, queryGalleryItems } from '@/lib/db';

export async function GET(req: NextRequest): Promise<NextResponse> {
  const sp = req.nextUrl.searchParams;
  const sortParam = sp.get('sort');
  const sort =
    sortParam === 'oldest' || sortParam === 'shuffle' || sortParam === 'title' ? sortParam : 'latest';

  const result = queryGalleryItems({
    q: sp.get('q') ?? undefined,
    category: sp.get('category') ?? undefined,
    uiComponent: sp.get('uiComponent') ?? undefined,
    platform: sp.get('platform') ?? undefined,
    themeTone: sp.get('themeTone') ?? undefined,
    materialTrait: sp.get('materialTrait') ?? undefined,
    colorTag: sp.get('colorTag') ?? undefined,
    aspectGroup: sp.get('aspectGroup') ?? undefined,
    manualTag: sp.get('manualTag') ?? undefined,
    favoritesOnly: sp.get('favoritesOnly') === '1',
    hasPromptOnly: sp.get('hasPromptOnly') === '1',
    hasCodeOnly: sp.get('hasCodeOnly') === '1',
    collectionId: sp.get('collectionId') ?? undefined,
    sort,
    seed: sp.get('seed') ? Number(sp.get('seed')) : undefined,
    limit: sp.get('limit') ? Number(sp.get('limit')) : 60,
    offset: sp.get('offset') ? Number(sp.get('offset')) : 0,
  });

  return NextResponse.json(result);
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const contentType = req.headers.get('content-type') ?? '';

  if (contentType.includes('multipart/form-data')) {
    const form = await req.formData();
    const title = String(form.get('title') ?? '').trim();
    if (!title) {
      return NextResponse.json({ error: 'タイトルは必須です。' }, { status: 400 });
    }
    const categoryRaw = String(form.get('category') ?? 'ui');
    const category: 'ui' | 'art' | 'video' =
      categoryRaw === 'art' || categoryRaw === 'video' ? categoryRaw : 'ui';

    let coverLocalPath: string | null = null;
    const file = form.get('imageFile');
    if (file instanceof File && file.size > 0) {
      const ext = path.extname(file.name).toLowerCase() || '.png';
      const safeExt = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif'].includes(ext) ? ext : '.png';
      const fileId = crypto.randomUUID();
      coverLocalPath = `custom/${fileId}${safeExt}`;
      const fullDest = path.join(MEDIA_DIR, coverLocalPath);
      fs.mkdirSync(path.dirname(fullDest), { recursive: true });
      const buf = Buffer.from(await file.arrayBuffer());
      fs.writeFileSync(fullDest, buf);
    }

    const manualTagsStr = String(form.get('manualTags') ?? '');
    const manualTags = manualTagsStr
      .split(/[,、\s　]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const widthVal = form.get('width') ? Number(form.get('width')) : null;
    const heightVal = form.get('height') ? Number(form.get('height')) : null;

    const item = createCustomGalleryItem({
      title,
      category,
      author: String(form.get('author') ?? '個人コレクション'),
      sourceUrl: String(form.get('sourceUrl') ?? ''),
      coverRemoteUrl: String(form.get('coverRemoteUrl') ?? ''),
      coverLocalPath,
      videoRemoteUrl: String(form.get('videoRemoteUrl') ?? '') || null,
      width: widthVal && !Number.isNaN(widthVal) ? widthVal : null,
      height: heightVal && !Number.isNaN(heightVal) ? heightVal : null,
      description: String(form.get('description') ?? ''),
      promptRaw: String(form.get('promptRaw') ?? ''),
      manualTags,
      userNotes: String(form.get('userNotes') ?? ''),
      customCode: String(form.get('customCode') ?? ''),
    });

    return NextResponse.json({ item }, { status: 201 });
  }

  const body = (await req.json()) as Record<string, unknown>;
  const title = String(body.title ?? '').trim();
  if (!title) {
    return NextResponse.json({ error: 'タイトルは必須です。' }, { status: 400 });
  }
  const categoryRaw = String(body.category ?? 'ui');
  const category: 'ui' | 'art' | 'video' =
    categoryRaw === 'art' || categoryRaw === 'video' ? categoryRaw : 'ui';

  const item = createCustomGalleryItem({
    title,
    category,
    author: String(body.author ?? '個人コレクション'),
    sourceUrl: String(body.sourceUrl ?? ''),
    coverRemoteUrl: String(body.coverRemoteUrl ?? ''),
    videoRemoteUrl: body.videoRemoteUrl ? String(body.videoRemoteUrl) : null,
    width: typeof body.width === 'number' ? body.width : null,
    height: typeof body.height === 'number' ? body.height : null,
    description: String(body.description ?? ''),
    promptRaw: String(body.promptRaw ?? ''),
    manualTags: Array.isArray(body.manualTags) ? body.manualTags.map(String) : [],
    userNotes: String(body.userNotes ?? ''),
    customCode: String(body.customCode ?? ''),
  });

  return NextResponse.json({ item }, { status: 201 });
}

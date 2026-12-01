import { NextRequest, NextResponse } from 'next/server';
import {
  buildAgentSpecMarkdown,
  deleteCustomGalleryItem,
  getGalleryItemBySlug,
  updateGalleryItemUserFields,
} from '@/lib/db';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
): Promise<NextResponse> {
  const { slug } = await context.params;
  const decoded = decodeURIComponent(slug);
  const item = getGalleryItemBySlug(decoded);
  if (!item) {
    return NextResponse.json({ error: '該当するアイテムが見つかりません。' }, { status: 404 });
  }
  return NextResponse.json({
    item,
    specMarkdown: buildAgentSpecMarkdown(item),
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
): Promise<NextResponse> {
  const { slug } = await context.params;
  const decoded = decodeURIComponent(slug);
  const body = (await req.json()) as Record<string, unknown>;

  const updated = updateGalleryItemUserFields(decoded, {
    isFavorite: typeof body.isFavorite === 'boolean' ? body.isFavorite : undefined,
    userNotes: typeof body.userNotes === 'string' ? body.userNotes : undefined,
    customCode: typeof body.customCode === 'string' ? body.customCode : undefined,
    manualTags: Array.isArray(body.manualTags) ? body.manualTags.map(String) : undefined,
    collectionIds: Array.isArray(body.collectionIds) ? body.collectionIds.map(String) : undefined,
  });

  if (!updated) {
    return NextResponse.json({ error: '該当するアイテムが見つかりません。' }, { status: 404 });
  }

  return NextResponse.json({
    item: updated,
    specMarkdown: buildAgentSpecMarkdown(updated),
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
): Promise<NextResponse> {
  const { slug } = await context.params;
  const decoded = decodeURIComponent(slug);
  const ok = deleteCustomGalleryItem(decoded);
  if (!ok) {
    return NextResponse.json(
      { error: 'カスタム登録アイテムのみ削除できます。' },
      { status: 400 }
    );
  }
  return NextResponse.json({ deleted: true });
}

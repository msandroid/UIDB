import { NextRequest, NextResponse } from 'next/server';
import { deleteCollection, listCollections, toggleCollectionItem } from '@/lib/db';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const { id } = await context.params;
  const body = (await req.json()) as { itemId?: string };
  if (!body.itemId) {
    return NextResponse.json({ error: '対象アイテムIDが指定されていません。' }, { status: 400 });
  }
  const added = toggleCollectionItem(id, body.itemId);
  return NextResponse.json({ added, collections: listCollections() });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const { id } = await context.params;
  const deleted = deleteCollection(id);
  return NextResponse.json({ deleted, collections: listCollections() });
}

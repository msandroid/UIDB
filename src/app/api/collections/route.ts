import { NextRequest, NextResponse } from 'next/server';
import { createCollection, listCollections } from '@/lib/db';

export async function GET(): Promise<NextResponse> {
  return NextResponse.json({ collections: listCollections() });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const body = (await req.json()) as { name?: string; description?: string };
  const name = (body.name ?? '').trim();
  if (!name) {
    return NextResponse.json({ error: 'コレクション名を入力してください。' }, { status: 400 });
  }
  const collection = createCollection(name, body.description ?? '');
  return NextResponse.json({ collection }, { status: 201 });
}

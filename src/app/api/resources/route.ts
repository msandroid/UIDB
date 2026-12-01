import { NextRequest, NextResponse } from 'next/server';
import { getDb, queryResources } from '@/lib/db';

export async function GET(req: NextRequest): Promise<NextResponse> {
  const sp = req.nextUrl.searchParams;
  const items = queryResources({
    q: sp.get('q') ?? undefined,
    type: sp.get('type') ?? undefined,
  });
  return NextResponse.json({ items });
}

export async function PATCH(req: NextRequest): Promise<NextResponse> {
  const body = (await req.json()) as {
    slug?: string;
    isFavorite?: boolean;
    userNotes?: string;
  };
  if (!body.slug) {
    return NextResponse.json({ error: 'スラッグが指定されていません。' }, { status: 400 });
  }
  const db = getDb();
  const now = new Date().toISOString();
  if (typeof body.isFavorite === 'boolean') {
    db.prepare(`UPDATE resources SET is_favorite = ?, updated_at = ? WHERE slug = ?`).run(
      body.isFavorite ? 1 : 0,
      now,
      body.slug
    );
  }
  if (typeof body.userNotes === 'string') {
    db.prepare(`UPDATE resources SET user_notes = ?, updated_at = ? WHERE slug = ?`).run(
      body.userNotes,
      now,
      body.slug
    );
  }
  return NextResponse.json({ items: queryResources() });
}

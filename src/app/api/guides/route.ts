import { NextRequest, NextResponse } from 'next/server';
import { queryGuides } from '@/lib/db';

export async function GET(req: NextRequest): Promise<NextResponse> {
  const sp = req.nextUrl.searchParams;
  const guides = queryGuides({
    q: sp.get('q') ?? undefined,
    tag: sp.get('tag') ?? undefined,
  });
  return NextResponse.json({ guides });
}

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { isSyncRunning, runDatabaseSync } from '@/lib/sync-engine';

export async function GET(): Promise<NextResponse> {
  const db = getDb();
  const runs = db
    .prepare(`SELECT * FROM sync_runs ORDER BY id DESC LIMIT 10`)
    .all();
  return NextResponse.json({
    running: isSyncRunning(),
    runs,
  });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const body = (await req.json().catch(() => ({}))) as { force?: boolean };
  const result = await runDatabaseSync({
    forceDetailRefresh: Boolean(body.force),
  });
  return NextResponse.json({ result });
}

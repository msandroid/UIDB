import { NextResponse } from 'next/server';
import { getDatabaseStats, listCollections } from '@/lib/db';
import { isSyncRunning } from '@/lib/sync-engine';

export async function GET(): Promise<NextResponse> {
  const stats = getDatabaseStats();
  const collections = listCollections();
  return NextResponse.json({
    stats,
    collections,
    syncRunning: isSyncRunning(),
  });
}

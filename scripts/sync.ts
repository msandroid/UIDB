import { runDatabaseSync } from '../src/lib/sync-engine';

async function main() {
  const force = process.argv.includes('--force');
  console.log(`[INFO] Starting Liquid Glass UI Database sync (force=${force})...`);
  const res = await runDatabaseSync({
    forceDetailRefresh: force,
    onLog: (m) => console.log(m),
  });
  console.log('[DONE] Sync summary:', JSON.stringify(res, null, 2));
}

main().catch((err) => {
  console.error('[ERROR]', err);
  process.exit(1);
});

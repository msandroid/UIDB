import fs from 'node:fs';
import path from 'node:path';
import { getDb, MEDIA_DIR } from '../src/lib/db';

async function main() {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, slug, video_remote_url, video_local_path
       FROM gallery_items
       WHERE video_remote_url IS NOT NULL AND video_remote_url != ''`
    )
    .all() as Array<{
    id: string;
    slug: string;
    video_remote_url: string;
    video_local_path: string | null;
  }>;

  console.log(`[INFO] Found ${rows.length} video-enabled gallery items.`);
  let downloaded = 0;
  let skipped = 0;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    let ext = '.mp4';
    try {
      const parsed = path.extname(new URL(row.video_remote_url).pathname).toLowerCase();
      if (['.mp4', '.webm', '.mov'].includes(parsed)) ext = parsed;
    } catch {
      ext = '.mp4';
    }
    const safeName = (row.id || row.slug).replace(/[^a-zA-Z0-9_-]/g, '_');
    const relPath = `videos/${safeName}${ext}`;
    const fullPath = path.join(MEDIA_DIR, relPath);

    if (fs.existsSync(fullPath) && fs.statSync(fullPath).size > 1024) {
      if (row.video_local_path !== relPath) {
        db.prepare(`UPDATE gallery_items SET video_local_path = ? WHERE id = ?`).run(relPath, row.id);
      }
      skipped++;
      continue;
    }

    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    try {
      const res = await fetch(row.video_remote_url);
      if (!res.ok) {
        console.warn(`[WARN] HTTP ${res.status} for ${row.slug}: ${row.video_remote_url}`);
        continue;
      }
      const buf = Buffer.from(await res.arrayBuffer());
      fs.writeFileSync(fullPath, buf);
      db.prepare(`UPDATE gallery_items SET video_local_path = ? WHERE id = ?`).run(relPath, row.id);
      downloaded++;
      console.log(`[INFO] (${i + 1}/${rows.length}) Saved ${relPath} (${(buf.length / 1024 / 1024).toFixed(2)} MB)`);
    } catch (err) {
      console.warn(`[WARN] Failed video download for ${row.slug}:`, err);
    }
  }

  console.log(`[DONE] Video batch complete: downloaded=${downloaded}, skipped=${skipped}`);
}

main().catch((err) => {
  console.error('[ERROR]', err);
  process.exit(1);
});

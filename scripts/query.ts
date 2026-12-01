import { queryGalleryItems, getDatabaseStats, queryGuides } from '../src/lib/db';

const q = process.argv.slice(2).join(' ').trim();

if (!q) {
  const stats = getDatabaseStats();
  console.log('[INFO] Database Summary:');
  console.log(JSON.stringify(stats, null, 2));
} else {
  const { items, total } = queryGalleryItems({ q, limit: 10 });
  const guides = queryGuides({ q }).slice(0, 5);
  console.log(`[INFO] Query "${q}" -> ${total} gallery matches, ${guides.length} guide matches`);
  for (const item of items) {
    console.log(
      `- [${item.slug}] ${item.title} (${item.author}) | UI: ${item.uiComponents.join(', ')} | Theme: ${item.themeTone}`
    );
  }
  for (const g of guides) {
    console.log(`- [GUIDE: ${g.slug}] ${g.titleJa} (snippets: ${g.snippets.length})`);
  }
}

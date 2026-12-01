import React from 'react';
import {
  getDatabaseStats,
  listCollections,
  queryGalleryItems,
  queryGuides,
  queryResources,
} from '@/lib/db';
import { UidbApp } from '@/components/UidbApp';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const { items, total } = queryGalleryItems({ sort: 'latest', limit: 72, offset: 0 });
  const stats = getDatabaseStats();
  const collections = listCollections();
  const guides = queryGuides();
  const resources = queryResources();

  return (
    <UidbApp
      initialItems={items}
      initialTotal={total}
      initialStats={stats}
      initialCollections={collections}
      initialGuides={guides}
      initialResources={resources}
    />
  );
}

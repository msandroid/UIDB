export interface MediaAsset {
  kind: 'image' | 'video';
  url: string;
  localUrl: string | null;
  width: number | null;
  height: number | null;
  caption?: string;
}

export interface ParsedStylePrompt {
  positive: string;
  negative: string;
  parameters: string;
  raw: string;
}

export interface LinkedGuideSummary {
  slug: string;
  titleJa: string;
  titleEn: string;
  tags: string[];
  snippetCount: number;
}

export interface GalleryItem {
  id: string;
  slug: string;
  title: string;
  category: 'ui' | 'art' | 'video';
  categories: string[]; // Japanese labels e.g. ['デザイン画面', '動画']
  author: string;
  sourceUrl: string;
  sourceDomain: string;
  publishedAt: string;
  width: number | null;
  height: number | null;
  aspectGroup: string;
  coverRemoteUrl: string;
  coverLocalPath: string | null;
  coverDisplayUrl: string;
  videoRemoteUrl: string | null;
  videoLocalPath: string | null;
  videoDisplayUrl: string | null;
  mediaList: MediaAsset[];
  description: string;
  promptRaw: string;
  promptPositive: string;
  promptNegative: string;
  promptParams: string;
  uiComponents: string[];
  platforms: string[];
  themeTone: string;
  materialTraits: string[];
  colorTags: string[];
  manualTags: string[];
  isFavorite: boolean;
  userNotes: string;
  customCode: string;
  isCustom: boolean;
  collectionIds: string[];
  linkedGuides?: LinkedGuideSummary[];
  createdAt: string;
  updatedAt: string;
}

export interface ResourceItem {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  resourceType: 'design' | 'dev';
  resourceTypeLabel: string;
  sourceName: string;
  originalUrl: string;
  coverRemoteUrl: string;
  coverLocalPath: string | null;
  coverDisplayUrl: string;
  publishedAt: string;
  userNotes: string;
  isFavorite: boolean;
}

export interface CodeSnippet {
  id: number;
  guideSlug: string;
  guideTitleJa: string;
  language: string;
  heading: string;
  code: string;
  orderIndex: number;
}

export interface GuideItem {
  slug: string;
  titleJa: string;
  titleEn: string;
  descriptionJa: string;
  descriptionEn: string;
  publishedAt: string;
  updatedAt: string;
  tags: string[];
  bodyMarkdownJa: string;
  bodyMarkdownEn: string;
  canonicalUrl: string;
  snippets: CodeSnippet[];
  linkedGallerySlugs: string[];
}

export interface Collection {
  id: string;
  name: string;
  description: string;
  itemCount: number;
  coverPreviewUrls: string[];
  createdAt: string;
  updatedAt: string;
}

export interface FacetCount {
  value: string;
  count: number;
}

export interface DatabaseStats {
  totalItems: number;
  uiCount: number;
  artCount: number;
  videoCount: number;
  promptCount: number;
  favoriteCount: number;
  customCount: number;
  resourceCount: number;
  guideCount: number;
  snippetCount: number;
  collectionCount: number;
  lastSyncedAt: string | null;
  facets: {
    uiComponents: FacetCount[];
    platforms: FacetCount[];
    themeTones: FacetCount[];
    materialTraits: FacetCount[];
    colorTags: FacetCount[];
    aspectGroups: FacetCount[];
    manualTags: FacetCount[];
  };
}

export interface SyncRunResult {
  runId: number;
  startedAt: string;
  finishedAt: string;
  galleryTotal: number;
  galleryInserted: number;
  galleryUpdated: number;
  imagesDownloaded: number;
  resourcesSynced: number;
  guidesSynced: number;
  snippetsExtracted: number;
  status: 'completed' | 'failed';
  message: string;
}

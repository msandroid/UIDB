'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Code2,
  Copy,
  ExternalLink,
  Film,
  Filter,
  FolderKanban,
  FolderPlus,
  Heart,
  Layers,
  Moon,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Shuffle,
  Sparkles,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Collection,
  DatabaseStats,
  GalleryItem,
  GuideItem,
  ResourceItem,
} from '@/lib/types';
import { DetailModal } from './DetailModal';
import { NewItemModal } from './NewItemModal';
import { SearchPaletteModal } from './SearchPaletteModal';
import { MarkdownViewer } from './MarkdownViewer';

type ActiveSection = 'gallery' | 'prompts' | 'guides' | 'resources' | 'collections';

interface UidbAppProps {
  initialItems: GalleryItem[];
  initialTotal: number;
  initialStats: DatabaseStats;
  initialCollections: Collection[];
  initialGuides: GuideItem[];
  initialResources: ResourceItem[];
}

export function UidbApp({
  initialItems,
  initialTotal,
  initialStats,
  initialCollections,
  initialGuides,
  initialResources,
}: UidbAppProps) {
  const [section, setSection] = useState<ActiveSection>('gallery');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  // Data states
  const [items, setItems] = useState<GalleryItem[]>(initialItems);
  const [total, setTotal] = useState<number>(initialTotal);
  const [stats, setStats] = useState<DatabaseStats>(initialStats);
  const [collections, setCollections] = useState<Collection[]>(initialCollections);
  const [guides, setGuides] = useState<GuideItem[]>(initialGuides);
  const [resources, setResources] = useState<ResourceItem[]>(initialResources);

  // Gallery / Prompt Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState<'all' | 'ui' | 'art' | 'video'>('all');
  const [uiComponent, setUiComponent] = useState('');
  const [platform, setPlatform] = useState('');
  const [themeTone, setThemeTone] = useState('');
  const [materialTrait, setMaterialTrait] = useState('');
  const [colorTag, setColorTag] = useState('');
  const [aspectGroup, setAspectGroup] = useState('');
  const [manualTag, setManualTag] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [hasCodeOnly, setHasCodeOnly] = useState(false);
  const [activeCollectionId, setActiveCollectionId] = useState('');
  const [sortMode, setSortMode] = useState<'latest' | 'oldest' | 'shuffle' | 'title'>('latest');
  const [shuffleSeed, setShuffleSeed] = useState(777);
  const [showFacetDrawer, setShowFacetDrawer] = useState(false);
  const [loadingItems, setLoadingItems] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  // Guides View states
  const [selectedGuideSlug, setSelectedGuideSlug] = useState<string>(initialGuides[0]?.slug ?? '');
  const [guideLang, setGuideLang] = useState<'ja' | 'en'>('ja');
  const [guideFilterQuery, setGuideFilterQuery] = useState('');
  const [guideTagFilter, setGuideTagFilter] = useState('all');

  // Resources View states
  const [resourceTypeFilter, setResourceTypeFilter] = useState<'all' | 'design' | 'dev'>('all');
  const [resourceQuery, setResourceQuery] = useState('');

  // Collections View states
  const [newCollectionName, setNewCollectionName] = useState('');
  const [newCollectionDesc, setNewCollectionDesc] = useState('');

  // Modals & notifications
  const [selectedItemSlug, setSelectedItemSlug] = useState<string | null>(null);
  const [standaloneDetailItem, setStandaloneDetailItem] = useState<GalleryItem | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [showSearchPalette, setShowSearchPalette] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);
  const [copiedPromptId, setCopiedPromptId] = useState<string | null>(null);

  // Theme initialization
  useEffect(() => {
    const saved = window.localStorage.getItem('uidb-theme');
    const initial = saved === 'light' || saved === 'dark' ? saved : 'dark';
    setTheme(initial);
    document.documentElement.setAttribute('data-theme', initial);
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    window.localStorage.setItem('uidb-theme', next);
    document.documentElement.setAttribute('data-theme', next);
  };

  // Global keyboard shortcut for Quick Search (Ctrl+K / Cmd+K)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowSearchPalette((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const refreshStatsAndCollections = useCallback(async () => {
    try {
      const res = await fetch('/api/stats');
      if (res.ok) {
        const d = await res.json();
        if (d.stats) setStats(d.stats);
        if (d.collections) setCollections(d.collections);
      }
    } catch {
      // ignore
    }
  }, []);

  const buildFilterParams = useCallback(
    (offsetVal = 0, limitVal = 60) => {
      const sp = new URLSearchParams();
      if (searchQuery.trim()) sp.set('q', searchQuery.trim());
      if (category !== 'all') sp.set('category', category);
      if (uiComponent) sp.set('uiComponent', uiComponent);
      if (platform) sp.set('platform', platform);
      if (themeTone) sp.set('themeTone', themeTone);
      if (materialTrait) sp.set('materialTrait', materialTrait);
      if (colorTag) sp.set('colorTag', colorTag);
      if (aspectGroup) sp.set('aspectGroup', aspectGroup);
      if (manualTag) sp.set('manualTag', manualTag);
      if (favoritesOnly) sp.set('favoritesOnly', '1');
      if (hasCodeOnly) sp.set('hasCodeOnly', '1');
      if (section === 'prompts') sp.set('hasPromptOnly', '1');
      if (activeCollectionId) sp.set('collectionId', activeCollectionId);
      sp.set('sort', sortMode);
      if (sortMode === 'shuffle') sp.set('seed', String(shuffleSeed));
      sp.set('limit', String(limitVal));
      sp.set('offset', String(offsetVal));
      return sp;
    },
    [
      searchQuery,
      category,
      uiComponent,
      platform,
      themeTone,
      materialTrait,
      colorTag,
      aspectGroup,
      manualTag,
      favoritesOnly,
      hasCodeOnly,
      section,
      activeCollectionId,
      sortMode,
      shuffleSeed,
    ]
  );

  // Fetch filtered items whenever filter state changes
  const isFirstMount = React.useRef(true);
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    if (section !== 'gallery' && section !== 'prompts') return;

    setLoadingItems(true);
    const timer = setTimeout(() => {
      const sp = buildFilterParams(0, 72);
      fetch(`/api/items?${sp.toString()}`)
        .then((r) => r.json())
        .then((data) => {
          setItems(data.items ?? []);
          setTotal(data.total ?? 0);
        })
        .catch(() => {})
        .finally(() => setLoadingItems(false));
    }, 120);

    return () => clearTimeout(timer);
  }, [buildFilterParams, section]);

  const handleLoadMore = async () => {
    if (loadingMore || items.length >= total) return;
    setLoadingMore(true);
    try {
      const sp = buildFilterParams(items.length, 72);
      const res = await fetch(`/api/items?${sp.toString()}`);
      const data = await res.json();
      if (Array.isArray(data.items)) {
        setItems((prev) => [...prev, ...data.items]);
        setTotal(data.total ?? total);
      }
    } finally {
      setLoadingMore(false);
    }
  };

  const resetAllFilters = () => {
    setSearchQuery('');
    setCategory('all');
    setUiComponent('');
    setPlatform('');
    setThemeTone('');
    setMaterialTrait('');
    setColorTag('');
    setAspectGroup('');
    setManualTag('');
    setFavoritesOnly(false);
    setHasCodeOnly(false);
    setActiveCollectionId('');
  };

  const activeFilterCount = [
    Boolean(searchQuery.trim()),
    category !== 'all',
    Boolean(uiComponent),
    Boolean(platform),
    Boolean(themeTone),
    Boolean(materialTrait),
    Boolean(colorTag),
    Boolean(aspectGroup),
    Boolean(manualTag),
    favoritesOnly,
    hasCodeOnly,
    Boolean(activeCollectionId),
  ].filter(Boolean).length;

  const handleFilterByFacet = (facetKey: string, value: string) => {
    setSection('gallery');
    if (facetKey === 'uiComponent') setUiComponent(value);
    if (facetKey === 'platform') setPlatform(value);
    if (facetKey === 'themeTone') setThemeTone(value);
    if (facetKey === 'materialTrait') setMaterialTrait(value);
    if (facetKey === 'colorTag') setColorTag(value);
    if (facetKey === 'aspectGroup') setAspectGroup(value);
    if (facetKey === 'manualTag') setManualTag(value);
    setShowFacetDrawer(true);
  };

  const handleQuickFavoriteCard = async (e: React.MouseEvent, item: GalleryItem) => {
    e.stopPropagation();
    const res = await fetch(`/api/items/${encodeURIComponent(item.slug)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isFavorite: !item.isFavorite }),
    });
    if (res.ok) {
      const d = await res.json();
      if (d.item) {
        setItems((prev) => prev.map((it) => (it.slug === d.item.slug ? d.item : it)));
        refreshStatsAndCollections();
      }
    }
  };

  const handleOpenGalleryBySlug = async (slug: string) => {
    const existing = items.find((it) => it.slug === slug);
    if (existing) {
      setStandaloneDetailItem(null);
      setSelectedItemSlug(slug);
      return;
    }
    const res = await fetch(`/api/items/${encodeURIComponent(slug)}`);
    if (res.ok) {
      const d = await res.json();
      if (d.item) {
        setStandaloneDetailItem(d.item);
        setSelectedItemSlug(slug);
      }
    }
  };

  const selectedIndex = useMemo(
    () => (selectedItemSlug ? items.findIndex((i) => i.slug === selectedItemSlug) : -1),
    [items, selectedItemSlug]
  );

  const activeDetailItem = useMemo(() => {
    if (!selectedItemSlug) return null;
    if (selectedIndex >= 0) return items[selectedIndex];
    if (standaloneDetailItem?.slug === selectedItemSlug) return standaloneDetailItem;
    return null;
  }, [selectedItemSlug, selectedIndex, items, standaloneDetailItem]);

  const handleTriggerSync = async () => {
    if (syncing) return;
    setSyncing(true);
    setBannerMessage('元サイトとの差分同期を実行しています（お気に入りやメモは保持されます）...');
    try {
      const res = await fetch('/api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force: false }),
      });
      const data = await res.json();
      if (res.ok && data.result) {
        setBannerMessage(data.result.message);
        await refreshStatsAndCollections();
        const sp = buildFilterParams(0, 72);
        const listRes = await fetch(`/api/items?${sp.toString()}`);
        const listData = await listRes.json();
        setItems(listData.items ?? []);
        setTotal(listData.total ?? 0);
        const [gRes, rRes] = await Promise.all([fetch('/api/guides'), fetch('/api/resources')]);
        if (gRes.ok) setGuides((await gRes.json()).guides ?? []);
        if (rRes.ok) setResources((await rRes.json()).items ?? []);
      } else {
        setBannerMessage('差分同期中にエラーが発生しました。');
      }
    } catch {
      setBannerMessage('差分同期中に通信エラーが発生しました。');
    } finally {
      setSyncing(false);
    }
  };

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCollectionName.trim()) return;
    const res = await fetch('/api/collections', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: newCollectionName.trim(),
        description: newCollectionDesc.trim(),
      }),
    });
    if (res.ok) {
      setNewCollectionName('');
      setNewCollectionDesc('');
      await refreshStatsAndCollections();
    }
  };

  const handleDeleteCollection = async (id: string, name: string) => {
    if (!window.confirm(`コレクション「${name}」を削除しますか？（作品データ自体は削除されません）`)) return;
    const res = await fetch(`/api/collections/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
      if (activeCollectionId === id) setActiveCollectionId('');
      await refreshStatsAndCollections();
    }
  };

  const handleToggleResourceFav = async (resItem: ResourceItem) => {
    const r = await fetch('/api/resources', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug: resItem.slug, isFavorite: !resItem.isFavorite }),
    });
    if (r.ok) {
      const d = await r.json();
      if (d.items) setResources(d.items);
    }
  };

  // Filtered Guides
  const allGuideTags = useMemo(() => {
    const s = new Set<string>();
    guides.forEach((g) => g.tags.forEach((t) => s.add(t)));
    return [...s];
  }, [guides]);

  const filteredGuides = useMemo(() => {
    return guides.filter((g) => {
      if (guideTagFilter !== 'all' && !g.tags.includes(guideTagFilter)) return false;
      if (guideFilterQuery.trim()) {
        const q = guideFilterQuery.trim().toLowerCase();
        const hit =
          g.titleJa.toLowerCase().includes(q) ||
          g.titleEn.toLowerCase().includes(q) ||
          g.descriptionJa.toLowerCase().includes(q) ||
          g.bodyMarkdownJa.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [guides, guideTagFilter, guideFilterQuery]);

  const activeGuide = useMemo(() => {
    return (
      filteredGuides.find((g) => g.slug === selectedGuideSlug) ??
      guides.find((g) => g.slug === selectedGuideSlug) ??
      filteredGuides[0] ??
      null
    );
  }, [filteredGuides, guides, selectedGuideSlug]);

  // Filtered Resources
  const filteredResources = useMemo(() => {
    return resources.filter((r) => {
      if (resourceTypeFilter !== 'all' && r.resourceType !== resourceTypeFilter) return false;
      if (resourceQuery.trim()) {
        const q = resourceQuery.trim().toLowerCase();
        return (
          r.title.toLowerCase().includes(q) ||
          r.subtitle.toLowerCase().includes(q) ||
          r.sourceName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [resources, resourceTypeFilter, resourceQuery]);

  const activeCollectionObj = useMemo(
    () => collections.find((c) => c.id === activeCollectionId) ?? null,
    [collections, activeCollectionId]
  );

  return (
    <div className="mx-auto max-w-[1680px] px-4 pb-20 pt-4 sm:px-6 lg:px-8">
      {/* Top Sticky Liquid Glass Header */}
      <header className="liquid-glass sticky top-3 z-30 rounded-3xl px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Brand & Primary Section Tabs */}
          <div className="flex flex-wrap items-center gap-3 sm:gap-5">
            <button
              type="button"
              onClick={() => {
                setSection('gallery');
                resetAllFilters();
              }}
              className="flex items-center gap-2.5 text-left"
            >
              <span className="flex size-9 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500/80 via-cyan-400/70 to-indigo-600/80 text-white shadow-md">
                <Layers className="size-5" />
              </span>
              <div>
                <div className="text-sm font-bold tracking-tight text-[var(--text-primary)]">
                  リキッドグラス UIデータベース
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  収録 {stats.totalItems} 作品 ・ プロンプト {stats.promptCount} 件 ・ 実装ガイド {stats.guideCount} 本
                </div>
              </div>
            </button>

            <nav aria-label="メインナビゲーション" className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSection('gallery')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  section === 'gallery' ? 'liquid-pill-active' : 'liquid-pill text-[var(--text-secondary)]'
                }`}
              >
                <Layers className="size-3.5" />
                <span>ギャラリー</span>
                <span className="opacity-70">({stats.totalItems})</span>
              </button>

              <button
                type="button"
                onClick={() => setSection('prompts')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  section === 'prompts' ? 'liquid-pill-active' : 'liquid-pill text-[var(--text-secondary)]'
                }`}
              >
                <Sparkles className="size-3.5" />
                <span>プロンプト一覧</span>
                <span className="opacity-70">({stats.promptCount})</span>
              </button>

              <button
                type="button"
                onClick={() => setSection('guides')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  section === 'guides' ? 'liquid-pill-active' : 'liquid-pill text-[var(--text-secondary)]'
                }`}
              >
                <BookOpen className="size-3.5" />
                <span>実装ガイド・コード</span>
                <span className="opacity-70">({stats.guideCount})</span>
              </button>

              <button
                type="button"
                onClick={() => setSection('resources')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  section === 'resources' ? 'liquid-pill-active' : 'liquid-pill text-[var(--text-secondary)]'
                }`}
              >
                <Package className="size-3.5" />
                <span>制作リソース</span>
                <span className="opacity-70">({stats.resourceCount})</span>
              </button>

              <button
                type="button"
                onClick={() => setSection('collections')}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  section === 'collections' ? 'liquid-pill-active' : 'liquid-pill text-[var(--text-secondary)]'
                }`}
              >
                <FolderKanban className="size-3.5" />
                <span>コレクション</span>
                <span className="opacity-70">({collections.length})</span>
              </button>
            </nav>
          </div>

          {/* Right Global Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSearchPalette(true)}
              className="liquid-pill inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)]"
              title="横断検索パレットを開く"
            >
              <Search className="size-3.5 text-blue-400" />
              <span>横断検索</span>
            </button>

            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white shadow hover:bg-blue-500"
            >
              <Plus className="size-3.5" />
              <span>新規登録</span>
            </button>

            <button
              type="button"
              disabled={syncing}
              onClick={handleTriggerSync}
              className="liquid-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] disabled:opacity-50"
              title="元サイトから最新データを差分取得"
            >
              <RefreshCw className={`size-3.5 ${syncing ? 'animate-spin text-blue-400' : ''}`} />
              <span className="hidden sm:inline">{syncing ? '同期中...' : '差分同期'}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="liquid-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)]"
              title={theme === 'dark' ? 'ライト表示に切り替え' : 'ダーク表示に切り替え'}
            >
              {theme === 'dark' ? <Sun className="size-3.5 text-amber-300" /> : <Moon className="size-3.5 text-indigo-600" />}
              <span className="hidden md:inline">{theme === 'dark' ? 'ライト表示' : 'ダーク表示'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Sync / Notification Banner */}
      {bannerMessage && (
        <div className="liquid-glass mt-4 flex items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-xs">
          <span className="font-medium text-[var(--text-primary)]">{bannerMessage}</span>
          <button
            type="button"
            onClick={() => setBannerMessage(null)}
            className="rounded-full p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* =========================================================
          SECTION 1 & 2: GALLERY & PROMPTS FILTER BAR + CONTENT
         ========================================================= */}
      {(section === 'gallery' || section === 'prompts') && (
        <div className="mt-6 space-y-5">
          {/* Active Collection Banner */}
          {activeCollectionObj && (
            <div className="liquid-glass flex flex-wrap items-center justify-between gap-3 rounded-2xl border-blue-500/40 px-5 py-3">
              <div>
                <div className="text-xs text-blue-400 font-semibold">コレクション絞り込み表示中</div>
                <div className="text-sm font-bold text-[var(--text-primary)]">{activeCollectionObj.name}</div>
                {activeCollectionObj.description && (
                  <div className="text-xs text-[var(--text-muted)]">{activeCollectionObj.description}</div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveCollectionId('')}
                className="liquid-pill inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium"
              >
                <X className="size-3.5" />
                <span>コレクション絞り込みを解除</span>
              </button>
            </div>
          )}

          {/* Filter Control Bar */}
          <div className="liquid-glass rounded-3xl p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Primary Medium Tabs */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'すべて', count: stats.totalItems },
                    { id: 'ui', label: 'デザイン画面', count: stats.uiCount },
                    { id: 'art', label: 'アート', count: stats.artCount },
                    { id: 'video', label: '動画あり', count: stats.videoCount },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategory(tab.id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                      category === tab.id ? 'liquid-pill-active' : 'liquid-pill text-[var(--text-secondary)]'
                    }`}
                  >
                    {tab.label} ({tab.count})
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => setFavoritesOnly((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                    favoritesOnly
                      ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                      : 'liquid-pill text-[var(--text-secondary)]'
                  }`}
                >
                  <Heart className={`size-3.5 ${favoritesOnly ? 'fill-current' : ''}`} />
                  <span>お気に入り ({stats.favoriteCount})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setHasCodeOnly((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                    hasCodeOnly ? 'liquid-pill-active' : 'liquid-pill text-[var(--text-secondary)]'
                  }`}
                >
                  <Code2 className="size-3.5" />
                  <span>コード・記事解説あり</span>
                </button>
              </div>

              {/* Search Input + Facet Toggle + Sort */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[230px] flex-1 sm:w-72">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="部品名・色・プロンプトで検索..."
                    className="w-full rounded-full border border-[var(--border-subtle)] bg-[var(--bg-glass-subtle)] py-1.5 pl-8 pr-7 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-blue-500 focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowFacetDrawer((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                    showFacetDrawer || activeFilterCount > 0
                      ? 'liquid-pill-active'
                      : 'liquid-pill text-[var(--text-secondary)]'
                  }`}
                >
                  <Filter className="size-3.5" />
                  <span>詳細条件フィルタ</span>
                  {activeFilterCount > 0 && (
                    <span className="rounded-full bg-blue-500 px-1.5 py-0.2 text-[10px] text-white">
                      {activeFilterCount}
                    </span>
                  )}
                </button>

                <select
                  aria-label="並び順"
                  value={sortMode}
                  onChange={(e) =>
                    setSortMode(e.target.value as 'latest' | 'oldest' | 'shuffle' | 'title')
                  }
                  className="liquid-pill rounded-full px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] focus:outline-none"
                >
                  <option value="latest">新着順</option>
                  <option value="oldest">古い順</option>
                  <option value="shuffle">ランダム順</option>
                  <option value="title">タイトル順</option>
                </select>

                {sortMode === 'shuffle' && (
                  <button
                    type="button"
                    onClick={() => setShuffleSeed((s) => s + 137)}
                    className="liquid-pill inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium"
                    title="並び順を再シャッフル"
                  >
                    <Shuffle className="size-3.5" />
                    <span>再シャッフル</span>
                  </button>
                )}

                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="liquid-pill inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-rose-400"
                  >
                    <RotateCcw className="size-3.5" />
                    <span>条件リセット</span>
                  </button>
                )}
              </div>
            </div>

            {/* Quick UI Component Chips (Always accessible 1-click UI component lookup!) */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 pt-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <span className="shrink-0 text-[11px] font-semibold text-[var(--text-muted)] mr-1">
                部品クイック選択:
              </span>
              <button
                type="button"
                onClick={() => setUiComponent('')}
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                  uiComponent === '' ? 'liquid-pill-active' : 'liquid-pill text-[var(--text-secondary)]'
                }`}
              >
                すべて
              </button>
              {stats.facets.uiComponents.map((fc) => (
                <button
                  key={fc.value}
                  type="button"
                  onClick={() => setUiComponent(uiComponent === fc.value ? '' : fc.value)}
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                    uiComponent === fc.value
                      ? 'liquid-pill-active'
                      : 'liquid-pill text-[var(--text-secondary)]'
                  }`}
                >
                  {fc.value} ({fc.count})
                </button>
              ))}
            </div>

            {/* Expandable Multi-Axis Facet Panel */}
            {showFacetDrawer && (
              <div className="grid gap-3 border-t border-[var(--border-subtle)] pt-3.5 sm:grid-cols-2 lg:grid-cols-5 text-xs">
                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-muted)]">想定環境</label>
                  <select
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-glass)] px-3 py-1.5 text-[var(--text-primary)]"
                  >
                    <option value="">すべての環境</option>
                    {stats.facets.platforms.map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.value} ({f.count})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-muted)]">明暗テーマ</label>
                  <select
                    value={themeTone}
                    onChange={(e) => setThemeTone(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-glass)] px-3 py-1.5 text-[var(--text-primary)]"
                  >
                    <option value="">すべての明暗</option>
                    {stats.facets.themeTones.map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.value} ({f.count})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-muted)]">材質・光学特性</label>
                  <select
                    value={materialTrait}
                    onChange={(e) => setMaterialTrait(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-glass)] px-3 py-1.5 text-[var(--text-primary)]"
                  >
                    <option value="">すべての質感</option>
                    {stats.facets.materialTraits.map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.value} ({f.count})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-muted)]">配色傾向</label>
                  <select
                    value={colorTag}
                    onChange={(e) => setColorTag(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-glass)] px-3 py-1.5 text-[var(--text-primary)]"
                  >
                    <option value="">すべての配色</option>
                    {stats.facets.colorTags.map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.value} ({f.count})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-muted)]">画面アスペクト比</label>
                  <select
                    value={aspectGroup}
                    onChange={(e) => setAspectGroup(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-glass)] px-3 py-1.5 text-[var(--text-primary)]"
                  >
                    <option value="">すべての比率</option>
                    {stats.facets.aspectGroups.map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.value} ({f.count})
                      </option>
                    ))}
                  </select>
                </div>

                {stats.facets.manualTags.length > 0 && (
                  <div className="sm:col-span-2 lg:col-span-5">
                    <span className="mr-2 font-semibold text-[var(--text-muted)]">カスタムタグ:</span>
                    {stats.facets.manualTags.map((mt) => (
                      <button
                        key={mt.value}
                        type="button"
                        onClick={() => setManualTag(manualTag === mt.value ? '' : mt.value)}
                        className={`mr-1.5 rounded-full px-2.5 py-0.5 text-xs ${
                          manualTag === mt.value
                            ? 'bg-emerald-500 text-white'
                            : 'bg-emerald-500/15 text-emerald-400'
                        }`}
                      >
                        #{mt.value} ({mt.count})
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Result Count Header */}
          <div className="flex items-center justify-between px-1 text-xs text-[var(--text-muted)]">
            <span>
              該当件数: <strong className="text-[var(--text-primary)]">{total}</strong> 件（表示中 {items.length} 件）
            </span>
            {loadingItems && <span className="text-blue-400">検索結果を更新しています...</span>}
          </div>

          {/* GALLERY MASONRY VIEW */}
          {section === 'gallery' && (
            <>
              {items.length === 0 ? (
                <div className="liquid-glass rounded-3xl py-20 text-center">
                  <p className="text-sm font-medium text-[var(--text-secondary)]">
                    条件に一致するUI作品が見つかりませんでした。
                  </p>
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="mt-4 rounded-full bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500"
                  >
                    フィルタ条件をリセットする
                  </button>
                </div>
              ) : (
                <div className="masonry-grid">
                  {items.map((item) => (
                    <article
                      key={item.id}
                      onClick={() => {
                        setStandaloneDetailItem(null);
                        setSelectedItemSlug(item.slug);
                      }}
                      className="masonry-item liquid-glass group cursor-pointer overflow-hidden rounded-3xl transition duration-200 hover:-translate-y-0.5 hover:border-blue-400/50"
                    >
                      <div className="relative overflow-hidden bg-slate-900/30">
                        <img
                          src={item.coverDisplayUrl}
                          alt={item.title}
                          width={item.width ?? undefined}
                          height={item.height ?? undefined}
                          loading="lazy"
                          className="block h-auto w-full transition duration-300 group-hover:scale-[1.015]"
                        />

                        {/* Top Floating Badges */}
                        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-1.5">
                          {item.videoDisplayUrl && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-950/75 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md">
                              <Film className="size-3 text-cyan-300" />
                              <span>動画</span>
                            </span>
                          )}
                          {item.linkedGuides && item.linkedGuides.length > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-blue-600/85 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md">
                              <Code2 className="size-3" />
                              <span>解説あり</span>
                            </span>
                          )}
                          {item.isCustom && (
                            <span className="rounded-full bg-emerald-600/85 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md">
                              独自登録
                            </span>
                          )}
                        </div>

                        {/* Favorite Button */}
                        <button
                          type="button"
                          onClick={(e) => handleQuickFavoriteCard(e, item)}
                          aria-label={item.isFavorite ? 'お気に入り解除' : 'お気に入り登録'}
                          className={`absolute right-3 top-3 flex size-8 items-center justify-center rounded-full backdrop-blur-md transition ${
                            item.isFavorite
                              ? 'bg-rose-500 text-white shadow'
                              : 'bg-slate-950/55 text-white/80 opacity-0 group-hover:opacity-100 hover:bg-slate-950/80'
                          }`}
                        >
                          <Heart className={`size-4 ${item.isFavorite ? 'fill-current' : ''}`} />
                        </button>
                      </div>

                      <div className="p-3.5 space-y-2">
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="truncate text-xs font-semibold text-[var(--text-primary)]">
                            {item.title}
                          </h3>
                          <span className="shrink-0 truncate max-w-[110px] text-[11px] text-[var(--text-muted)]">
                            {item.author}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1">
                          {item.uiComponents.slice(0, 2).map((comp) => (
                            <span
                              key={comp}
                              className="rounded-full bg-blue-500/10 px-2 py-0.5 text-[10.5px] font-medium text-blue-400"
                            >
                              {comp}
                            </span>
                          ))}
                          <span className="rounded-full bg-[var(--bg-glass-subtle)] px-2 py-0.5 text-[10.5px] text-[var(--text-muted)]">
                            {item.themeTone}
                          </span>
                          {item.manualTags.slice(0, 2).map((mt) => (
                            <span
                              key={mt}
                              className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10.5px] text-emerald-400"
                            >
                              #{mt}
                            </span>
                          ))}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {items.length < total && (
                <div className="mt-8 flex justify-center">
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={handleLoadMore}
                    className="liquid-glass rounded-full px-6 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-blue-400"
                  >
                    {loadingMore
                      ? '読み込み中...'
                      : `さらに作品を読み込む（残り ${total - items.length} 件）`}
                  </button>
                </div>
              )}
            </>
          )}

          {/* PROMPTS LIBRARY VIEW */}
          {section === 'prompts' && (
            <div className="grid gap-4 lg:grid-cols-2">
              {items.map((item) => (
                <article
                  key={item.id}
                  className="liquid-glass flex flex-col gap-4 rounded-3xl p-4 sm:flex-row"
                >
                  <div
                    onClick={() => {
                      setStandaloneDetailItem(null);
                      setSelectedItemSlug(item.slug);
                    }}
                    className="sm:w-48 shrink-0 cursor-pointer overflow-hidden rounded-2xl bg-slate-950/30 flex items-center justify-center"
                  >
                    <img
                      src={item.coverDisplayUrl}
                      alt={item.title}
                      loading="lazy"
                      className="max-h-48 w-auto h-auto object-contain rounded-xl"
                    />
                  </div>

                  <div className="flex flex-1 flex-col justify-between space-y-3 min-w-0">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setStandaloneDetailItem(null);
                            setSelectedItemSlug(item.slug);
                          }}
                          className="truncate text-sm font-bold text-[var(--text-primary)] hover:text-blue-400 text-left"
                        >
                          {item.title}
                        </button>
                        <span className="shrink-0 text-[11px] text-[var(--text-muted)]">{item.author}</span>
                      </div>

                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {item.uiComponents.map((c) => (
                          <span
                            key={c}
                            className="rounded-full bg-blue-500/10 px-2 py-0.5 text-[10.5px] text-blue-400"
                          >
                            {c}
                          </span>
                        ))}
                      </div>

                      <div className="mt-2.5 rounded-xl bg-slate-950/55 p-2.5 font-mono text-[11.5px] leading-relaxed text-slate-200 line-clamp-4">
                        {item.promptPositive}
                      </div>
                      {item.promptParams && (
                        <div className="mt-1.5 text-[11px] text-[var(--text-muted)] font-mono">
                          推奨パラメータ: {item.promptParams}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(item.promptRaw);
                          setCopiedPromptId(item.id);
                          setTimeout(() => setCopiedPromptId(null), 1800);
                        }}
                        className="liquid-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium"
                      >
                        {copiedPromptId === item.id ? (
                          <Check className="size-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="size-3.5" />
                        )}
                        <span>{copiedPromptId === item.id ? 'コピー済み' : 'プロンプトをコピー'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setStandaloneDetailItem(null);
                          setSelectedItemSlug(item.slug);
                        }}
                        className="liquid-pill rounded-full px-3 py-1.5 text-xs font-medium text-blue-400"
                      >
                        詳細を開く
                      </button>
                    </div>
                  </div>
                </article>
              ))}

              {items.length < total && (
                <div className="lg:col-span-2 mt-4 flex justify-center">
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={handleLoadMore}
                    className="liquid-glass rounded-full px-6 py-2.5 text-xs font-semibold text-[var(--text-primary)]"
                  >
                    {loadingMore
                      ? '読み込み中...'
                      : `さらにプロンプトを読み込む（残り ${total - items.length} 件）`}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* =========================================================
          SECTION 3: IMPLEMENTATION GUIDES & CODE SNIPPETS
         ========================================================= */}
      {section === 'guides' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
          {/* Left Sidebar: Guide List & Filters */}
          <aside className="liquid-glass h-fit rounded-3xl p-4 space-y-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={guideFilterQuery}
                onChange={(e) => setGuideFilterQuery(e.target.value)}
                placeholder="実装ガイド・コード断片を検索..."
                className="w-full rounded-full border border-[var(--border-subtle)] bg-[var(--bg-glass-subtle)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setGuideTagFilter('all')}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                  guideTagFilter === 'all' ? 'liquid-pill-active' : 'liquid-pill text-[var(--text-secondary)]'
                }`}
              >
                すべて ({guides.length})
              </button>
              {allGuideTags.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setGuideTagFilter(t)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                    guideTagFilter === t ? 'liquid-pill-active' : 'liquid-pill text-[var(--text-secondary)]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="max-h-[68vh] space-y-1.5 overflow-y-auto pr-1">
              {filteredGuides.map((g) => {
                const isSelected = activeGuide?.slug === g.slug;
                return (
                  <button
                    key={g.slug}
                    type="button"
                    onClick={() => setSelectedGuideSlug(g.slug)}
                    className={`w-full rounded-2xl p-3 text-left transition ${
                      isSelected
                        ? 'liquid-pill-active'
                        : 'hover:bg-[var(--bg-glass-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <div className="text-xs font-bold leading-snug text-[var(--text-primary)]">
                      {g.titleJa}
                    </div>
                    <div className="mt-1 line-clamp-2 text-[11px] text-[var(--text-muted)]">
                      {g.descriptionJa}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10.5px]">
                      {g.snippets.length > 0 && (
                        <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-blue-400">
                          コード {g.snippets.length} 件
                        </span>
                      )}
                      {g.linkedGallerySlugs.length > 0 && (
                        <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-violet-400">
                          関連作品 {g.linkedGallerySlugs.length} 件
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right Pane: Full Markdown Reader + Linked Gallery Works */}
          <main className="liquid-glass rounded-3xl p-6 sm:p-8">
            {activeGuide ? (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activeGuide.tags.map((t) => (
                      <span
                        key={t}
                        className="rounded-full bg-blue-500/15 px-2.5 py-0.5 text-xs font-medium text-blue-400"
                      >
                        {t}
                      </span>
                    ))}
                    {activeGuide.updatedAt && (
                      <span className="text-xs text-[var(--text-muted)] ml-2">
                        最終更新: {activeGuide.updatedAt}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setGuideLang('ja')}
                      className={`rounded-full px-3 py-1 text-xs font-medium ${
                        guideLang === 'ja' ? 'liquid-pill-active' : 'liquid-pill text-[var(--text-secondary)]'
                      }`}
                    >
                      日本語解説
                    </button>
                    {activeGuide.bodyMarkdownEn && (
                      <button
                        type="button"
                        onClick={() => setGuideLang('en')}
                        className={`rounded-full px-3 py-1 text-xs font-medium ${
                          guideLang === 'en' ? 'liquid-pill-active' : 'liquid-pill text-[var(--text-secondary)]'
                        }`}
                      >
                        英語原文
                      </button>
                    )}
                  </div>
                </div>

                {activeGuide.linkedGallerySlugs.length > 0 && (
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-glass-subtle)] p-4">
                    <div className="mb-2 text-xs font-semibold text-[var(--text-muted)]">
                      この記事で参照されているギャラリー作例（クリックで詳細・プロンプトを表示）
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {activeGuide.linkedGallerySlugs.map((slug) => (
                        <button
                          key={slug}
                          type="button"
                          onClick={() => handleOpenGalleryBySlug(slug)}
                          className="liquid-pill inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium text-blue-400"
                        >
                          <Sparkles className="size-3" />
                          <span>{slug}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <MarkdownViewer
                  markdown={
                    guideLang === 'ja'
                      ? activeGuide.bodyMarkdownJa || activeGuide.bodyMarkdownEn
                      : activeGuide.bodyMarkdownEn || activeGuide.bodyMarkdownJa
                  }
                  onOpenGallerySlug={handleOpenGalleryBySlug}
                />
              </div>
            ) : (
              <div className="py-16 text-center text-sm text-[var(--text-muted)]">
                左のリストから実装ガイドを選択してください。
              </div>
            )}
          </main>
        </div>
      )}

      {/* =========================================================
          SECTION 4: DESIGN & DEV RESOURCES
         ========================================================= */}
      {section === 'resources' && (
        <div className="mt-6 space-y-5">
          <div className="liquid-glass flex flex-wrap items-center justify-between gap-3 rounded-3xl p-4">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'すべて' },
                  { id: 'design', label: 'デザイン素材・Figmaキット' },
                  { id: 'dev', label: '開発ライブラリ・コンポーネント' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setResourceTypeFilter(t.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium ${
                    resourceTypeFilter === t.id
                      ? 'liquid-pill-active'
                      : 'liquid-pill text-[var(--text-secondary)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={resourceQuery}
                onChange={(e) => setResourceQuery(e.target.value)}
                placeholder="リソース名・配布元で絞り込み..."
                className="w-full rounded-full border border-[var(--border-subtle)] bg-[var(--bg-glass-subtle)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredResources.map((resItem) => (
              <article
                key={resItem.id}
                className="liquid-glass flex flex-col justify-between overflow-hidden rounded-3xl"
              >
                <div>
                  <div className="relative bg-slate-950/35 flex items-center justify-center overflow-hidden">
                    <img
                      src={resItem.coverDisplayUrl}
                      alt={resItem.title}
                      loading="lazy"
                      className="block h-auto max-h-56 w-full object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => handleToggleResourceFav(resItem)}
                      aria-label="リソースをお気に入り登録"
                      className={`absolute right-3 top-3 flex size-8 items-center justify-center rounded-full backdrop-blur-md ${
                        resItem.isFavorite
                          ? 'bg-rose-500 text-white'
                          : 'bg-slate-950/55 text-white/80 hover:bg-slate-950/80'
                      }`}
                    >
                      <Heart className={`size-4 ${resItem.isFavorite ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  <div className="p-5 space-y-2.5">
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="rounded-full bg-blue-500/15 px-2.5 py-0.5 font-medium text-blue-400">
                        {resItem.resourceTypeLabel}
                      </span>
                      <span className="text-[var(--text-muted)]">配布元: {resItem.sourceName}</span>
                    </div>

                    <h3 className="text-base font-bold text-[var(--text-primary)]">{resItem.title}</h3>
                    {resItem.subtitle && (
                      <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                        {resItem.subtitle}
                      </p>
                    )}
                  </div>
                </div>

                <div className="border-t border-[var(--border-subtle)] px-5 py-3.5 flex justify-end">
                  <a
                    href={resItem.originalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-4 py-1.5 text-xs font-medium text-white shadow hover:bg-blue-500"
                  >
                    <span>配布ページを開く</span>
                    <ExternalLink className="size-3.5" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* =========================================================
          SECTION 5: COLLECTIONS / REFERENCE BOARDS
         ========================================================= */}
      {section === 'collections' && (
        <div className="mt-6 space-y-6">
          <form
            onSubmit={handleCreateCollection}
            className="liquid-glass flex flex-wrap items-end gap-3 rounded-3xl p-5"
          >
            <div className="min-w-[220px] flex-1">
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                新規コレクション名
              </label>
              <input
                type="text"
                value={newCollectionName}
                onChange={(e) => setNewCollectionName(e.target.value)}
                placeholder="例: 次期iOSアプリのナビバー・カード候補"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-glass)] px-3.5 py-2 text-xs text-[var(--text-primary)] focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="min-w-[240px] flex-[1.5]">
              <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                用途・メモ（任意）
              </label>
              <input
                type="text"
                value={newCollectionDesc}
                onChange={(e) => setNewCollectionDesc(e.target.value)}
                placeholder="プロジェクトでの参照目的などを記述..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-glass)] px-3.5 py-2 text-xs text-[var(--text-primary)] focus:border-blue-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-5 py-2 text-xs font-semibold text-white shadow hover:bg-blue-500"
            >
              <FolderPlus className="size-4" />
              <span>コレクションを作成</span>
            </button>
          </form>

          {collections.length === 0 ? (
            <div className="liquid-glass rounded-3xl py-16 text-center text-xs text-[var(--text-muted)]">
              まだコレクションがありません。上のフォームから作成し、各作品の詳細画面から追加できます。
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {collections.map((col) => (
                <div
                  key={col.id}
                  className="liquid-glass flex flex-col justify-between overflow-hidden rounded-3xl p-5 space-y-4"
                >
                  <div>
                    <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-950/30 p-2 min-h-[140px]">
                      {col.coverPreviewUrls.length === 0 ? (
                        <div className="col-span-2 flex items-center justify-center text-xs text-[var(--text-muted)]">
                          作品未登録
                        </div>
                      ) : (
                        col.coverPreviewUrls.map((u, idx) => (
                          <img
                            key={idx}
                            src={u}
                            alt=""
                            className="h-28 w-full rounded-xl object-contain bg-slate-900/40"
                          />
                        ))
                      )}
                    </div>

                    <div className="mt-4 flex items-baseline justify-between gap-2">
                      <h3 className="text-base font-bold text-[var(--text-primary)]">{col.name}</h3>
                      <span className="shrink-0 text-xs text-blue-400 font-semibold">
                        {col.itemCount} 作品
                      </span>
                    </div>
                    {col.description && (
                      <p className="mt-1 text-xs text-[var(--text-muted)]">{col.description}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
                    <button
                      type="button"
                      onClick={() => handleDeleteCollection(col.id, col.name)}
                      className="inline-flex items-center gap-1 text-xs text-rose-400 hover:underline"
                    >
                      <Trash2 className="size-3.5" />
                      <span>削除</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveCollectionId(col.id);
                        setSection('gallery');
                      }}
                      className="liquid-pill-active rounded-full px-4 py-1.5 text-xs font-semibold"
                    >
                      収録作品をギャラリーで開く
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Detail Modal */}
      <DetailModal
        item={activeDetailItem}
        collections={collections}
        onClose={() => {
          setSelectedItemSlug(null);
          setStandaloneDetailItem(null);
        }}
        onPrev={
          selectedIndex > 0
            ? () => setSelectedItemSlug(items[selectedIndex - 1].slug)
            : null
        }
        onNext={
          selectedIndex >= 0 && selectedIndex < items.length - 1
            ? () => setSelectedItemSlug(items[selectedIndex + 1].slug)
            : null
        }
        onItemUpdated={(updated) => {
          setItems((prev) => prev.map((it) => (it.slug === updated.slug ? updated : it)));
          if (standaloneDetailItem?.slug === updated.slug) {
            setStandaloneDetailItem(updated);
          }
          refreshStatsAndCollections();
        }}
        onItemDeleted={(deletedSlug) => {
          setItems((prev) => prev.filter((it) => it.slug !== deletedSlug));
          setTotal((t) => Math.max(0, t - 1));
          refreshStatsAndCollections();
        }}
        onFilterByFacet={handleFilterByFacet}
        onOpenGuide={(gSlug) => {
          setSelectedGuideSlug(gSlug);
          setSection('guides');
        }}
        onCollectionsChanged={(nextCols) => setCollections(nextCols)}
      />

      {/* New Custom UI Item Modal */}
      <NewItemModal
        open={showNewModal}
        onClose={() => setShowNewModal(false)}
        onCreated={(created) => {
          setItems((prev) => [created, ...prev]);
          setTotal((t) => t + 1);
          refreshStatsAndCollections();
          setSection('gallery');
          setSelectedItemSlug(created.slug);
        }}
      />

      {/* Quick Search Command Palette */}
      <SearchPaletteModal
        open={showSearchPalette}
        guides={guides}
        resources={resources}
        onClose={() => setShowSearchPalette(false)}
        onSelectGalleryItem={(hit) => {
          setStandaloneDetailItem(hit);
          setSelectedItemSlug(hit.slug);
        }}
        onSelectGuide={(gSlug) => {
          setSelectedGuideSlug(gSlug);
          setSection('guides');
        }}
        onSelectResource={() => setSection('resources')}
        onApplyGalleryQuery={(q) => {
          setSearchQuery(q);
          setSection('gallery');
        }}
      />
    </div>
  );
}

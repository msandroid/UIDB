import type { ParsedStylePrompt } from './types';

interface RuleDef {
  label: string;
  aliases: string[];
  patterns: RegExp[];
}

export const UI_COMPONENT_RULES: RuleDef[] = [
  {
    label: 'ボタン・操作子',
    aliases: ['button', 'buttons', 'cta', 'pill button', 'hover effect', 'ボタン', '押しボタン'],
    patterns: [/\bbuttons?\b/i, /\bcta\b/i, /\btap to\b/i, /\bstepper\b/i, /botões/i],
  },
  {
    label: 'ナビゲーション・タブバー',
    aliases: ['navbar', 'navigation', 'tab bar', 'tabbar', 'menu bar', 'bottom bar', 'ナビ', 'タブバー', 'メニューバー', 'ヘッダー'],
    patterns: [/\bnav(?:igation|\s*bar|bar)?\b/i, /\btab\s*(?:bar|icon|navigation)\b/i, /\bmenu\s*bar\b/i, /\bbottom\s*bar\b/i],
  },
  {
    label: 'カード・パネル',
    aliases: ['card', 'bento', 'panel', 'tile', 'slab', 'カード', 'パネル', 'ベントー'],
    patterns: [/\bcards?\b/i, /\bbento\b/i, /\btiles?\b/i, /\bslab\b/i, /\bswap\s*box\b/i],
  },
  {
    label: 'ウィジェット',
    aliases: ['widget', 'widgets', 'clock', 'alarm', 'weather', 'ウィジェット', '時計', '天気', 'アラーム'],
    patterns: [/\bwidgets?\b/i, /\balarm\b/i, /\bweather\b/i, /\bflight\s*widgets?\b/i, /\bclock\b/i],
  },
  {
    label: 'ダッシュボード・統計チャート',
    aliases: ['dashboard', 'analytics', 'chart', 'saas', 'metrics', 'ダッシュボード', 'グラフ', '統計', '管理画面'],
    patterns: [/\bdashboards?\b/i, /\banalytics\b/i, /\bcharts?\b/i, /\bsaas\b/i, /\bmacro\s*tracking\b/i],
  },
  {
    label: '音楽・メディアプレイヤー',
    aliases: ['music', 'audio', 'player', 'spotify', 'podcast', 'tv', '音楽', 'プレイヤー', 'オーディオ', '再生'],
    patterns: [/\bmusic\b/i, /\baudio\s*player\b/i, /\bspotify\b/i, /\bmedia\s*player\b/i, /\bpodcast\b/i],
  },
  {
    label: 'アプリアイコン・ロゴ',
    aliases: ['icon', 'app icon', 'logo', 'アイコン', 'ロゴ', 'シンボル'],
    patterns: [/\bapp\s*icons?\b/i, /\bicons?\b/i, /\blogo\b/i],
  },
  {
    label: 'モーダル・通知・シート',
    aliases: ['modal', 'dialog', 'popup', 'notification', 'toast', 'sheet', 'モーダル', 'ダイアログ', '通知', 'ポップアップ'],
    patterns: [/\bmodals?\b/i, /\bdialog\b/i, /\bnotifications?\b/i, /\bpop-?up\b/i, /\boverlay\b/i],
  },
  {
    label: '検索・入力・認証画面',
    aliases: ['search', 'input', 'otp', 'pin', 'login', 'form', 'dropdown', '検索', '入力', 'フォーム', 'ドロップダウン', '認証'],
    patterns: [/\bsearch\b/i, /\botp\b/i, /\bpin\s*verification\b/i, /\bdropdown\b/i, /\binput\b/i, /\bonboarding\b/i],
  },
  {
    label: 'サイドバー・メニュー・フォルダ',
    aliases: ['sidebar', 'menu', 'folder', 'workspace', 'notes', 'サイドバー', 'メニュー', 'フォルダ', 'ノート', 'メモ'],
    patterns: [/\bsidebar\b/i, /\bpink-menu\b/i, /\bmenu\b/i, /\bfolders?\b/i, /\bnotes\s*app\b/i, /\breminders?\b/i],
  },
  {
    label: '設定・スライダー・切替スイッチ',
    aliases: ['settings', 'toggle', 'slider', 'switch', 'control', '設定', 'スライダー', 'トグル', 'スイッチ'],
    patterns: [/\bsettings\b/i, /\btoggle\b/i, /\bslider\b/i, /\bmode:\s*on\b/i, /\bswitch\b/i],
  },
  {
    label: '決済・金融・ウォレット',
    aliases: ['finance', 'fintech', 'crypto', 'wallet', 'debit', 'banking', 'payment', '金融', '決済', 'ウォレット', '銀行'],
    patterns: [/\bfinance\b/i, /\bfintech\b/i, /\bcrypto\b/i, /\bwallet\b/i, /\bdebit\s*card\b/i, /\bbanking\b/i, /\bpayment\b/i],
  },
  {
    label: 'マップ・移動・ナビ画面',
    aliases: ['map', 'maps', 'waze', 'travel', 'flight', 'taxi', '地図', 'マップ', '旅行', 'フライト'],
    patterns: [/\bmaps?\b/i, /\bwaze\b/i, /\btravel\b/i, /\bflight\b/i, /\btaxi\b/i],
  },
  {
    label: '音声・AIアシスタントUI',
    aliases: ['voice', 'assistant', 'ai app', 'co-pilot', 'chat', '音声', 'アシスタント', 'チャット'],
    patterns: [/\bvoice\b/i, /\bassistant\b/i, /\btalk\b/i, /\bchat\s*bar\b/i, /\bai\s*(?:app|workspace|co-pilot)\b/i],
  },
  {
    label: '3Dオブジェクト・光学アート',
    aliases: ['3d', 'sculpture', 'cube', 'bubble', 'caustics', 'abstract', '3D表現', '立体', 'アート', '流体'],
    patterns: [/\b3d\b/i, /\bcaustics\b/i, /\bbubble\b/i, /\bsculpture\b/i, /\bcube\b/i, /\babstract\b/i],
  },
];

export const PLATFORM_RULES: RuleDef[] = [
  {
    label: 'iOS / iPhone',
    aliases: ['ios', 'ios 26', 'ios 27', 'iphone', 'apple mobile', 'アイフォン'],
    patterns: [/\bios(?:\s*2[67])?\b/i, /\biphone\b/i],
  },
  {
    label: 'iPadOS',
    aliases: ['ipados', 'ipad', 'アイパッド', 'タブレット'],
    patterns: [/\bipados\b/i, /\bipad\b/i],
  },
  {
    label: 'macOS / デスクトップ',
    aliases: ['macos', 'mac', 'tahoe', 'big sur', 'desktop', 'デスクトップ', 'マック'],
    patterns: [/\bmacos\b/i, /\bmac\s*menu\b/i, /\btahoe\b/i, /\bbig\s*sur\b/i, /\bdesktop\b/i],
  },
  {
    label: 'visionOS / 空間UI',
    aliases: ['visionos', 'vision pro', 'ar glasses', 'spatial', '空間UI', 'グラス'],
    patterns: [/\bvision\s*(?:os|pro)\b/i, /\bar\s*glasses\b/i, /\bspatial\b/i],
  },
  {
    label: 'watchOS / ウェアラブル',
    aliases: ['watchos', 'smart watch', 'apple watch', 'スマートウォッチ', '腕時計'],
    patterns: [/\bsmart\s*watch\b/i, /\bwatch\s*os\b/i, /\bapple\s*watch\b/i],
  },
  {
    label: 'Web / ブラウザ',
    aliases: ['web', 'website', 'webgl', 'webgl2', 'saas', 'html', 'css', 'ウェブ', 'ブラウザ', 'サイト'],
    patterns: [/\bweb(?:gl2?|site|3)?\b/i, /\bsaas\b/i, /\bhtml\b/i, /\bbrowser\b/i],
  },
  {
    label: 'モバイルアプリ全般',
    aliases: ['mobile app', 'mobile ui', 'app ui', 'モバイル', 'スマホアプリ'],
    patterns: [/\bmobile\s*(?:app|ui|health|finance|banking)\b/i, /\bsmartphone\b/i],
  },
  {
    label: 'Figma / デザインシステム',
    aliases: ['figma', 'psd', 'sketch', 'ui kit', 'フィグマ', 'デザインキット'],
    patterns: [/\bfigma\b/i, /\bpsd\b/i, /\bsketch\b/i, /\bui\s*kit\b/i],
  },
];

export const MATERIAL_RULES: RuleDef[] = [
  {
    label: '屈折・レンズ歪み',
    aliases: ['refraction', 'refractive', 'lens', 'caustics', 'optical', 'bending', '屈折', 'レンズ', '光学'],
    patterns: [/\brefract(?:ion|ive|s)?\b/i, /\blens\b/i, /\bcaustics\b/i, /\boptical\b/i, /\bprismatic\b/i, /\bdisplacement\b/i],
  },
  {
    label: 'フロスト・すりガラス',
    aliases: ['frosted', 'blur', 'translucent', 'matte glass', 'すりガラス', 'フロスト', 'ぼかし', '半透明'],
    patterns: [/\bfrosted\b/i, /\btranslucent\b/i, /\bblurred?\b/i, /\bglassmorphism\b/i],
  },
  {
    label: 'スペキュラー光沢・リム光',
    aliases: ['glossy', 'specular', 'rim light', 'highlights', 'reflections', 'shine', '光沢', 'ハイライト', '反射'],
    patterns: [/\bglossy\b/i, /\bspecular\b/i, /\brim\b/i, /\bhighlights?\b/i, /\breflections?\b/i, /\blight\s*streaks?\b/i],
  },
  {
    label: 'プリズム・虹彩エッジ',
    aliases: ['iridescent', 'prismatic', 'chromatic', 'rainbow', 'dispersion', 'プリズム', '虹色', '色収差'],
    patterns: [/\biridescen(?:t|ce)\b/i, /\bprismatic\b/i, /\brainbow\b/i, /\bchromatic\b/i, /\bholographic\b/i],
  },
  {
    label: '流体・モーション表現',
    aliases: ['fluid', 'motion', 'animated', 'animation', 'ripple', 'morphing', '流体', 'アニメーション', '動き', 'モーフィング'],
    patterns: [/\bfluid\b/i, /\bmotion\b/i, /\banimat(?:ed|ion)\b/i, /\bripples?\b/i, /\bmorphing\b/i, /\bslo-?motion\b/i],
  },
  {
    label: '多層レイヤー・奥行き',
    aliases: ['layered', 'depth', 'floating', 'dimensional', 'shadow', 'レイヤー', '奥行き', '浮遊感', '立体感'],
    patterns: [/\blayered\b/i, /\bdepth\b/i, /\bfloating\b/i, /\bdimensional\b/i],
  },
];

export const COLOR_RULES: RuleDef[] = [
  { label: 'ブルー・シアン系', aliases: ['blue', 'cyan', 'teal', 'azure', '青', '水色', 'ブルー'], patterns: [/\bblues?\b/i, /\bcyan\b/i, /\bteal\b/i, /\bazure\b/i] },
  { label: 'パープル・バイオレット系', aliases: ['purple', 'violet', 'lavender', '紫', 'パープル'], patterns: [/\bpurples?\b/i, /\bviolet\b/i, /\blavender\b/i] },
  { label: 'ピンク・マゼンタ系', aliases: ['pink', 'magenta', 'rose', 'coral', 'ピンク', 'ローズ'], patterns: [/\bpinks?\b/i, /\bmagenta\b/i, /\brose\b/i, /\bcoral\b/i] },
  { label: 'グリーン・エメラルド系', aliases: ['green', 'emerald', 'mint', '緑', 'グリーン', 'ミント'], patterns: [/\bgreens?\b/i, /\bemerald\b/i, /\bmint\b/i] },
  { label: 'オレンジ・アンバー・暖色系', aliases: ['orange', 'amber', 'gold', 'warm', 'yellow', 'オレンジ', 'ゴールド', '暖色', '黄色'], patterns: [/\borange\b/i, /\bamber\b/i, /\bgold(?:en)?\b/i, /\bwarm\s*gradient\b/i, /\byellow\b/i] },
  { label: 'モノクロ・シルバー・無彩色', aliases: ['monochrome', 'silver', 'white', 'gray', 'neutral', 'モノクロ', '白', '黒', 'シルバー', '無彩色'], patterns: [/\bmonochrom(?:e|atic)\b/i, /\bsilver\b/i, /\bneutral\s*(?:palette|tones)\b/i, /\bgrayscale\b/i] },
  { label: 'パステル・淡色系', aliases: ['pastel', 'soft color', 'パステル', '淡色'], patterns: [/\bpastel\b/i, /\bsoft\s*tones\b/i] },
  { label: 'ネオン・高彩度グラデーション', aliases: ['neon', 'vibrant', 'saturated', 'gradient', 'ネオン', 'グラデーション', 'ビビッド'], patterns: [/\bneon\b/i, /\bvibrant\b/i, /\bsaturated\b/i] },
];

export function parseStylePrompt(raw: string | null | undefined): ParsedStylePrompt {
  const text = (raw ?? '').trim();
  if (!text) {
    return { positive: '', negative: '', parameters: '', raw: '' };
  }
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const posLines: string[] = [];
  let negative = '';
  let parameters = '';

  for (const line of lines) {
    if (/^negative\s*:/i.test(line)) {
      negative = line.replace(/^negative\s*:\s*/i, '').trim();
    } else if (/^parameters?\s*:/i.test(line)) {
      parameters = line.replace(/^parameters?\s*:\s*/i, '').trim();
    } else if (line.startsWith('--')) {
      parameters = parameters ? `${parameters} ${line}` : line;
    } else {
      posLines.push(line);
    }
  }

  return {
    positive: posLines.join(' '),
    negative,
    parameters,
    raw: text,
  };
}

export function computeAspectGroup(width: number | null, height: number | null, promptParams: string): string {
  if (width && height && height > 0) {
    const ratio = width / height;
    if (ratio < 0.82) return '縦長（モバイル向き）';
    if (ratio <= 1.15) return '正方形に近い比率';
    if (ratio <= 1.5) return '標準横長（4:3）';
    return 'ワイド横長（16:9）';
  }
  if (/--ar\s+9:16|--ar\s+3:4|--ar\s+2:3/i.test(promptParams)) return '縦長（モバイル向き）';
  if (/--ar\s+1:1/i.test(promptParams)) return '正方形に近い比率';
  if (/--ar\s+4:3/i.test(promptParams)) return '標準横長（4:3）';
  if (/--ar\s+16:9/i.test(promptParams)) return 'ワイド横長（16:9）';
  return '標準横長（4:3）';
}

export function classifyThemeTone(corpus: string): string {
  const lower = corpus.toLowerCase();
  const darkScore =
    (/\bdark\s*(?:mode|ui|theme|background|palette|and\s*vibrant|backdrop)\b/.test(lower) ? 2 : 0) +
    (/\bmoody\b|\bdeep\s*(?:black|navy|charcoal)\b|\bnight\b|\bobsidian\b/.test(lower) ? 1 : 0);
  const lightScore =
    (/\blight\s*(?:mode|ui|theme|background)\b|\bbright\s*(?:background|airy|clean)\b|\bwhite\s*background\b/.test(lower) ? 2 : 0) +
    (/\bpastel\b|\bairy\b|\bdaylight\b|\bsoft\s*white\b/.test(lower) ? 1 : 0);

  if (darkScore > lightScore && darkScore > 0) return 'ダーク調';
  if (lightScore > darkScore && lightScore > 0) return 'ライト調';
  if (/\bvibrant\b|\bcolorful\b|\bgradient\b/.test(lower)) return '高彩度・グラデーション';
  return '中間・バランス調';
}

export interface ClassificationResult {
  categoriesJa: string[];
  uiComponents: string[];
  platforms: string[];
  themeTone: string;
  materialTraits: string[];
  colorTags: string[];
  aspectGroup: string;
  searchTokens: string;
}

export function classifyGalleryItem(input: {
  title: string;
  category: string;
  rawTag?: string;
  description?: string;
  promptPositive?: string;
  promptParams?: string;
  hasVideo: boolean;
  width: number | null;
  height: number | null;
}): ClassificationResult {
  // Match UI components primarily on title + description + positive prompt (NOT negative prompt!)
  const primaryCorpus = [input.title, input.description ?? ''].join(' \n ');
  const fullPositiveCorpus = [input.title, input.description ?? '', input.promptPositive ?? ''].join(' \n ');

  const categoriesJa: string[] = [];
  if (input.category === 'ui' || /ui/i.test(input.rawTag ?? '')) categoriesJa.push('デザイン画面');
  if (input.category === 'art' || /art/i.test(input.rawTag ?? '')) categoriesJa.push('アート');
  if (input.hasVideo || input.category === 'video') categoriesJa.push('動画');
  if (categoriesJa.length === 0) categoriesJa.push('デザイン画面');

  const uiComponents: string[] = [];
  const matchedAliases = new Set<string>();

  for (const rule of UI_COMPONENT_RULES) {
    if (rule.patterns.some((re) => re.test(primaryCorpus))) {
      uiComponents.push(rule.label);
      rule.aliases.forEach((a) => matchedAliases.add(a));
    }
  }
  // Fallback check against positive style prompt if title/description was generic
  if (uiComponents.length === 0) {
    for (const rule of UI_COMPONENT_RULES) {
      if (rule.patterns.some((re) => re.test(fullPositiveCorpus))) {
        uiComponents.push(rule.label);
        rule.aliases.forEach((a) => matchedAliases.add(a));
      }
    }
  }
  if (uiComponents.length === 0) {
    if (input.category === 'art') {
      uiComponents.push('3Dオブジェクト・光学アート');
    } else {
      uiComponents.push('汎用グラスUI画面');
    }
  }

  const platforms: string[] = [];
  for (const rule of PLATFORM_RULES) {
    if (rule.patterns.some((re) => re.test(fullPositiveCorpus))) {
      platforms.push(rule.label);
      rule.aliases.forEach((a) => matchedAliases.add(a));
    }
  }
  if (platforms.length === 0 && input.category === 'ui') {
    platforms.push('モバイルアプリ全般');
  }

  const materialTraits: string[] = [];
  for (const rule of MATERIAL_RULES) {
    if (rule.patterns.some((re) => re.test(fullPositiveCorpus))) {
      materialTraits.push(rule.label);
      rule.aliases.forEach((a) => matchedAliases.add(a));
    }
  }
  if (materialTraits.length === 0) {
    materialTraits.push('フロスト・すりガラス');
  }

  const colorTags: string[] = [];
  for (const rule of COLOR_RULES) {
    if (rule.patterns.some((re) => re.test(fullPositiveCorpus))) {
      colorTags.push(rule.label);
      rule.aliases.forEach((a) => matchedAliases.add(a));
    }
  }

  const themeTone = classifyThemeTone(fullPositiveCorpus);
  const aspectGroup = computeAspectGroup(input.width, input.height, input.promptParams ?? '');

  const searchTokens = [
    ...categoriesJa,
    ...uiComponents,
    ...platforms,
    themeTone,
    ...materialTraits,
    ...colorTags,
    aspectGroup,
    ...matchedAliases,
  ].join(' ');

  return {
    categoriesJa,
    uiComponents,
    platforms,
    themeTone,
    materialTraits,
    colorTags,
    aspectGroup,
    searchTokens,
  };
}

const QUERY_SYNONYM_MAP: Record<string, string[]> = {
  ナビ: ['ナビゲーション', 'navbar', 'navigation', 'tab bar'],
  ナビバー: ['ナビゲーション', 'navbar', 'navigation'],
  タブ: ['タブバー', 'tab bar', 'tab'],
  ボタン: ['button', 'buttons', 'ボタン・操作子'],
  カード: ['card', 'bento', 'カード・パネル'],
  ウィジェット: ['widget', 'widgets'],
  ダッシュボード: ['dashboard', 'analytics', 'chart'],
  音楽: ['music', 'audio', 'spotify', 'player'],
  プレイヤー: ['player', 'music', 'audio'],
  アイコン: ['icon', 'app icon', 'logo'],
  モーダル: ['modal', 'dialog', 'popup', 'notification'],
  通知: ['notification', 'modal'],
  検索: ['search', 'dropdown', 'input'],
  サイドバー: ['sidebar', 'menu'],
  設定: ['settings', 'slider', 'toggle'],
  金融: ['finance', 'fintech', 'crypto', 'wallet', 'banking'],
  決済: ['payment', 'wallet', 'debit', 'finance'],
  地図: ['map', 'maps', 'waze', 'navigation'],
  マップ: ['map', 'maps', 'waze'],
  音声: ['voice', 'assistant', 'talk'],
  屈折: ['refraction', 'refractive', 'lens', 'caustics', 'displacement'],
  すりガラス: ['frosted', 'blur', 'glassmorphism'],
  ダーク: ['ダーク調', 'dark'],
  ライト: ['ライト調', 'light'],
  動画: ['video', 'motion', 'animation'],
  コード: ['css', 'swiftui', 'react', 'svg', 'flutter'],
};

export function expandSearchTerms(rawQuery: string): string[] {
  const trimmed = rawQuery.trim();
  if (!trimmed) return [];
  const rawTokens = trimmed.split(/[\s　,、]+/).filter(Boolean);
  const expanded = new Set<string>();
  for (const tok of rawTokens) {
    expanded.add(tok);
    const lower = tok.toLowerCase();
    for (const [key, syns] of Object.entries(QUERY_SYNONYM_MAP)) {
      if (lower === key.toLowerCase() || key.includes(tok)) {
        syns.forEach((s) => expanded.add(s));
      }
    }
  }
  return [...expanded];
}

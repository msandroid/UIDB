# リキッドグラス UIデータベース (`UIDB`)

`https://liquidglassdesign.com/` の実データ（ギャラリー作品全 **209件**、画像生成スタイルプロンプト **208件**、デザイン・開発リソース **12件**、日英実装ガイド **23本** および抽出コードスニペット **35件**）を収録し、ローカル環境で検索・閲覧・整理・拡張できる Web アプリケーション＋SQLite データベースです。

---

## 画面見本（プレビュー）

### 1. ギャラリー一覧（Masonry グリッド＆多軸フィルタ）
UI部品種別（ボタン・ナビゲーションバー・カード・ウィジェット等）、想定環境（iOS / macOS / Web / visionOS 等）、明暗テーマ、質感・配色で瞬時に絞り込めます。

![ギャラリー一覧画面の見本](docs/screenshots/gallery-dark.png)

### 2. 2カラム詳細モーダル＆AI仕様書出力
元画像・動画のアスペクト比を保ったままプレビューし、自動分類タグ・スタイルプロンプト・設計メモ・紐付けコード・関連ガイド記事を1画面で参照・編集できます。AIエージェント向けの Markdown / JSON 仕様書もワンクリックでコピー可能です。

![2カラム詳細モーダルの見本](docs/screenshots/detail-modal.png)

### 3. プロンプト一覧（208件のスタイルプロンプト）
すべての作品に紐づく画像生成用スタイルプロンプト（ポジティブ／ネガティブ／推奨パラメータ）をサムネイル付きで一覧検索・コピーできます。

![プロンプト一覧画面の見本](docs/screenshots/prompts-library.png)

### 4. 実装ガイド・コード断片ビューア（日英切り替え＆相互リンク）
SwiftUI（`.glassEffect()`）、CSS（`backdrop-filter`）、SVG（`feDisplacementMap` 屈折フィルター）、React / Flutter 等の実装ガイド 23本を日本語・英語原文で閲覧でき、記事内の作例カードへ直接ジャンプできます。

![実装ガイドとコード断片画面の見本](docs/screenshots/guides-code.png)

---

## 主な機能
- **Masonry ギャラリー＆2カラム詳細モーダル**: 元画像・動画のアスペクト比を保持した高速プレビュー（初回同期時に全221枚の静止画をローカル保存／ローカル未取得時は元CDN URLへ自動フォールバック）
- **UI部品・環境・光学特性の自動構造化**: ボタン・ナビゲーションバー・カード・ウィジェット・ダッシュボード等の部品種別、想定環境、明暗テーマ、材質特性、配色をルールベースで自動分類（外部有料APIキー不要）
- **日英バイリンガル横断検索**: 日本語タグ（`ナビ`、`ボタン`、`屈折` 等）と英語プロンプト・キーワードの両方で横断検索（`Ctrl+K` ショートカット対応）
- **整理・拡張ワークフロー**:
  - お気に入り登録・プロジェクト別コレクション作成
  - 手動カスタムタグの追加・削除
  - 各作品への個人メモ・実装コード（CSS / SwiftUI / React 等）の紐付け保存
  - 独自UI資料（ローカル画像アップロードまたはURL）の新規登録
  - AIエージェント向けデザイン仕様書（Markdown / JSON）のワンクリックコピー
- **ユーザー編集を保護する差分同期**: Web画面右上の「差分同期」ボタンまたは `npm run sync` から、お気に入り・メモ・手動タグ・独自登録データを保持したまま新着データを差分取得

---

## クイックスタート

```powershell
git clone https://github.com/msandroid/UIDB.git
cd UIDB
npm install

# 開発サーバー起動 (http://localhost:3456)
npm run dev
```

### よく使うコマンド

```powershell
# 元サイトから差分同期＆静止画ローカルキャッシュ取得（CLI）
npm run sync

# 大容量動画ファイルもすべてローカル保存したい場合（任意）
npm run download:videos

# CLI からの高速検索・統計確認
npm run query
npm run query -- "ナビゲーション"
```

#### CLI 検索実行例（`npm run query -- "ナビ"`）

```text
[INFO] Query "ナビ" -> 20 gallery matches, 5 guide matches
- [tab-icon-bar-design] tab icon bar design (Onyekachi Mbaike) | UI: ナビゲーション・タブバー, アプリアイコン・ロゴ | Theme: 中間・バランス調
- [minimal-navigation-maximum-clarity] Minimal navigation, maximum clarity. (freely) | UI: ナビゲーション・タブバー | Theme: ライト調
- [apple-liquid-glass-design-navigation-bar] Apple Liquid Glass Design Navigation Bar (Nikolashvili Nodo) | UI: ナビゲーション・タブバー | Theme: 高彩度・グラデーション
- [GUIDE: liquid-glass-tab-bar] Liquid Glass タブバーとナビゲーションバー：デザインとコード (snippets: 3)
```

詳細な設計・テーブル構成は [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) を参照してください。

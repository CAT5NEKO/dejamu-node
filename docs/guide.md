# DejamuNode使い方ガイド

## インストールと初期化

```sh
npm install dejamu-node
npx dejamu init
npm run build
npm run serve
```

`dejamu init`は空のディレクトリに`package.json`、`tsconfig.json`、`dejamu.config.ts`、サンプルページを生成します。

## コマンド

```sh
dejamu build
dejamu rebuild
dejamu serve 8000
dejamu init
```

コマンド実行時`-c, --config <path>`を指定できます。既定値は`dejamu.config.ts`です。

## 設定例

```ts
import { defineConfig } from "dejamu-node";
import PreactPlugin from "dejamu-node/plugins/preact";
import MarkdownPlugin from "dejamu-node/plugins/markdown";
import MdAssetPlugin from "dejamu-node/plugins/markdown/assets";
import { StaticPlugin } from "dejamu-node/plugins/static";

export default defineConfig({
  entryPoints: ["pages/**/*.{jsx,tsx,md}"],
  plugins: [
    PreactPlugin(),
    MarkdownPlugin({
      plugins: [MdAssetPlugin()],
    }),
    StaticPlugin({
      inputs: [{ staticRoot: "./static/", dest: "/" }],
    }),
  ],
});
```

`Config`の項目は`entryPoints`、`plugins`、`base`、`pagesDir`、`outDir`です。  
`pagesDir`の既定値は`pages`、`outDir`の既定値は`.out`です。

## パスとデプロイ

公開URLは`base`と出力相対パスから一貫して生成されます。

- ルート配信・ローカル開発: `base: "/"`
- GitHub Pagesのプロジェクトサイト: `base: "/repo/"`
- `base`は環境変数`DEJAMU_BASE`でも指定できます。

```ts
export default defineConfig({
  base: process.env.DEJAMU_BASE,
  entryPoints: ["pages/**/*.{jsx,tsx,md}"],
  plugins: [PreactPlugin(), MarkdownPlugin()],
});
```

```sh
DEJAMU_BASE=/repo/ npm run build
```

開発サーバーも`base`を解釈します。`base: "/repo/"`のとき`/repo/`配下を配信し、`/repo`へアクセスすると`/repo/`へリダイレクトします。

Markdown内の相対画像はMarkdownファイルの位置を基準に解決されます。画像・CSS・スクリプト・静的ファイルのURLはすべて同じ解決器を通り、URLエンコードと`base`付与が行われます。

コンポーネントから画像やアセットを参照する場合は`asset`を使用します。

```tsx
import { asset } from "dejamu-node";

export default function Page() {
  return <img src={asset("/images/logo.png")} />;
}
```

## プラグイン

| プラグイン | import |
| --- | --- |
| Preact | `dejamu-node/plugins/preact` |
| Markdown | `dejamu-node/plugins/markdown` |
| Highlight.js | `dejamu-node/plugins/markdown/highlight` |
| Markdown画像アセット | `dejamu-node/plugins/markdown/assets` |
| Twind | `dejamu-node/plugins/twind` |
| PostCSS | `dejamu-node/plugins/postcss` |
| Static | `dejamu-node/plugins/static` |
| XML | `dejamu-node/plugins/xml` |
| Virtual | `dejamu-node/plugins/virtual` |
| Hot Reload | `dejamu-node/plugins/hot-reload` |

開発サーバーではHot Reloadプラグインが自動的に追加されます。

## 公開API

```ts
import { asset, defineConfig, Head, loadConfig } from "dejamu-node";
```

`DejamuContext`や`PublicPathResolver`、`resolvePageOutput`もパッケージルートから利用できます。

## 開発

```sh
npm install
npm run check
npm test
npm run build
```

Node.js 26以上が必要です。コード内にコメントを書かないルールがあり、`npm run check:comments`で検査します。

## Deno版からの移行

- `deno.json`、`depm.json`、`deno task`を削除し、Node.js 26とnpmを使う。
- `npm:`指定やimport mapを削除し、npmパッケージを通常のimportに変更する。
- `dejamu/...`のimportを`dejamu-node/...`に変更する。
- `dejamu.config.ts`は`defineConfig`を使ったNodeのESMとして記述する。
- 設定やページのTSXはNode.js 26とesbuildで扱うため、`tsx`は不要になった。
- Nikki固有のRSSプラグイン、TwindComponentPlugin、個人コンポーネントは含まない。

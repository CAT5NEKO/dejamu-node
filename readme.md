# DejamuNode

いかそばリスペクト  
Dejamuのパス構造や機能は残しつつNode26以上で動作する静的サイトジェネレーターです。  
Preact による SSR、islands ハイドレーション、Markdown、Twind、PostCSS、XML、仮想ファイルに対応しています。

## 導入

```sh
npm install dejamu-node
npx dejamu init
npm run build
npm run serve
```

`dejamu init` は空のディレクトリに `package.json`、`tsconfig.json`、`dejamu.config.ts`、サンプルページを生成します。  
詳細は[docs/guide.md](docs/guide.md) を参照してください。  

## ライセンス

MIT License。  
元の Dejamu の著作権表示を `LICENSE` に保持しています。

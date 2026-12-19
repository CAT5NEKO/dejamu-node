import { defineConfig } from "dejamu-node";
import PreactPlugin from "dejamu-node/plugins/preact";
import MarkdownPlugin from "dejamu-node/plugins/markdown";

export default defineConfig({
  entryPoints: ["pages/**/*.{jsx,tsx,md}"],
  plugins: [
    PreactPlugin(),
    MarkdownPlugin(),
  ],
});

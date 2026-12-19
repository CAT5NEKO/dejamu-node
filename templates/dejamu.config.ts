import { defineConfig } from "dejamu-node";
import PreactPlugin from "dejamu-node/plugins/preact";
import MarkdownPlugin from "dejamu-node/plugins/markdown";
import { StaticPlugin } from "dejamu-node/plugins/static";

export default defineConfig({
  entryPoints: ["pages/**/*.{jsx,tsx,md}"],
  plugins: [
    PreactPlugin(),
    MarkdownPlugin(),
    StaticPlugin({
      inputs: [{ staticRoot: "./static/", dest: "/" }],
    }),
  ],
});

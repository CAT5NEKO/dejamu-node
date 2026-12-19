import type { DejamuPlugin } from "../plugins/index.ts";

export interface Config {
  entryPoints: (string | RegExp)[];
  plugins: DejamuPlugin[];
  base?: string;
  pagesDir?: string;
  outDir?: string;
}

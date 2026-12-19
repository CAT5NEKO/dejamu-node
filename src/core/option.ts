import * as esbuild from "esbuild";
import type {
  BuildOptions,
  Plugin as EsbuildPlugin,
} from "esbuild";
import path from "node:path";
import type { Config } from "./config/config.interface.ts";
import { globFiles, walkFiles } from "../shared/glob.ts";
import { toPosixPath } from "./paths.ts";

async function collectEntryPoints(
  config: Config,
  rootDir: string,
  additionalEntryPoints: string[],
): Promise<string[]> {
  const entries = new Set<string>();
  for (const entry of additionalEntryPoints) {
    entries.add(entry);
  }
  const regexPatterns = config.entryPoints.filter(
    (entry): entry is RegExp => entry instanceof RegExp,
  );
  let allFiles: string[] | null = null;

  for (const pattern of config.entryPoints) {
    if (typeof pattern === "string") {
      const files = await globFiles(pattern, rootDir);
      for (const file of files) {
        entries.add(toPosixPath(path.relative(rootDir, file)));
      }
    }
  }

  if (regexPatterns.length > 0) {
    allFiles = await walkFiles(rootDir);
    for (const file of allFiles) {
      const relative = toPosixPath(path.relative(rootDir, file));
      if (regexPatterns.some((pattern) => pattern.test(relative))) {
        entries.add(relative);
      }
    }
  }

  return Array.from(entries).sort();
}

export async function getOption(
  config: Config,
  plugins: EsbuildPlugin[],
  rootDir: string,
  additionalEntryPoints: string[] = [],
): Promise<BuildOptions> {
  const entryPoints = await collectEntryPoints(
    config,
    rootDir,
    additionalEntryPoints,
  );
  const outDir = config.outDir ?? ".out";

  return {
    entryPoints,
    target: "es2020",
    plugins: [...plugins],
    outdir: path.resolve(rootDir, outDir),
    outbase: rootDir,
    absWorkingDir: rootDir,
    format: "esm",
    bundle: true,
    splitting: true,
    treeShaking: true,
    minify: true,
    platform: "browser",
    jsx: "automatic",
    jsxImportSource: "preact",
    define: {
      isBrowser: "true",
    },
    logLevel: "silent",
  };
}

export { esbuild };

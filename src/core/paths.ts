import path from "node:path";
import type { Config } from "./config/config.interface.ts";
import { PublicPathResolver, resolveBasePath } from "./config/paths.ts";

export interface ProjectPaths {
  rootDir: string;
  pagesDir: string;
  outDir: string;
  url: PublicPathResolver;
}

export interface PageOutput {
  sourcePath: string;
  sourceRelative: string;
  pagesRelative: string;
  pageDirectory: string;
  legacyProjectRoot: string;
  outputRelative: string;
  outputFilePath: string;
  outputUrl: string;
  jsOutputRelative: string;
  jsOutputPath: string;
}

export function toPosixPath(value: string): string {
  return value.replaceAll("\\", "/");
}

export function createProjectPaths(
  config: Config,
  rootDir: string = process.cwd(),
): ProjectPaths {
  const resolvedRoot = path.resolve(rootDir);
  return {
    rootDir: resolvedRoot,
    pagesDir: path.resolve(resolvedRoot, config.pagesDir ?? "pages"),
    outDir: path.resolve(resolvedRoot, config.outDir ?? ".out"),
    url: new PublicPathResolver(resolveBasePath(config.base)),
  };
}

export function resolvePageOutput(
  paths: ProjectPaths,
  sourcePath: string,
  outputFileName?: string,
): PageOutput {
  const sourceAbs = path.isAbsolute(sourcePath)
    ? sourcePath
    : path.resolve(paths.rootDir, sourcePath);
  const pagesRelative = toPosixPath(path.relative(paths.pagesDir, sourceAbs));

  if (
    pagesRelative === "" ||
    pagesRelative.startsWith("../") ||
    path.isAbsolute(pagesRelative)
  ) {
    throw new Error(`Source file is outside pagesDir: ${sourcePath}`);
  }

  const sourceRelative = toPosixPath(path.relative(paths.rootDir, sourceAbs));
  const sourceDirectory = path.posix.dirname(pagesRelative);
  const pageDirectory = sourceDirectory === "." ? "" : sourceDirectory;
  const baseName = path.posix.basename(
    pagesRelative,
    path.posix.extname(pagesRelative),
  );
  const finalOutputName = outputFileName ?? `${baseName}.html`;
  const outputRelative = pageDirectory === ""
    ? finalOutputName
    : path.posix.join(pageDirectory, finalOutputName);
  const sourceRelativeDirectory = path.posix.dirname(sourceRelative);
  const jsOutputRelative = path.posix.join(
    sourceRelativeDirectory === "." ? "" : sourceRelativeDirectory,
    `${baseName}.js`,
  );
  const legacyProjectRoot = pageDirectory === ""
    ? ""
    : path.posix.relative(pageDirectory, ".");

  return {
    sourcePath: sourceAbs,
    sourceRelative,
    pagesRelative,
    pageDirectory,
    legacyProjectRoot,
    outputRelative,
    outputFilePath: path.join(paths.outDir, ...outputRelative.split("/")),
    outputUrl: paths.url.url(outputRelative),
    jsOutputRelative,
    jsOutputPath: path.join(paths.outDir, ...jsOutputRelative.split("/")),
  };
}

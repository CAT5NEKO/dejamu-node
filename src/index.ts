export type { Config } from "./core/config/index.ts";
export {
  defineConfig,
  encodePathSegments,
  loadConfig,
  normalizeBasePath,
  PublicPathResolver,
  resolveBasePath,
} from "./core/config/index.ts";
export { DejamuContext } from "./core/context/index.ts";
export type { IContextFeatures } from "./core/context/index.ts";
export { createProjectPaths, resolvePageOutput, toPosixPath } from "./core/paths.ts";
export type { PageOutput, ProjectPaths } from "./core/paths.ts";
export type {
  DejamuPlugin,
  DejamuPluginBase,
  PreBuildScript,
} from "./core/plugins/index.ts";
export { Head, appendHead } from "./plugins/render/index.ts";
export { asset, assetFromFile, assetRelative, publicUrl } from "./plugins/asset.ts";

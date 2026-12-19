export {
  configureModuleLoadingContext,
  defaultHooks,
  dynamicImport,
  dynamicReload,
  ModuleReloader,
  reloadHandlerName,
} from "./compat.ts";
export type { DynamicImportHooks } from "./compat.ts";
export {
  ModuleLoaderService,
  ModuleLoadError,
} from "./module-loader.ts";
export type { ModuleLoadingContext } from "./module-loader.ts";
export type {
  ModuleLoadOptions,
  ModuleMetadata,
  ModuleNamespace,
} from "./module-metadata.ts";
export { ModuleCacheStore } from "./module-cache-store.ts";
export { createDataUrl } from "./hot-reload.ts";

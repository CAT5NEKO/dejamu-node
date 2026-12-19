import {
  ModuleLoaderService,
  type ModuleLoadingContext,
} from "./module-loader.ts";
import type { ModuleNamespace } from "./module-metadata.ts";
import { unwrap } from "../../shared/types/result.ts";

export {
  ModuleReloader,
  reloadHandlerName,
} from "./hot-reload.ts";

let moduleLoader: ModuleLoaderService | null = null;
let moduleLoadingContext: ModuleLoadingContext | null = null;

export interface DynamicImportHooks {
  onResolved?(path: string, module: ModuleNamespace): Promise<void> | void;
  onReloaded?(path: string, module: ModuleNamespace): Promise<void> | void;
}

export const defaultHooks: DynamicImportHooks = {};

export function configureModuleLoadingContext(
  context: ModuleLoadingContext,
): void {
  moduleLoadingContext = context;
  moduleLoader = null;
}

function getModuleLoader(): ModuleLoaderService {
  if (!moduleLoadingContext) {
    throw new Error("Module loading context is not configured.");
  }
  if (!moduleLoader) {
    moduleLoader = new ModuleLoaderService({
      features: moduleLoadingContext.features,
      onModuleResolved: (path, module) => {
        defaultHooks.onResolved?.(path, module);
      },
      onModuleReloaded: (path, module) => {
        defaultHooks.onReloaded?.(path, module);
      },
    });
  }
  return moduleLoader;
}

export async function dynamicReload(path: string): Promise<ModuleNamespace> {
  const result = await getModuleLoader().reloadModule(path);
  return unwrap(result);
}

export async function dynamicImport(
  path: string,
  _hash?: string,
  _onHashUpdated?: (newHash: string) => void,
): Promise<ModuleNamespace> {
  const result = await getModuleLoader().loadModule(path, {
    onResolved: (module) => defaultHooks.onResolved?.(path, module),
    onReloaded: (module) => defaultHooks.onReloaded?.(path, module),
  });
  return unwrap(result);
}

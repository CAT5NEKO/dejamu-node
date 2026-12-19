import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Result } from "../../shared/types/result.ts";
import { err, ok } from "../../shared/types/result.ts";
import { AppError } from "../../shared/types/errors.ts";
import { ModuleCacheStore } from "./module-cache-store.ts";
import {
  createModuleMetadata,
  isModuleStale,
  type ModuleLoadOptions,
  type ModuleNamespace,
} from "./module-metadata.ts";
import { calculateFileHash } from "./file-hash.ts";
import { createDataUrl } from "./hot-reload.ts";
import { transformModule } from "./esbuild-transformer.ts";

export interface ModuleLoadingContext {
  features: {
    fs: {
      getHash(filePath: string): Promise<Uint8Array | ArrayBuffer>;
    };
  };
  onModuleResolved?: (filePath: string, module: ModuleNamespace) => void;
  onModuleReloaded?: (filePath: string, module: ModuleNamespace) => void;
}

export class ModuleLoadError extends AppError {
  readonly modulePath: string;

  constructor(message: string, modulePath: string) {
    super(message, "MODULE_LOAD_ERROR", { modulePath });
    this.name = "ModuleLoadError";
    this.modulePath = modulePath;
  }
}

interface LoadedModule {
  namespace: ModuleNamespace;
  dataUrl: string;
}

export class ModuleLoaderService {
  private readonly cache = new ModuleCacheStore();
  private readonly dependencyMap = new Map<string, Set<string>>();
  private readonly dependentMap = new Map<string, Set<string>>();
  private readonly loading = new Set<string>();
  private readonly context: ModuleLoadingContext;

  constructor(context: ModuleLoadingContext) {
    this.context = context;
  }

  private normalizePath(inputPath: string): string {
    return inputPath.startsWith("file:")
      ? fileURLToPath(inputPath)
      : path.resolve(inputPath);
  }

  private async getCurrentHash(
    normalizedPath: string,
  ): Promise<Result<string, ModuleLoadError>> {
    const hashResult = await calculateFileHash(normalizedPath, this.context);
    if (!hashResult.success) {
      return err(
        new ModuleLoadError(
          `Failed to calculate hash: ${hashResult.error.message}`,
          normalizedPath,
        ),
      );
    }
    return ok(hashResult.value);
  }

  private recordDependencies(
    normalizedPath: string,
    dependencies: string[],
  ): void {
    const previous = this.dependencyMap.get(normalizedPath);
    if (previous) {
      for (const dep of previous) {
        this.dependentMap.get(dep)?.delete(normalizedPath);
      }
    }
    const next = new Set(dependencies);
    this.dependencyMap.set(normalizedPath, next);
    for (const dep of next) {
      const dependents = this.dependentMap.get(dep) ?? new Set<string>();
      dependents.add(normalizedPath);
      this.dependentMap.set(dep, dependents);
    }
  }

  private invalidateWithDependents(normalizedPath: string): void {
    const queue = [normalizedPath];
    const visited = new Set<string>();
    while (queue.length > 0) {
      const current = queue.shift()!;
      if (visited.has(current)) {
        continue;
      }
      visited.add(current);
      const dependents = this.dependentMap.get(current);
      if (dependents) {
        for (const dependent of dependents) {
          queue.push(dependent);
        }
      }
    }
    for (const target of visited) {
      this.cache.deleteModule(target);
      this.cache.deleteMetadata(target);
      const deps = this.dependencyMap.get(target);
      if (deps) {
        for (const dep of deps) {
          this.dependentMap.get(dep)?.delete(target);
        }
      }
      this.dependencyMap.delete(target);
      this.dependentMap.delete(target);
    }
  }

  private getCached(
    normalizedPath: string,
    currentHash: string,
  ): LoadedModule | undefined {
    const metadata = this.cache.getMetadata(normalizedPath);
    if (!metadata || isModuleStale(metadata, currentHash)) {
      return undefined;
    }
    const namespace = this.cache.getModule(normalizedPath);
    if (!namespace) {
      return undefined;
    }
    return {
      namespace,
      dataUrl: createDataUrl(metadata.transformedCode),
    };
  }

  private async loadFresh(
    normalizedPath: string,
    currentHash: string,
    options: ModuleLoadOptions | undefined,
    isReload: boolean,
  ): Promise<Result<LoadedModule, ModuleLoadError>> {
    if (this.loading.has(normalizedPath)) {
      return err(
        new ModuleLoadError(
          "Circular module dependency detected",
          normalizedPath,
        ),
      );
    }

    this.loading.add(normalizedPath);
    try {
      const dependencyPaths: string[] = [];
      const transformResult = await transformModule(
        normalizedPath,
        async (dependencyPath) => {
          const normalizedDependency = this.normalizePath(dependencyPath);
          dependencyPaths.push(normalizedDependency);
          const dependencyOptions: ModuleLoadOptions = {
            onResolved: (module) => {
              this.context.onModuleResolved?.(
                normalizedDependency,
                module,
              );
            },
            onReloaded: (module) => {
              this.context.onModuleReloaded?.(
                normalizedDependency,
                module,
              );
            },
          };
          const loaded = await this.loadInternal(
            normalizedDependency,
            dependencyOptions,
            false,
          );
          if (!loaded.success) {
            throw loaded.error;
          }
          return {
            path: normalizedDependency,
            dataUrl: loaded.value.dataUrl,
          };
        },
      );

      if (!transformResult.success) {
        return err(
          new ModuleLoadError(
            `Failed to transform: ${transformResult.error.message}`,
            normalizedPath,
          ),
        );
      }

      const { code, dependencies } = transformResult.value;
      this.recordDependencies(
        normalizedPath,
        dependencies.length > 0 ? dependencies : dependencyPaths,
      );
      const dataUrl = createDataUrl(code);

      const loadedModule = await import(dataUrl);
      if (typeof loadedModule !== "object" || loadedModule === null) {
        return err(
          new ModuleLoadError(
            "Failed to import module: imported value is not an object",
            normalizedPath,
          ),
        );
      }

      const moduleNamespace = loadedModule as ModuleNamespace;
      this.cache.setMetadata(
        normalizedPath,
        createModuleMetadata(normalizedPath, currentHash, code),
      );
      this.cache.setModule(normalizedPath, moduleNamespace);

      await options?.onResolved?.(moduleNamespace);
      if (isReload) {
        await options?.onReloaded?.(moduleNamespace);
      }

      return ok({ namespace: moduleNamespace, dataUrl });
    } catch (error) {
      return err(
        new ModuleLoadError(
          `Failed to load module: ${
            error instanceof Error ? error.message : String(error)
          }`,
          normalizedPath,
        ),
      );
    } finally {
      this.loading.delete(normalizedPath);
    }
  }

  private async loadInternal(
    normalizedPath: string,
    options: ModuleLoadOptions | undefined,
    isReload: boolean,
  ): Promise<Result<LoadedModule, ModuleLoadError>> {
    const hashResult = await this.getCurrentHash(normalizedPath);
    if (!hashResult.success) {
      return hashResult;
    }

    const currentHash = hashResult.value;
    const cached = this.getCached(normalizedPath, currentHash);
    if (cached) {
      return ok(cached);
    }

    return await this.loadFresh(
      normalizedPath,
      currentHash,
      options,
      isReload,
    );
  }

  async loadModule(
    modulePath: string,
    options?: ModuleLoadOptions,
  ): Promise<Result<ModuleNamespace, ModuleLoadError>> {
    const normalizedPath = this.normalizePath(modulePath);
    const result = await this.loadInternal(normalizedPath, options, false);
    if (!result.success) {
      return result;
    }
    return ok(result.value.namespace);
  }

  async reloadModule(
    modulePath: string,
  ): Promise<Result<ModuleNamespace, ModuleLoadError>> {
    const normalizedPath = this.normalizePath(modulePath);
    const hashResult = await this.getCurrentHash(normalizedPath);
    if (!hashResult.success) {
      return hashResult;
    }

    const currentHash = hashResult.value;
    const cached = this.getCached(normalizedPath, currentHash);
    if (cached) {
      return ok(cached.namespace);
    }

    this.invalidateWithDependents(normalizedPath);
    const result = await this.loadInternal(
      normalizedPath,
      undefined,
      true,
    );
    if (!result.success) {
      return result;
    }
    return ok(result.value.namespace);
  }
}

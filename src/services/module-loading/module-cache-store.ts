import type { ModuleMetadata, ModuleNamespace } from "./module-metadata.ts";

export class ModuleCacheStore {
  private readonly moduleCache = new Map<string, ModuleNamespace>();
  private readonly metadataCache = new Map<string, ModuleMetadata>();

  getModule(filePath: string): ModuleNamespace | undefined {
    return this.moduleCache.get(filePath);
  }

  setModule(filePath: string, module: ModuleNamespace): void {
    this.moduleCache.set(filePath, module);
  }

  deleteModule(filePath: string): void {
    this.moduleCache.delete(filePath);
  }

  getMetadata(filePath: string): ModuleMetadata | undefined {
    return this.metadataCache.get(filePath);
  }

  setMetadata(filePath: string, metadata: ModuleMetadata): void {
    this.metadataCache.set(filePath, metadata);
  }

  deleteMetadata(filePath: string): void {
    this.metadataCache.delete(filePath);
  }

  has(filePath: string): boolean {
    return this.moduleCache.has(filePath);
  }

  clear(): void {
    this.moduleCache.clear();
    this.metadataCache.clear();
  }
}

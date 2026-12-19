export interface ModuleMetadata {
  readonly filePath: string;
  readonly contentHash: string;
  readonly transformedCode: string;
  readonly timestamp: number;
}

export type ModuleNamespace = Record<string, unknown>;

export interface ModuleLoadOptions {
  readonly onResolved?: (
    module: ModuleNamespace,
  ) => Promise<void> | void;
  readonly onReloaded?: (
    module: ModuleNamespace,
  ) => Promise<void> | void;
}

export function createModuleMetadata(
  filePath: string,
  contentHash: string,
  transformedCode: string,
): ModuleMetadata {
  return {
    filePath,
    contentHash,
    transformedCode,
    timestamp: Date.now(),
  };
}

export function isModuleStale(
  metadata: ModuleMetadata,
  currentHash: string,
): boolean {
  return metadata.contentHash !== currentHash;
}

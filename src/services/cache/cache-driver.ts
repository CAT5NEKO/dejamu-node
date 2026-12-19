export interface CacheStorageDriver {
  set(key: string, value: string): Promise<void>;
  get(key: string): Promise<string | null>;
  delete(key: string): Promise<void>;
  clear(): Promise<void>;
  close(): Promise<void>;
}

export interface CacheSystemDriver {
  open(namespace: string): Promise<CacheStorageDriver>;
}

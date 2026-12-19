import type {
  CacheStorageDriver,
  CacheSystemDriver,
} from "./cache-driver.ts";

export class InMemoryCacheStorage implements CacheStorageDriver {
  private keyValueStore: Map<string, string>;
  private closeHandler: () => void;

  constructor(
    keyValueStore = new Map<string, string>(),
    closeHandler = () => {},
  ) {
    this.keyValueStore = keyValueStore;
    this.closeHandler = closeHandler;
  }

  async set(key: string, value: string): Promise<void> {
    this.keyValueStore.set(key, value);
  }

  async get(key: string): Promise<string | null> {
    return this.keyValueStore.get(key) ?? null;
  }

  async delete(key: string): Promise<void> {
    this.keyValueStore.delete(key);
  }

  async clear(): Promise<void> {
    this.keyValueStore.clear();
  }

  async close(): Promise<void> {
    this.closeHandler();
  }
}

export class InMemoryCacheSystem implements CacheSystemDriver {
  private namespaceStore: Map<string, Map<string, string>>;

  constructor(namespaceStore = new Map<string, Map<string, string>>()) {
    this.namespaceStore = namespaceStore;
  }

  async open(namespace: string): Promise<CacheStorageDriver> {
    const existingStore = this.namespaceStore.get(namespace) ?? new Map();
    this.namespaceStore.set(namespace, existingStore);

    return new InMemoryCacheStorage(existingStore, () => {
      this.namespaceStore.delete(namespace);
    });
  }
}

export interface FileSystemDriver {
  getEntries(absolutePath: string): AsyncIterableIterator<string>;
  getHashable(absolutePath: string): Promise<ReadableStream<Uint8Array>>;
  openReadable(absolutePath: string): Promise<ReadableStream<Uint8Array>>;
  writeFile(
    absolutePath: string,
    source: Uint8Array | ReadableStream<Uint8Array>,
  ): Promise<void>;
}

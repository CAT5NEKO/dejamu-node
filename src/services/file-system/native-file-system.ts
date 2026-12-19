import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { FileSystemDriver } from "./file-system-driver.ts";

export class NativeFileSystemDriver implements FileSystemDriver {
  async *getEntries(absolutePath: string): AsyncGenerator<string> {
    const entries = await readdir(absolutePath, { withFileTypes: true });
    entries.sort((left, right) => left.name.localeCompare(right.name));
    for (const entry of entries) {
      if (entry.isFile()) {
        yield join(absolutePath, entry.name);
      } else if (entry.isDirectory()) {
        yield* this.getEntries(join(absolutePath, entry.name));
      }
    }
  }

  getHashable(absolutePath: string): Promise<ReadableStream<Uint8Array>> {
    return this.openReadable(absolutePath);
  }

  async openReadable(absolutePath: string): Promise<ReadableStream<Uint8Array>> {
    const nodeStream = createReadStream(absolutePath);
    return Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>;
  }

  async writeFile(
    absolutePath: string,
    source: Uint8Array | ReadableStream<Uint8Array>,
  ): Promise<void> {
    await mkdir(dirname(absolutePath), { recursive: true });
    if (source instanceof ReadableStream) {
      const nodeStream = Readable.fromWeb(source as never);
      await pipeline(nodeStream, createWriteStream(absolutePath));
      return;
    }
    await writeFile(absolutePath, source);
  }
}

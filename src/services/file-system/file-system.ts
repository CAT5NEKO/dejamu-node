import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { toArrayBuffer, toText } from "../../shared/streams.ts";
import type { FileSystemDriver } from "./file-system-driver.ts";

export class FileSystem {
  private currentDriver: FileSystemDriver;

  constructor(driver: FileSystemDriver) {
    this.currentDriver = driver;
  }

  get driver(): FileSystemDriver {
    return this.currentDriver;
  }

  set driver(newDriver) {
    this.currentDriver = newDriver;
  }

  getEntries(path: string): AsyncIterableIterator<string> {
    return this.currentDriver.getEntries(resolve(path));
  }

  openReadable(path: string): Promise<ReadableStream<Uint8Array>> {
    return this.currentDriver.openReadable(resolve(path));
  }

  async readFile(path: string): Promise<Uint8Array> {
    const stream = await this.openReadable(path);
    return new Uint8Array(await toArrayBuffer(stream));
  }

  async readTextFile(path: string): Promise<string> {
    return toText(await this.openReadable(path));
  }

  async getHash(path: string): Promise<Uint8Array> {
    const stream = await this.currentDriver.getHashable(resolve(path));
    const data = new Uint8Array(await toArrayBuffer(stream));
    return new Uint8Array(createHash("sha256").update(data).digest());
  }

  writeFile(
    path: string,
    source: Uint8Array | ReadableStream<Uint8Array>,
  ): Promise<void> {
    return this.currentDriver.writeFile(resolve(path), source);
  }

  writeTextFile(path: string, source: string): Promise<void> {
    return this.writeFile(path, new TextEncoder().encode(source));
  }
}

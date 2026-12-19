import path from "node:path";
import type { DejamuPlugin } from "../../core/plugins/index.ts";
import { DejamuContext } from "../../core/context/context.ts";
import type { FileSystemDriver } from "../../services/file-system/index.ts";
import type { Awaitable } from "../../shared/types/index.ts";
import {
  NotFoundError,
  PermissionDeniedError,
} from "../../shared/types/errors.ts";

export interface VirtualFile {
  path: string;
  getHashable(): Awaitable<Uint8Array>;
  getContent(): Awaitable<Uint8Array>;
}

export class VirtualFileSystemDriver implements FileSystemDriver {
  private readonly files: Map<string, VirtualFile>;
  private readonly target: Readonly<FileSystemDriver> | undefined;

  constructor(
    files: Map<string, VirtualFile>,
    target?: Readonly<FileSystemDriver>,
  ) {
    this.files = files;
    this.target = target;
  }

  async *getEntries(absolutePath: string): AsyncIterableIterator<string> {
    const iterated = new Set<string>();
    if (this.target) {
      for await (const entryPath of this.target.getEntries(absolutePath)) {
        iterated.add(entryPath);
        yield entryPath;
      }
    }
    for (const key of this.files.keys()) {
      if (
        !iterated.has(key) &&
        key.startsWith(absolutePath.replace(/\/*$/, "/"))
      ) {
        yield key;
      }
    }
  }

  getHashable(absolutePath: string): Promise<ReadableStream<Uint8Array>> {
    const virtual = this.files.get(absolutePath);
    if (!virtual) {
      if (!this.target) {
        throw new NotFoundError(absolutePath);
      }
      return this.target.openReadable(absolutePath);
    }
    return Promise.resolve(
      new ReadableStream({
        async start(controller) {
          controller.enqueue(await virtual.getHashable());
          controller.close();
        },
      }),
    );
  }

  openReadable(absolutePath: string): Promise<ReadableStream<Uint8Array>> {
    const virtual = this.files.get(absolutePath);
    if (!virtual) {
      if (!this.target) {
        throw new NotFoundError(absolutePath);
      }
      return this.target.openReadable(absolutePath);
    }
    return Promise.resolve(
      new ReadableStream({
        async start(controller) {
          controller.enqueue(await virtual.getContent());
          controller.close();
        },
      }),
    );
  }

  async writeFile(
    absolutePath: string,
    source: Uint8Array | ReadableStream<Uint8Array>,
  ): Promise<void> {
    if (!this.target || this.files.has(absolutePath)) {
      throw new PermissionDeniedError(absolutePath);
    }
    if (source instanceof ReadableStream) {
      const reader = source.getReader();
      const chunks: Uint8Array[] = [];
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        if (value) {
          chunks.push(value);
        }
      }
      const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
      const merged = new Uint8Array(total);
      let offset = 0;
      for (const chunk of chunks) {
        merged.set(chunk, offset);
        offset += chunk.length;
      }
      await this.target.writeFile(absolutePath, merged);
      return;
    }
    await this.target.writeFile(absolutePath, source);
  }
}

export function VirtualPlugin(entries: VirtualFile[]): DejamuPlugin {
  const files = new Map<string, VirtualFile>();
  for (const file of entries) {
    files.set(path.resolve(file.path), file);
  }

  let isPatched = false;

  return {
    type: "dejamu",
    plugin: {
      async onReady() {
        if (isPatched) {
          return;
        }
        isPatched = true;
        const context = DejamuContext.current;
        for (const virtualPath of files.keys()) {
          const relative = path.relative(context.paths.rootDir, virtualPath)
            .replaceAll("\\", "/");
          if (!relative.startsWith("..") && !path.isAbsolute(relative)) {
            context.addEntryPoint(relative);
          }
        }
        const currentDriver = context.features.fs.driver;
        context.features.fs.driver = new VirtualFileSystemDriver(
          files,
          currentDriver,
        );
        await context.addPlugins({
          type: "esbuild",
          plugin: {
            name: "VirtualPlugin",
            setup(build) {
              build.onResolve({ filter: /.*/, namespace: "" }, (args) => {
                if (args.kind !== "entry-point") {
                  return undefined;
                }
                const resolved = path.resolve(
                  context.paths.rootDir,
                  args.path,
                );
                if (!files.has(resolved)) {
                  return undefined;
                }
                const relative = path.relative(
                  context.paths.rootDir,
                  resolved,
                ).replaceAll("\\", "/");
                return build.resolve(`./${relative}`, {
                  kind: "entry-point",
                  namespace: "file",
                  resolveDir: context.paths.rootDir,
                });
              });
              build.onLoad(
                { filter: /.*/, namespace: "VirtualPlugin" },
                async (args) => {
                  const virtual = files.get(args.path);
                  if (!virtual) {
                    return undefined;
                  }
                  const content = await virtual.getContent();
                  return {
                    contents: new TextDecoder().decode(content),
                    loader: args.path.endsWith(".tsx")
                      ? "tsx"
                      : args.path.endsWith(".ts")
                      ? "ts"
                      : args.path.endsWith(".md")
                      ? "text"
                      : "js",
                  };
                },
              );
            },
          },
        });
      },
    },
  };
}

export default VirtualPlugin;

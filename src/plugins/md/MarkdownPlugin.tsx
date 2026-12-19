import { AsyncLocalStorage } from "node:async_hooks";
import path from "node:path";
import { Marked } from "marked";
import type { MarkedExtension } from "marked";
import type { FunctionComponent } from "preact";
import type { Plugin } from "esbuild";
import { DejamuContext } from "../../core/context/context.ts";
import type { DejamuPlugin } from "../../core/plugins/index.ts";
import { EmptyLayout } from "../../features/markdown-engine/components/EmptyLayout.tsx";
import { getCachedOrParseMarkdown } from "../../features/markdown-engine/parse.ts";
import type { PreactPluginData } from "../preact/PreactPlugin.tsx";

export type FrontMatterData = Record<string, unknown>;

export type LayoutComponent = FunctionComponent<
  { data: FrontMatterData; children: string; path: string }
>;

export interface MarkdownExtension extends MarkedExtension {
  onRender?(): void;
}

export interface MarkdownPluginConfig {
  layouts?: string;
  plugins?: MarkdownExtension[];
}

export interface MarkdownBuildContext {
  sourcePath: string;
}

const mdContextStorage = new AsyncLocalStorage<MarkdownBuildContext>();

export function useMarkdownBuildContext(): MarkdownBuildContext {
  const context = mdContextStorage.getStore();
  if (!context) {
    throw new Error("MarkdownBuildContext is not initialized.");
  }
  return context;
}

export let marked: Marked | undefined;

export function getMarked(): Marked {
  if (!marked) {
    throw new Error(
      "Marked instance not initialized. MarkdownPlugin must be loaded first.",
    );
  }
  return marked;
}

function readString(data: FrontMatterData, key: string): string | undefined {
  const value = data[key];
  return typeof value === "string" ? value : undefined;
}

function readDate(data: FrontMatterData, key: string): Date | undefined {
  const raw = readString(data, key);
  if (!raw) {
    return undefined;
  }
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

async function loadLayout(
  layoutName: string | null | undefined,
  layoutsDirectory: string,
  rootDir: string,
): Promise<{ Layout: LayoutComponent; hash: string | undefined }> {
  if (!layoutName) {
    return { Layout: EmptyLayout, hash: undefined };
  }
  const context = DejamuContext.current;
  const layoutPath = path.resolve(rootDir, layoutsDirectory, layoutName);
  const hashBytes = await context.features.fs.getHash(layoutPath);
  const hash = Buffer.from(hashBytes).toString("base64");
  const mod = await import(
    "../../services/module-loading/compat.ts"
  ).then(({ dynamicImport }) => dynamicImport(layoutPath));
  return {
    Layout: mod.default as LayoutComponent,
    hash,
  };
}

export const MarkdownPlugin = (
  { layouts = "layouts/", plugins = [] }: MarkdownPluginConfig = {},
): DejamuPlugin => {
  marked = new Marked();
  marked.use(...plugins);

  return {
    type: "esbuild",
    plugin: {
      name: "MarkdownPlugin",
      setup(build) {
        build.onResolve({ filter: /\.md$/, namespace: "file" }, async (args) => {
          const context = DejamuContext.current;
          const sourcePath = path.isAbsolute(args.path)
            ? args.path
            : path.resolve(args.resolveDir, args.path);
          const cache = await context.features.cache.open(
            "dejamu/plugins/md",
          );
          const hash = Buffer.from(
            await context.features.fs.getHash(sourcePath),
          ).toString("base64");
          const document = await getCachedOrParseMarkdown(
            cache,
            sourcePath,
            hash,
            (filePath) => context.features.fs.readTextFile(filePath),
          );
          const data = document.data;
          const markdownBody = document.markdownBody;
          const output = context.resolvePageOutput(sourcePath);

          context.features.pages.set(sourcePath, {
            title: readString(data, "title"),
            description: readString(data, "description"),
            timestamp: readDate(data, "timestamp"),
            outputPath: output.outputRelative,
            sourcePath,
          });

          const layoutName = readString(data, "layout");
          const { Layout, hash: layoutHash } = await loadLayout(
            layoutName,
            layouts,
            context.paths.rootDir,
          );

          const pluginData: PreactPluginData & {
            contextInjector: <T>(next: () => T) => T;
          } = {
            inputs: [hash, layoutHash],
            contextInjector: <T,>(next: () => T): T =>
              mdContextStorage.run({ sourcePath }, next),
            Page: () => {
              for (const plugin of plugins) {
                plugin.onRender?.();
              }
              return (
                <Layout data={data} path={sourcePath}>
                  {markdownBody}
                </Layout>
              );
            },
          };

          return build.resolve(sourcePath, {
            kind: args.kind,
            importer: args.importer,
            resolveDir: path.dirname(sourcePath),
            namespace: "PreactPlugin",
            pluginData,
          });
        });
      },
    } satisfies Plugin,
  };
};

import "./islands/hooks.tsx";
import path from "node:path";
import type { FunctionComponent } from "preact";
import { renderToStringAsync } from "preact-render-to-string";
import type { OnLoadResult, OnResolveArgs, PluginBuild } from "esbuild";
import { DejamuContext } from "../../core/context/context.ts";
import { withPageContext } from "../../core/context/render-context.ts";
import type {
  DejamuPlugin,
  PreBuildScript,
} from "../../core/plugins/index.ts";
import { dynamicImport, defaultHooks } from "../../services/module-loading/index.ts";
import { copyAssets } from "../asset.ts";
import {
  getHeadChildren,
  template,
} from "../render/index.ts";
import { getIslands } from "./islands/hooks.tsx";
import {
  collectIslands,
  replaceIsland,
} from "./islands/islands.ts";

export interface PreactPluginData {
  inputs?: unknown[];
  contextInjector?: <T>(next: () => T) => T;
  Page: FunctionComponent;
}

function isPreactPluginData(value: unknown): value is PreactPluginData {
  return value != null &&
    typeof value === "object" &&
    "Page" in value &&
    typeof (value as { Page?: unknown }).Page === "function";
}

const ISLAND_REGEX = /\.islands\.[tj]sx?$/;

function buildScript(islands: Omit<Parameters<typeof collectIslands>[0][number], "component">[],): PreBuildScript {
  const script: PreBuildScript = { head: [], body: [], footer: [] };
  if (islands.length > 0) {
    script.hasIslands = true;
    const { reviveArg } = collectIslands(islands);
    script.head.push(
      'import { revive } from "dejamu-node/runtime/islands/revive";',
    );
    script.head.push(
      'import { adaptRouter } from "dejamu-node/runtime/router";',
    );
    script.footer.push(
      `adaptRouter();const reviveArg = ${reviveArg};window.addEventListener("load", function doRevive() { revive(reviveArg, document.body); window.removeEventListener("load", doRevive); });`,
    );
  }
  return script;
}

function shouldProcess(args: OnResolveArgs): boolean {
  const pluginPage = args.namespace === "PreactPlugin" &&
    isPreactPluginData(args.pluginData);
  if (pluginPage) {
    return true;
  }
  return args.kind === "entry-point" &&
    args.namespace === "file" &&
    /\.[jt]sx$/.test(args.path) &&
    !/\.xml\.[jt]sx$/.test(args.path);
}

export const PreactPlugin = (): DejamuPlugin => {
  defaultHooksSetup();

  return {
    type: "esbuild",
    plugin: {
      name: "PreactPlugin",
      setup(build: PluginBuild) {
        build.onResolve({ filter: /.*/ }, async (args: OnResolveArgs) => {
          if (!shouldProcess(args)) {
            return undefined;
          }

          const context = DejamuContext.current;
          const sourcePath = path.isAbsolute(args.path)
            ? args.path
            : path.resolve(args.resolveDir || context.paths.rootDir, args.path);
          const output = context.resolvePageOutput(sourcePath);
          const pluginData = isPreactPluginData(args.pluginData)
            ? args.pluginData
            : undefined;

          const imported = pluginData?.Page
            ? undefined
            : await dynamicImport(sourcePath);
          const Page = (pluginData?.Page ??
            imported?.default) as FunctionComponent | undefined;
          if (typeof Page !== "function") {
            throw new Error(`Page component was not found: ${sourcePath}`);
          }

          const renderContext = {
            pageDirectory: output.pageDirectory,
            projectRoot: output.legacyProjectRoot,
            basePath: context.paths.url.legacyBasePath,
            sourcePath,
          };

          const result = await withPageContext(renderContext, async () => {
            const renderComponent = async () => renderToStringAsync(<Page />);
            const body = pluginData?.contextInjector
              ? await pluginData.contextInjector(renderComponent)
              : await renderComponent();

            const islands = Array.from(getIslands());
            const script = buildScript(islands);
            const processedBody = await context.dispatchRender(
              body,
              script,
              sourcePath,
            );
            const jsContent = [
              ...script.head,
              ...script.body,
              ...script.footer,
            ].filter((line) => line.length > 0).join(";");

            const headChildren = getHeadChildren();
            const globalData = {
              pageDirectory: output.pageDirectory,
              projectRoot: output.legacyProjectRoot,
              basePath: context.paths.url.legacyBasePath,
            };
            const jsPublicUrl = jsContent.length > 0
              ? context.paths.url.url(output.jsOutputRelative)
              : undefined;
            const html = await template(
              processedBody,
              globalData,
              jsPublicUrl,
              undefined,
              headChildren,
            );
            await copyAssets();
            await context.features.fs.writeTextFile(
              output.outputFilePath,
              html,
            );

            if (jsContent.length === 0) {
              return {
                loader: "empty",
                contents: "",
                resolveDir: context.paths.rootDir,
              } satisfies OnLoadResult;
            }
            return {
              loader: "tsx",
              contents: jsContent,
              resolveDir: context.paths.rootDir,
            } satisfies OnLoadResult;
          });

          return {
            namespace: "PreactPlugin",
            path: sourcePath,
            pluginData: result,
          };
        });

        build.onLoad(
          { filter: /.*/, namespace: "PreactPlugin" },
          (args) => {
            const data = args.pluginData as OnLoadResult | undefined;
            if (!data) {
              return undefined;
            }
            return {
              ...data,
              resolveDir: data.resolveDir ?? DejamuContext.current.paths.rootDir,
            };
          },
        );
      },
    },
  };
};

function defaultHooksSetup(): void {
  defaultHooks.onResolved = (filePath, mod) => {
    if (ISLAND_REGEX.test(filePath)) {
      replaceIsland(filePath, mod);
    }
  };
}

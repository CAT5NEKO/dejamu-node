import path from "node:path";
import type { OnLoadResult } from "esbuild";
import type { FunctionComponent, JSX } from "preact";
import { renderToStringAsync } from "preact-render-to-string";
import type { DejamuPlugin, PreBuildScript } from "../../core/plugins/index.ts";
import { DejamuContext } from "../../core/context/context.ts";
import { withPageContext } from "../../core/context/render-context.ts";
import { dynamicImport } from "../../services/module-loading/index.ts";
import type { ModuleNamespace } from "../../services/module-loading/index.ts";

export function xml(name: string) {
  return name as keyof JSX.IntrinsicElements;
}

function getDefaultComponent(
  modulePath: string,
  module: ModuleNamespace,
): FunctionComponent {
  const component = module.default;
  if (typeof component !== "function") {
    throw new TypeError(`Default export is not a component: ${modulePath}`);
  }
  return component as FunctionComponent;
}

export const XmlPlugin = (): DejamuPlugin => {
  return {
    type: "esbuild",
    plugin: {
      name: "XmlPlugin",
      setup(build) {
        build.onResolve({ filter: /.*/ }, async (args) => {
          if (args.kind !== "entry-point" || args.namespace !== "file") {
            return undefined;
          }
          if (!/\.xml\.[jt]sx$/.test(args.path)) {
            return undefined;
          }

          const context = DejamuContext.current;
          const sourcePath = path.isAbsolute(args.path)
            ? args.path
            : path.resolve(args.resolveDir || context.paths.rootDir, args.path);
          const defaultOutput = context.resolvePageOutput(sourcePath);
          const xmlRelative = defaultOutput.outputRelative.replace(
            /\.html$/,
            ".xml",
          );
          const output = {
            ...defaultOutput,
            outputRelative: xmlRelative,
            outputFilePath: path.join(
              context.paths.outDir,
              ...xmlRelative.split("/"),
            ),
          };

          const renderContext = {
            pageDirectory: output.pageDirectory,
            projectRoot: output.legacyProjectRoot,
            basePath: context.paths.url.legacyBasePath,
            sourcePath,
          };

          const result = await withPageContext(renderContext, async () => {
            const imported = await dynamicImport(sourcePath);
            const Page = getDefaultComponent(sourcePath, imported);
            const body = await renderToStringAsync(<Page />);
            const script: PreBuildScript = {
              head: ['<?xml version="1.0" encoding="utf-8"?>'],
              body: [body],
              footer: [],
            };
            await context.features.fs.writeTextFile(
              output.outputFilePath,
              [...script.head, ...script.body, ...script.footer].join("\n"),
            );
            return {
              loader: "empty",
              contents: "",
            } satisfies OnLoadResult;
          });

          return {
            namespace: "XmlPlugin",
            path: sourcePath,
            pluginData: result,
          };
        });

        build.onLoad(
          { filter: /.*/, namespace: "XmlPlugin" },
          (args) => args.pluginData as OnLoadResult | undefined,
        );
      },
    },
  };
};

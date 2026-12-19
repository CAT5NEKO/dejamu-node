import path from "node:path";
import postcss from "postcss";
import type { DejamuPlugin } from "../../core/plugins/index.ts";
import { DejamuContext } from "../../core/context/context.ts";

export const PostCssPlugin = (
  extensions: string[],
  plugins: postcss.AcceptedPlugin[] = [],
): DejamuPlugin => {
  const processor = postcss(plugins);

  return {
    type: "esbuild",
    plugin: {
      name: "PostCssPlugin",
      setup(build) {
        build.onResolve({ filter: /.*/ }, (args) => {
          if (
            args.namespace === "file" &&
            extensions.includes(path.extname(args.path))
          ) {
            const resolved = path.isAbsolute(args.path)
              ? args.path
              : path.resolve(args.resolveDir, args.path);
            return {
              namespace: "PostCssPlugin",
              path: resolved,
            };
          }
          return undefined;
        });

        build.onLoad(
          { filter: /.*/, namespace: "PostCssPlugin" },
          async (args) => {
            const rawStyle = await DejamuContext.current.features.fs
              .readTextFile(args.path);
            const result = await processor.process(rawStyle, { from: args.path });
            return {
              contents: result.css,
              loader: "copy",
            };
          },
        );
      },
    },
  };
};

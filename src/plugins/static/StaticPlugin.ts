import path from "node:path";
import type { DejamuPlugin } from "../../core/plugins/index.ts";
import { DejamuContext } from "../../core/context/context.ts";
import { toPosixPath } from "../../core/paths.ts";
import { globFiles } from "../../shared/glob.ts";

export interface StaticPluginConfig {
  inputs: {
    staticRoot: string;
    dest: string;
  }[];
}

export function StaticPlugin({ inputs }: StaticPluginConfig): DejamuPlugin {
  return {
    type: "dejamu",
    plugin: {
      async onGenerated() {
        const context = DejamuContext.current;
        const outDir = context.paths.outDir;

        for (const input of inputs) {
          const sourceRoot = path.resolve(
            context.paths.rootDir,
            input.staticRoot,
          );
          const destRoot = input.dest.replace(/^\/+/, "");
          const files = await globFiles("**/*", sourceRoot);
          for (const filePath of files) {
            const relativePath = toPosixPath(
              path.relative(sourceRoot, filePath),
            );
            const destination = path.posix.join(
              destRoot,
              relativePath,
            );
            const data = await context.features.fs.readFile(filePath);
            await context.features.fs.writeFile(
              path.join(outDir, ...destination.split("/")),
              data,
            );
          }
        }
      },
    },
  };
}

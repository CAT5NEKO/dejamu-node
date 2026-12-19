import path from "node:path";
import { pathToFileURL } from "node:url";
import * as esbuild from "esbuild";
import type { Plugin } from "esbuild";
import type { Result } from "../../shared/types/result.ts";
import { err, ok } from "../../shared/types/result.ts";
import { AppError } from "../../shared/types/errors.ts";

export class TransformationError extends AppError {
  readonly modulePath: string;

  constructor(message: string, modulePath: string) {
    super(message, "TRANSFORMATION_ERROR", { modulePath });
    this.name = "TransformationError";
    this.modulePath = modulePath;
  }
}

export interface TransformResult {
  readonly code: string;
  readonly dependencies: string[];
}

export interface TransformedDependency {
  readonly path: string;
  readonly dataUrl: string;
}

function normalizeForComparison(value: string): string {
  return path.resolve(value).replaceAll("\\", "/");
}

function isInProject(filePath: string): boolean {
  const relative = normalizeForComparison(filePath);
  const cwd = normalizeForComparison(process.cwd());
  if (!relative.startsWith(cwd)) {
    return false;
  }
  return !relative.slice(cwd.length).split("/").includes("node_modules");
}

function isLocalSpecifier(specifier: string, resolveDir: string): string | null {
  if (specifier.startsWith("node:")) {
    return null;
  }
  if (specifier.startsWith("data:")) {
    return null;
  }
  const looksRelative = specifier.startsWith("./") ||
    specifier.startsWith("../") ||
    specifier.startsWith("/") ||
    /^[A-Za-z]:[\\/]/.test(specifier);
  if (!looksRelative) {
    return null;
  }
  const resolved = path.isAbsolute(specifier)
    ? specifier
    : path.resolve(resolveDir, specifier);
  if (!isInProject(resolved)) {
    return null;
  }
  if (resolved.includes(`${path.sep}node_modules${path.sep}`)) {
    return null;
  }
  return resolved;
}

export async function transformModule(
  filePath: string,
  resolveDependency: (
    dependencyPath: string,
  ) => Promise<TransformedDependency>,
): Promise<Result<TransformResult, TransformationError>> {
  try {
    const entryPoint = filePath.startsWith("file:")
      ? new URL(filePath)
      : path.resolve(filePath);
    const entryPath = typeof entryPoint === "string"
      ? entryPoint
      : entryPoint.pathname;
    const dependencies: string[] = [];

    const dependencyPlugin: Plugin = {
      name: "dejamu-dependency-proxy",
      setup(build) {
        build.onResolve({ filter: /.*/ }, async (args) => {
          if (args.kind === "entry-point") {
            return undefined;
          }
          const localPath = isLocalSpecifier(args.path, args.resolveDir);
          if (localPath) {
            if (!isInProject(localPath)) {
              return undefined;
            }
            dependencies.push(localPath);
            const resolved = await resolveDependency(localPath);
            return {
              path: resolved.dataUrl,
              external: true,
            };
          }
          if (args.path.startsWith("node:")) {
            return undefined;
          }
          const parentUrl = pathToFileURL(
            path.join(args.resolveDir || process.cwd(), "__dejamu_importer__"),
          ).href;
          try {
            const resolvedSpecifier = import.meta.resolve(args.path, parentUrl);
            return {
              path: resolvedSpecifier,
              external: true,
            };
          } catch {
            return undefined;
          }
        });
      },
    };

    const result = await esbuild.build({
      entryPoints: [entryPath],
      bundle: true,
      write: false,
      platform: "node",
      format: "esm",
      target: "es2024",
      jsx: "automatic",
      jsxImportSource: "preact",
      treeShaking: true,
      minify: false,
      sourcemap: "inline",
      logLevel: "silent",
      absWorkingDir: process.cwd(),
      banner: {
        js: `import { createRequire as __dejamuCreateRequire } from "node:module";const require = __dejamuCreateRequire(${
          JSON.stringify(entryPath)
        });`,
      },
      plugins: [dependencyPlugin],
    });

    if (result.outputFiles.length === 0) {
      return err(new TransformationError("No output files generated", filePath));
    }

    const code = result.outputFiles[0]?.text ?? "";
    return ok({ code, dependencies });
  } catch (error) {
    return err(
      new TransformationError(
        `Failed to transform module: ${
          error instanceof Error ? error.message : String(error)
        }`,
        filePath,
      ),
    );
  }
}

export function toModuleUrl(filePath: string): string {
  return pathToFileURL(filePath).toString();
}

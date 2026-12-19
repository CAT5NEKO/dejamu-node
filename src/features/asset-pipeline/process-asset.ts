import path from "node:path";
import type { Result } from "../../shared/types/result.ts";
import { err, ok } from "../../shared/types/result.ts";
import { AssetProcessingError } from "../../shared/types/errors.ts";
import type { PublicPathResolver } from "../../core/config/paths.ts";
import { toPosixPath } from "../../core/paths.ts";

export interface AssetProcessingRuntime {
  copyFile(
    sourcePath: string,
    destinationRelativePath: string,
    outputDirectory: string,
  ): Promise<void>;
  runTask(task: () => Promise<void>): Promise<void>;
}

export interface AssetProcessingContext {
  rootDir: string;
  outputDirectory: string;
  url: PublicPathResolver;
  assetCache: Map<string, string>;
  copyTasks: Map<string, () => Promise<void>>;
  runtime: AssetProcessingRuntime;
}

export interface CreateAssetProcessingContextOptions {
  rootDir: string;
  outputDirectory: string;
  url: PublicPathResolver;
  runtime: AssetProcessingRuntime;
}

export function createAssetProcessingContext(
  options: CreateAssetProcessingContextOptions,
): AssetProcessingContext {
  return {
    rootDir: options.rootDir,
    outputDirectory: options.outputDirectory,
    url: options.url,
    assetCache: new Map(),
    copyTasks: new Map(),
    runtime: options.runtime,
  };
}

function formatError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isInsideRoot(rootDir: string, targetPath: string): boolean {
  const relative = path.relative(rootDir, targetPath);
  return relative === "" ||
    (!relative.startsWith("..") && !path.isAbsolute(relative));
}

function splitUrlSuffix(value: string): { pathname: string; suffix: string } {
  const match = value.match(/^([^?#]*)([?#].*)?$/);
  return {
    pathname: match?.[1] ?? value,
    suffix: match?.[2] ?? "",
  };
}

function safeDecodePath(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function registerAsset(
  context: AssetProcessingContext,
  sourcePath: string,
  destinationRelativePath: string,
  publicSuffix: string = "",
): Result<string, AssetProcessingError> {
  try {
    const normalizedDestination = toPosixPath(destinationRelativePath)
      .replace(/^\/+/, "");
    const cacheKey = `${sourcePath}:${normalizedDestination}:${publicSuffix}`;
    const cached = context.assetCache.get(cacheKey);
    if (cached) {
      return ok(cached);
    }

    const publicUrl = context.url.url(normalizedDestination) + publicSuffix;
    context.assetCache.set(cacheKey, publicUrl);

    if (!context.copyTasks.has(normalizedDestination)) {
      context.copyTasks.set(normalizedDestination, async () => {
        await context.runtime.copyFile(
          sourcePath,
          normalizedDestination,
          context.outputDirectory,
        );
      });
    }

    return ok(publicUrl);
  } catch (error) {
    return err(
      new AssetProcessingError(
        `Failed to process asset: ${formatError(error)}`,
        sourcePath,
        "processing",
      ),
    );
  }
}

export function processInternalAsset(
  source: string,
  context: AssetProcessingContext,
): Result<string, AssetProcessingError> {
  try {
    const { pathname, suffix } = splitUrlSuffix(source);
    const decoded = safeDecodePath(pathname);
    const relativePath = toPosixPath(decoded).replace(/^\/+/, "");
    const sourcePath = path.resolve(context.rootDir, relativePath);
    if (!isInsideRoot(context.rootDir, sourcePath)) {
      return err(
        new AssetProcessingError(
          `Asset path escapes project root: ${source}`,
          source,
          "internal_processing",
        ),
      );
    }
    return registerAsset(context, sourcePath, relativePath, suffix);
  } catch (error) {
    return err(
      new AssetProcessingError(
        `Failed to process internal asset: ${formatError(error)}`,
        source,
        "internal_processing",
      ),
    );
  }
}

export function processProjectAsset(
  relativePath: string,
  context: AssetProcessingContext,
): Result<string, AssetProcessingError> {
  return processInternalAsset(`/${relativePath}`, context);
}

export function processRelativeAsset(
  markdownSourcePath: string,
  href: string,
  context: AssetProcessingContext,
): Result<string, AssetProcessingError> {
  try {
    const { pathname, suffix } = splitUrlSuffix(href);
    const decoded = safeDecodePath(pathname);
    const sourcePath = path.resolve(path.dirname(markdownSourcePath), decoded);
    if (!isInsideRoot(context.rootDir, sourcePath)) {
      return err(
        new AssetProcessingError(
          `Relative asset escapes project root: ${href}`,
          href,
          "relative_processing",
        ),
      );
    }
    const relativePath = toPosixPath(
      path.relative(context.rootDir, sourcePath),
    );
    return registerAsset(context, sourcePath, relativePath, suffix);
  } catch (error) {
    return err(
      new AssetProcessingError(
        `Failed to process relative asset: ${formatError(error)}`,
        href,
        "relative_processing",
      ),
    );
  }
}

export function processFileAsset(
  absoluteSourcePath: string,
  destinationRelativePath: string,
  context: AssetProcessingContext,
): Result<string, AssetProcessingError> {
  return registerAsset(
    context,
    path.resolve(absoluteSourcePath),
    destinationRelativePath,
  );
}

export function processAsset(
  source: string,
  context: AssetProcessingContext,
): Result<string, AssetProcessingError> {
  if (source.startsWith("/")) {
    return processInternalAsset(source, context);
  }
  if (/^(?:https?:)?\/\//i.test(source) || /^data:/i.test(source)) {
    return ok(source);
  }
  return processProjectAsset(source, context);
}

export async function executeAllCopyTasks(
  context: AssetProcessingContext,
): Promise<void> {
  const tasks = Array.from(context.copyTasks.values());
  context.copyTasks.clear();
  await Promise.all(tasks.map((task) => context.runtime.runTask(task)));
}

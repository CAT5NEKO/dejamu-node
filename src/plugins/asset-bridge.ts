import path from "node:path";
import { DejamuContext } from "../core/context/index.ts";
import {
  copyAssetFile,
} from "../features/asset-pipeline/copy.ts";
import {
  createAssetProcessingContext,
  executeAllCopyTasks,
  processAsset as processAssetCore,
  processFileAsset,
  processRelativeAsset,
} from "../features/asset-pipeline/process-asset.ts";
import type { AssetProcessingContext } from "../features/asset-pipeline/process-asset.ts";
import { unwrap } from "../shared/types/result.ts";

function getAssetContext(): AssetProcessingContext {
  return DejamuContext.current.features.assets;
}

export function initializeAssets(outputDirectory?: string): void {
  const context = DejamuContext.current;
  context.features.assets = createAssetProcessingContext({
    rootDir: context.paths.rootDir,
    outputDirectory: outputDirectory
      ? path.resolve(context.paths.rootDir, outputDirectory)
      : context.paths.outDir,
    url: context.paths.url,
    runtime: {
      copyFile: async (source, destination, outDir) => {
        await copyAssetFile(source, destination, outDir);
      },
      runTask: async (task) => {
        await context.tasks.run(async () => {
          await task();
        });
      },
    },
  });
}

export function asset(source: string): string {
  return unwrap(processAssetCore(source, getAssetContext()));
}

export function assetFromFile(
  absoluteSourcePath: string,
  destinationRelativePath: string,
): string {
  return unwrap(
    processFileAsset(
      absoluteSourcePath,
      destinationRelativePath,
      getAssetContext(),
    ),
  );
}

export function assetRelative(href: string, sourcePath: string): string {
  return unwrap(
    processRelativeAsset(sourcePath, href, getAssetContext()),
  );
}

export function handleRelativePath(
  href: string,
  sourcePath: string,
): string {
  const withoutLeading = href.startsWith("/") ? href.slice(1) : href;
  return assetRelative(withoutLeading, sourcePath);
}

export async function waitForAllCopyTasks(): Promise<void> {
  await executeAllCopyTasks(getAssetContext());
}

export async function copyAssets(): Promise<void> {
  await waitForAllCopyTasks();
}

export function publicUrl(relativePath: string): string {
  return DejamuContext.current.paths.url.url(
    relativePath.replaceAll("\\", "/").replace(/^\/+/, ""),
  );
}

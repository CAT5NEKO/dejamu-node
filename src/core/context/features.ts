import type { FileSystem } from "../../services/file-system/file-system.ts";
import type { CacheSystemDriver } from "../../services/cache/cache-driver.ts";
import type { PageInfoSystem } from "../../services/page/index.ts";
import type { AssetProcessingContext } from "../../features/asset-pipeline/process-asset.ts";

export interface IContextFeatures {
  fs: FileSystem;
  cache: CacheSystemDriver;
  pages: PageInfoSystem;
  assets: AssetProcessingContext;
}

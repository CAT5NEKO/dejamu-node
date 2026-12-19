import * as esbuild from "esbuild";
import type { BuildOptions, BuildResult, Plugin as EsbuildPlugin } from "esbuild";
import path from "node:path";
import type { Config } from "../config/config.interface.ts";
import type { DejamuPlugin, DejamuPluginBase, PreBuildScript } from "../plugins/index.ts";
import { getOption } from "../option.ts";
import { AsyncTaskQueue } from "../../shared/lib/async/queue.ts";
import { normalizePreBuildScript } from "../plugins/prebuild-script.ts";
import { FileSystem } from "../../services/file-system/file-system.ts";
import { NativeFileSystemDriver } from "../../services/file-system/native-file-system.ts";
import { InMemoryCacheSystem } from "../../services/cache/in-memory-cache.ts";
import type { CacheSystemDriver } from "../../services/cache/cache-driver.ts";
import { PageInfoSystem } from "../../services/page/index.ts";
import type { IContextFeatures } from "./features.ts";
import { configureModuleLoadingContext } from "../../services/module-loading/compat.ts";
import {
  createAssetProcessingContext,
  type AssetProcessingContext,
} from "../../features/asset-pipeline/process-asset.ts";
import { copyAssetFile } from "../../features/asset-pipeline/copy.ts";
import {
  createProjectPaths,
  resolvePageOutput,
  type PageOutput,
  type ProjectPaths,
} from "../paths.ts";

function createFeatures(): Omit<IContextFeatures, "assets"> {
  return {
    fs: new FileSystem(new NativeFileSystemDriver()),
    cache: new InMemoryCacheSystem(),
    pages: new PageInfoSystem(),
  };
}

export class DejamuContext {
  static current: DejamuContext;

  private config: Config;
  readonly paths: ProjectPaths;
  readonly features: IContextFeatures;
  readonly tasks = new AsyncTaskQueue();
  readonly additionalEntryPoints = new Set<string>();

  private esbuildPlugins: EsbuildPlugin[];
  private dejamuPlugins: DejamuPluginBase[];
  private esbuildOption?: BuildOptions;
  private contextPromise?: Promise<esbuild.BuildContext>;

  private constructor(
    config: Config,
    paths: ProjectPaths,
    features: IContextFeatures,
    esbuildPlugins: EsbuildPlugin[],
    dejamuPlugins: DejamuPluginBase[],
  ) {
    this.config = config;
    this.paths = paths;
    this.features = features;
    this.esbuildPlugins = esbuildPlugins;
    this.dejamuPlugins = dejamuPlugins;
  }

  static async init(config: Config, rootDir: string = process.cwd()): Promise<DejamuContext> {
    const paths = createProjectPaths(config, rootDir);
    const baseFeatures = createFeatures();
    const esbuildPlugins: EsbuildPlugin[] = [];
    const dejamuPlugins: DejamuPluginBase[] = [];

    let ctx: DejamuContext;

    const runtime = {
      copyFile: async (
        sourcePath: string,
        destinationRelativePath: string,
        outputDirectory: string,
      ) => {
        await copyAssetFile(sourcePath, destinationRelativePath, outputDirectory);
      },
      runTask: async (task: () => Promise<void>) => {
        await ctx.tasks.run(async () => {
          await task();
        });
      },
    };

    const assets = createAssetProcessingContext({
      rootDir: paths.rootDir,
      outputDirectory: paths.outDir,
      url: paths.url,
      runtime,
    });

    const features: IContextFeatures = {
      ...baseFeatures,
      assets,
    };

    ctx = new DejamuContext(
      config,
      paths,
      features,
      esbuildPlugins,
      dejamuPlugins,
    );

    DejamuContext.current = ctx;
    globalThis.basePath = paths.url.legacyBasePath;
    globalThis.isBrowser = false;
    configureModuleLoadingContext(ctx);

    for (const plugin of config.plugins) {
      await ctx.addPlugin(plugin);
    }

    return ctx;
  }

  private async addPlugin(plugin: DejamuPlugin): Promise<void> {
    if (plugin.type === "esbuild") {
      this.esbuildPlugins.push(plugin.plugin);
      this.esbuildOption = undefined;
      return;
    }
    await plugin.plugin.onReady?.();
    this.dejamuPlugins.push(plugin.plugin);
  }

  async addPlugins(...plugins: DejamuPlugin[]): Promise<void> {
    for (const plugin of plugins) {
      await this.addPlugin(plugin);
    }
  }

  addEntryPoint(relativePath: string): void {
    this.additionalEntryPoints.add(relativePath);
    this.esbuildOption = undefined;
  }

  resolvePageOutput(sourcePath: string, outputFileName?: string): PageOutput {
    return resolvePageOutput(this.paths, sourcePath, outputFileName);
  }

  get assets(): AssetProcessingContext {
    return this.features.assets;
  }

  async getEsbuildOption(): Promise<BuildOptions> {
    if (!this.esbuildOption) {
      this.esbuildOption = await getOption(
        this.config,
        this.esbuildPlugins,
        this.paths.rootDir,
        Array.from(this.additionalEntryPoints),
      );
    }
    return this.esbuildOption;
  }

  async getContext(): Promise<esbuild.BuildContext> {
    if (!this.contextPromise) {
      const options = await this.getEsbuildOption();
      this.contextPromise = esbuild.context(options);
    }
    return this.contextPromise;
  }

  async dispatch(name: "Ready" | "Generated"): Promise<void> {
    for (const plugin of this.dejamuPlugins) {
      if (name === "Ready") {
        await plugin.onReady?.();
      } else {
        await plugin.onGenerated?.();
      }
    }
  }

  async dispatchRender(
    pageBody: string,
    script: PreBuildScript,
    pagePath: string,
  ): Promise<string> {
    const normalizedScript = normalizePreBuildScript(script);
    for (const plugin of this.dejamuPlugins) {
      pageBody = (await plugin.onRender?.(
        pageBody,
        normalizedScript,
        pagePath,
      )) ?? pageBody;
    }
    return pageBody;
  }

  async reload(newConfig?: Config): Promise<void> {
    if (newConfig) {
      this.config = newConfig;
    }
    this.esbuildPlugins = [];
    this.dejamuPlugins = [];
    if (this.contextPromise) {
      await (await this.contextPromise).dispose();
      this.contextPromise = undefined;
    }
    this.esbuildOption = undefined;
    for (const plugin of this.config.plugins) {
      await this.addPlugin(plugin);
    }
  }

  async build(): Promise<BuildResult> {
    const options = await this.getEsbuildOption();
    const result = await esbuild.build(options);
    await this.dispatch("Generated");
    for (const error of result.errors) {
      console.error(error);
    }
    for (const warning of result.warnings) {
      console.warn(warning);
    }
    return result;
  }

  async rebuild(): Promise<BuildResult> {
    const context = await this.getContext();
    const result = await context.rebuild();
    await this.dispatch("Generated");
    for (const error of result.errors) {
      console.error(error);
    }
    for (const warning of result.warnings) {
      console.warn(warning);
    }
    return result;
  }

  async dispose(): Promise<void> {
    if (this.contextPromise) {
      const context = await this.contextPromise;
      await context.dispose();
      this.contextPromise = undefined;
    }
  }
}

import type { Awaitable } from "../../shared/types/index.ts";

export interface PreBuildScript {
  hasIslands?: boolean;
  head: string[];
  body: string[];
  footer: string[];
}

export interface DejamuPluginBase {
  onReady?(): Awaitable<void>;
  onRender?(
    pageBody: string,
    script: PreBuildScript,
    path: string,
  ): Awaitable<string | null | void>;
  onGenerated?(): Awaitable<void>;
}


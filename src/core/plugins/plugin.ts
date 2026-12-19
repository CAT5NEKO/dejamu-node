import type { Plugin as EsbuildPlugin } from "esbuild";
import type { DejamuPluginBase } from "./base.ts";

export type DejamuPlugin =
  | {
      type: "esbuild";
      plugin: EsbuildPlugin;
    }
  | {
      type: "dejamu";
      plugin: DejamuPluginBase;
    };


import type { PreBuildScript } from "./base.ts";

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === "string");
}

export function normalizePreBuildScript(script: PreBuildScript): PreBuildScript {
  return {
    hasIslands: script.hasIslands === true ? true : undefined,
    head: toStringArray(script.head),
    body: toStringArray(script.body),
    footer: toStringArray(script.footer),
  };
}

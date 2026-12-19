import path from "node:path";

export function initializeConstantsForBuildTime(pageDirectory: string) {
  globalThis.isBrowser = false;
  globalThis.pageDirectory = pageDirectory;
  globalThis.projectRoot = path.posix.normalize(
    path.posix.relative(pageDirectory || ".", "."),
  );
}

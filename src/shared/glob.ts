import { globSync } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";

function expandBraces(pattern: string): string[] {
  const start = pattern.indexOf("{");
  if (start === -1) {
    return [pattern];
  }
  const end = pattern.indexOf("}", start);
  if (end === -1) {
    return [pattern];
  }
  const prefix = pattern.slice(0, start);
  const suffix = pattern.slice(end + 1);
  const options = pattern.slice(start + 1, end).split(",");
  return options.flatMap((option) => expandBraces(`${prefix}${option}${suffix}`));
}

export async function globFiles(
  pattern: string,
  rootDir: string = process.cwd(),
): Promise<string[]> {
  const cwd = path.resolve(rootDir);
  const matches = new Set<string>();
  for (const expanded of expandBraces(pattern.replaceAll("\\", "/"))) {
    for (const match of globSync(expanded, { cwd })) {
      matches.add(match);
    }
  }
  const files: string[] = [];
  for (const match of matches) {
    const posixMatch = match.replaceAll("\\", "/");
    if (
      posixMatch.startsWith("node_modules/") ||
      posixMatch.includes("/node_modules/") ||
      posixMatch.startsWith("dist/") ||
      posixMatch.startsWith(".git/") ||
      posixMatch.startsWith(".out/")
    ) {
      continue;
    }
    const fullPath = path.join(cwd, match);
    try {
      const info = await stat(fullPath);
      if (info.isFile()) {
        files.push(fullPath);
      }
    } catch {
      continue;
    }
  }
  return files.sort();
}

export async function walkFiles(
  rootDir: string,
  ignoredDirectories: string[] = [
    "node_modules",
    ".git",
    ".out",
    "dist",
  ],
): Promise<string[]> {
  const results: string[] = [];
  async function walk(current: string): Promise<void> {
    const { readdir } = await import("node:fs/promises");
    const entries = await readdir(current, { withFileTypes: true });
    entries.sort((left, right) => left.name.localeCompare(right.name));
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (ignoredDirectories.includes(entry.name)) {
          continue;
        }
        await walk(path.join(current, entry.name));
      } else if (entry.isFile()) {
        results.push(path.join(current, entry.name));
      }
    }
  }
  await walk(path.resolve(rootDir));
  return results;
}

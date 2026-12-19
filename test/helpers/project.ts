import { execFile } from "node:child_process";
import { mkdir, readdir, rm, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);

export const cliPath = path.join(repoRoot, "dist", "cli", "main.js");

export const tinyPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z0ZkAAAAASUVORK5CYII=",
  "base64",
);

export type FixtureFiles = Record<string, string | Uint8Array>;

function directoryLinkType(): "junction" | "dir" {
  return process.platform === "win32" ? "junction" : "dir";
}

export async function createFixtureProject(
  name: string,
  files: FixtureFiles,
): Promise<string> {
  const root = path.join(
    repoRoot,
    ".tmp",
    "tests",
    `${name}-${process.pid}-${Date.now()}`,
  );
  await rm(root, { recursive: true, force: true });
  await mkdir(root, { recursive: true });

  const nodeModulesRoot = path.join(repoRoot, "node_modules");
  const nodeModules = path.join(root, "node_modules");
  await mkdir(nodeModules, { recursive: true });

  for (const entry of await readdir(nodeModulesRoot, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === "dejamu-node") {
      continue;
    }
    await symlink(
      path.join(nodeModulesRoot, entry.name),
      path.join(nodeModules, entry.name),
      directoryLinkType(),
    );
  }
  await symlink(
    repoRoot,
    path.join(nodeModules, "dejamu-node"),
    directoryLinkType(),
  );

  for (const [relativePath, content] of Object.entries(files)) {
    const target = path.join(root, ...relativePath.split("/"));
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, content);
  }

  return root;
}

export interface CliResult {
  stdout: string;
  stderr: string;
}

export async function runCli(
  args: string[],
  cwd: string,
  env: Record<string, string | undefined> = {},
): Promise<CliResult> {
  const { stdout, stderr } = await execFileAsync(
    process.execPath,
    [cliPath, ...args],
    {
      cwd,
      env: { ...process.env, ...env },
      maxBuffer: 10 * 1024 * 1024,
    },
  );
  return { stdout, stderr };
}

export async function removeFixtureProject(root: string): Promise<void> {
  await rm(root, { recursive: true, force: true });
}

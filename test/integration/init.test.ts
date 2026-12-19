import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { access, mkdir, mkdtemp, readFile, rm, symlink } from "node:fs/promises";
import os from "node:os";
import {
  cliPath,
  repoRoot,
  runCli,
} from "../helpers/project.ts";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

test("init creates a buildable project", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "dejamu-init-"));
  try {
    await runCli(["init"], root);
    await access(path.join(root, "dejamu.config.ts"));
    await access(path.join(root, "pages", "index.tsx"));
    await access(path.join(root, "pages", "about.md"));
    await access(path.join(root, "layouts", "site.tsx"));
    await access(path.join(root, "static", "robots.txt"));
    const packageJson = JSON.parse(
      await readFile(path.join(root, "package.json"), "utf-8"),
    ) as { name: string; scripts: Record<string, string> };
    assert.equal(packageJson.scripts.build, "dejamu build");

    const nodeModules = path.join(root, "node_modules");
    await mkdir(nodeModules, { recursive: true });
    const linkType = process.platform === "win32" ? "junction" : "dir";
    await symlink(
      path.join(repoRoot, "node_modules", "preact"),
      path.join(nodeModules, "preact"),
      linkType,
    );
    await symlink(
      repoRoot,
      path.join(nodeModules, "dejamu-node"),
      linkType,
    );
    await execFileAsync(process.execPath, [cliPath, "build"], { cwd: root });
    const indexHtml = await readFile(path.join(root, ".out", "index.html"), "utf-8");
    assert.ok(indexHtml.includes("Hello, Dejamu"));
    assert.ok(indexHtml.includes("./about.html"));
    await access(path.join(root, ".out", "about.html"));
    await access(path.join(root, ".out", "robots.txt"));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

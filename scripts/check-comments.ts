import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import ts from "typescript";

const roots = ["src", "test", "scripts", "templates", "bin"];
const extensions = new Set([".ts", ".tsx", ".js", ".mjs", ".cjs"]);
const ignoredDirectories = new Set([
  "node_modules",
  "dist",
  ".git",
  ".out",
  ".tmp",
]);

async function walk(directory: string): Promise<string[]> {
  const files: string[] = [];
  const entries = await readdir(directory, { withFileTypes: true })
    .catch(() => []);
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (ignoredDirectories.has(entry.name)) {
        continue;
      }
      files.push(...await walk(path.join(directory, entry.name)));
    } else if (entry.isFile() && extensions.has(path.extname(entry.name))) {
      files.push(path.join(directory, entry.name));
    }
  }
  return files;
}

function scriptKindFor(filePath: string): ts.ScriptKind {
  const extension = path.extname(filePath);
  if (extension === ".tsx") {
    return ts.ScriptKind.TSX;
  }
  if (extension === ".ts") {
    return ts.ScriptKind.TS;
  }
  if (extension === ".js") {
    return ts.ScriptKind.JS;
  }
  return ts.ScriptKind.JSX;
}

async function main(): Promise<void> {
  const rootDir = process.cwd();
  const violations: string[] = [];

  for (const root of roots) {
    for (const filePath of await walk(path.join(rootDir, root))) {
      const content = await readFile(filePath, "utf-8");
      const sourceFile = ts.createSourceFile(
        filePath,
        content,
        ts.ScriptTarget.Latest,
        true,
        scriptKindFor(filePath),
      );
      const positions = new Set<number>();

      const collectRanges = (ranges: ts.CommentRange[] | undefined) => {
        if (!ranges) {
          return;
        }
        for (const range of ranges) {
          positions.add(range.pos);
        }
      };

      const visit = (node: ts.Node): void => {
        collectRanges(ts.getLeadingCommentRanges(content, node.pos));
        collectRanges(ts.getTrailingCommentRanges(content, node.end));
        ts.forEachChild(node, visit);
      };

      collectRanges(ts.getLeadingCommentRanges(content, 0));
      collectRanges(ts.getTrailingCommentRanges(content, content.length));
      visit(sourceFile);

      for (const position of positions) {
        const { line } = ts.getLineAndCharacterOfPosition(
          sourceFile,
          position,
        );
        violations.push(`${path.relative(rootDir, filePath)}:${line + 1}`);
      }
    }
  }

  if (violations.length > 0) {
    console.error("Comments are not allowed:");
    for (const violation of violations) {
      console.error(`- ${violation}`);
    }
    process.exitCode = 1;
    return;
  }
  console.log("Comment check passed.");
}

await main();

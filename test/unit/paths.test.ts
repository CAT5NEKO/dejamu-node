import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import {
  encodePathSegments,
  normalizeBasePath,
  PublicPathResolver,
} from "../../dist/core/config/paths.js";
import {
  createProjectPaths,
  resolvePageOutput,
} from "../../dist/core/paths.js";

test("normalizeBasePath normalizes root and subpaths", () => {
  assert.equal(normalizeBasePath(undefined), "/");
  assert.equal(normalizeBasePath(""), "/");
  assert.equal(normalizeBasePath("/"), "/");
  assert.equal(normalizeBasePath("repo"), "/repo/");
  assert.equal(normalizeBasePath("/repo"), "/repo/");
  assert.equal(normalizeBasePath("/repo/"), "/repo/");
});

test("PublicPathResolver resolves base-aware URLs and encodes segments", () => {
  const rootResolver = new PublicPathResolver("/");
  const subpathResolver = new PublicPathResolver("/repo");
  assert.equal(rootResolver.url("/images/a.png"), "/images/a.png");
  assert.equal(
    subpathResolver.url("pages/posts/images/画像 test.png"),
    "/repo/pages/posts/images/%E7%94%BB%E5%83%8F%20test.png",
  );
  assert.equal(subpathResolver.legacyBasePath, "/repo");
  assert.equal(rootResolver.legacyBasePath, "");
  assert.equal(encodePathSegments("a b/c#d.png"), "a%20b/c%23d.png");
});

test("resolvePageOutput maps nested sources into html and js outputs", () => {
  const rootDir = path.resolve("/project");
  const paths = createProjectPaths(
    { entryPoints: [], plugins: [], base: "/repo" },
    rootDir,
  );
  const output = resolvePageOutput(
    paths,
    path.join(rootDir, "pages", "posts", "hello.md"),
  );
  assert.equal(output.pageDirectory, "posts");
  assert.equal(output.outputRelative, "posts/hello.html");
  assert.equal(output.outputUrl, "/repo/posts/hello.html");
  assert.equal(output.jsOutputRelative, "pages/posts/hello.js");
  assert.equal(output.legacyProjectRoot, "..");
});

test("resolvePageOutput rejects sources outside pagesDir", () => {
  const rootDir = path.resolve("/project");
  const paths = createProjectPaths(
    { entryPoints: [], plugins: [] },
    rootDir,
  );
  assert.throws(() =>
    resolvePageOutput(paths, path.join(rootDir, "outside", "page.tsx"))
  );
});

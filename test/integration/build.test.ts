import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { access, readFile, readdir } from "node:fs/promises";
import {
  createFixtureProject,
  removeFixtureProject,
  runCli,
} from "../helpers/project.ts";
import { createSiteFixtureFiles } from "../helpers/site-fixture.ts";

async function listOutputFiles(root: string): Promise<string[]> {
  const entries = await readdir(path.join(root, ".out"), {
    recursive: true,
    withFileTypes: true,
  });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) =>
      path.relative(
        path.join(root, ".out"),
        path.join(entry.parentPath, entry.name),
      ).replaceAll("\\", "/")
    )
    .sort();
}

for (const base of ["/", "/repo/"]) {
  test(`builds site with base ${base}`, async () => {
    const root = await createFixtureProject(
      "build",
      createSiteFixtureFiles(),
    );
    try {
      await runCli(["build"], root, { DEJAMU_BASE: base });
      const out = path.join(root, ".out");
      const files = await listOutputFiles(root);
      for (const file of [
        "index.html",
        "posts/hello.html",
        "virtual.html",
        "feed.xml",
        "robots.txt",
        "styles/index.css",
        "images/root.png",
        "pages/images/parent.png",
        "pages/posts/images/same.png",
        "pages/posts/images/画像 test.png",
        "assets/highlight.js/github-dark-dimmed.css",
        "pages/index.js",
      ]) {
        assert.ok(files.includes(file), `missing output: ${file}`);
      }

      const indexHtml = await readFile(path.join(out, "index.html"), "utf-8");
      const postHtml = await readFile(
        path.join(out, "posts/hello.html"),
        "utf-8",
      );
      const virtualHtml = await readFile(
        path.join(out, "virtual.html"),
        "utf-8",
      );
      const xml = await readFile(path.join(out, "feed.xml"), "utf-8");

      const prefix = base === "/" ? "" : "/repo";
      assert.ok(indexHtml.includes(`<script src="${prefix}/pages/index.js"`));
      assert.ok(indexHtml.includes(`src="${prefix}/images/root.png"`));
      assert.ok(indexHtml.includes("djm-ph"));
      assert.ok(!indexHtml.includes("/repo/repo/"));
      assert.ok(!/src="[^"]*\\/.test(indexHtml));
      assert.ok(indexHtml.includes('class="bg-blue-500 text-white"'));
      assert.ok(indexHtml.includes("__DJM_TWIND__"));

      assert.ok(postHtml.includes(`src="${prefix}/pages/posts/images/same.png"`));
      assert.ok(postHtml.includes(`src="${prefix}/pages/images/parent.png"`));
      assert.ok(postHtml.includes(`src="${prefix}/images/root.png"`));
      assert.ok(
        postHtml.includes(
          `src="${prefix}/pages/posts/images/%E7%94%BB%E5%83%8F%20test.png"`,
        ),
      );
      assert.ok(!postHtml.includes("/repo/repo/"));
      assert.ok(!/src="[^"]*\.\./.test(postHtml));
      assert.ok(!/src="[^"]*\\/.test(postHtml));
      assert.ok(
        postHtml.includes(
          `href="${prefix}/assets/highlight.js/github-dark-dimmed.css"`,
        ),
      );
      assert.ok(postHtml.includes('<pre class="hljs">'));
      assert.ok(postHtml.includes('language-ts'));
      assert.ok(virtualHtml.includes("Virtual content."));
      assert.ok(virtualHtml.includes("<h1>Virtual Page</h1>"));
      assert.ok(xml.includes('<feed xmlns="http://www.w3.org/2005/Atom">'));
      assert.ok(xml.includes("<title>Example</title>"));

      const islandFile = files.find((file) =>
        file.startsWith("Counter.islands-") && file.endsWith(".js")
      );
      assert.ok(islandFile, "island chunk was not generated");
      const entryJs = await readFile(
        path.join(out, "pages/index.js"),
        "utf-8",
      );
      assert.ok(entryJs.includes("chunk-"));
      assert.ok(entryJs.includes("Counter.islands"));
      await access(path.join(out, "assets/highlight.js/github-dark-dimmed.css"));
    } finally {
      await removeFixtureProject(root);
    }
  });
}

import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { access, readFile } from "node:fs/promises";
import {
  createFixtureProject,
  removeFixtureProject,
  runCli,
  tinyPng,
} from "../helpers/project.ts";

const fixtureConfig = `import { defineConfig } from "dejamu-node";
import PreactPlugin from "dejamu-node/plugins/preact";
import MarkdownPlugin from "dejamu-node/plugins/markdown";
import MdAssetPlugin from "dejamu-node/plugins/markdown/assets";

export default defineConfig({
  entryPoints: ["pages/**/*.{jsx,tsx,md}"],
  plugins: [
    PreactPlugin(),
    MarkdownPlugin({ plugins: [MdAssetPlugin()] }),
  ],
});
`;

const fixtureFiles = {
  "package.json": JSON.stringify(
    { name: "image-fixture", private: true, type: "module" },
    null,
    2,
  ),
  "dejamu.config.ts": fixtureConfig,
  "pages/index.tsx": `import { asset } from "dejamu-node";
export default function Home() {
  return <main><img id="jsx-image" src={asset("/images/root.png")} /></main>;
}
`,
  "layouts/simple.tsx": `import { Markdown } from "dejamu-node/plugins/markdown";
export default function Simple({ children }: { children: string }) {
  return <article><Markdown>{children}</Markdown></article>;
}
`,
  "pages/deep/nested/page.md": `---
title: Nested
layout: simple.tsx
---

![same](./same.png)

![parent](../parent.png)

![grandparent](../../../images/root.png)

![japanese](./%E7%94%BB%E5%83%8F%20test.png)
`,
  "images/root.png": tinyPng,
  "pages/deep/parent.png": tinyPng,
  "pages/deep/nested/same.png": tinyPng,
  "pages/deep/nested/画像 test.png": tinyPng,
};

for (const base of ["/", "/repo/"]) {
  test(`resolves image paths with base ${base}`, async () => {
    const root = await createFixtureProject("images", fixtureFiles);
    try {
      await runCli(["build"], root, { DEJAMU_BASE: base });
      const out = path.join(root, ".out");
      const prefix = base === "/" ? "" : "/repo";
      const indexHtml = await readFile(path.join(out, "index.html"), "utf-8");
      const nestedHtml = await readFile(
        path.join(out, "deep/nested/page.html"),
        "utf-8",
      );

      assert.ok(indexHtml.includes(`src="${prefix}/images/root.png"`));
      const expectedSources = [
        `${prefix}/pages/deep/nested/same.png`,
        `${prefix}/pages/deep/parent.png`,
        `${prefix}/images/root.png`,
        `${prefix}/pages/deep/nested/%E7%94%BB%E5%83%8F%20test.png`,
      ];
      for (const expected of expectedSources) {
        assert.ok(
          nestedHtml.includes(`src="${expected}"`),
          `missing image src: ${expected}`,
        );
      }
      assert.ok(!nestedHtml.includes("/repo/repo/"));
      assert.ok(!/src="[^"]*\.\./.test(nestedHtml));
      assert.ok(!/src="[^"]*\\/.test(nestedHtml));

      for (const source of expectedSources) {
        const withoutPrefix = source.slice(prefix.length + 1);
        const decoded = decodeURIComponent(withoutPrefix);
        await access(path.join(out, ...decoded.split("/")));
      }
    } finally {
      await removeFixtureProject(root);
    }
  });
}

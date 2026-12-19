import { tinyPng, type FixtureFiles } from "./project.ts";

const config = `import { defineConfig } from "dejamu-node";
import PreactPlugin from "dejamu-node/plugins/preact";
import MarkdownPlugin from "dejamu-node/plugins/markdown";
import MdAssetPlugin from "dejamu-node/plugins/markdown/assets";
import HljsPlugin from "dejamu-node/plugins/markdown/highlight";
import TwindPlugin from "dejamu-node/plugins/twind";
import { StaticPlugin } from "dejamu-node/plugins/static";
import { XmlPlugin } from "dejamu-node/plugins/xml";
import { PostCssPlugin } from "dejamu-node/plugins/postcss";
import { VirtualPlugin } from "dejamu-node/plugins/virtual";

const virtualPage = "# Virtual Page\\n\\nVirtual content.\\n";

export default defineConfig({
  entryPoints: ["pages/**/*.{jsx,tsx,md,xml.tsx}", "styles/*.css"],
  plugins: [
    PreactPlugin(),
    MarkdownPlugin({ plugins: [HljsPlugin(), MdAssetPlugin()] }),
    TwindPlugin({ styles: ["styles/*.css"] }),
    XmlPlugin(),
    PostCssPlugin([".css"]),
    VirtualPlugin([{
      path: "./pages/virtual.md",
      getHashable() { return this.getContent(); },
      getContent() { return new TextEncoder().encode(virtualPage); },
    }]),
    StaticPlugin({ inputs: [{ staticRoot: "./static/", dest: "/" }] }),
  ],
});
`;

const homePage = `import { Head, asset } from "dejamu-node";
import { Counter } from "../components/Counter.islands.tsx";

export default function Home() {
  return (
    <main>
      <Head><title>Home</title></Head>
      <h1>Home</h1>
      <img id="root-image" src={asset("/images/root.png")} />
      <Counter start={3} />
      <a id="post-link" href="./posts/hello.html">post</a>
    </main>
  );
}
`;

const counterIsland = `import { useState } from "preact/hooks";

export function Counter({ start }: { start: number }) {
  const [count, setCount] = useState(start);
  return <button id="counter" class="bg-blue-500 text-white" onClick={() => setCount(count + 1)}>{count}</button>;
}
`;

const layout = `import { Markdown } from "dejamu-node/plugins/markdown";

export default function SiteLayout({ children, data }: { children: string; data: Record<string, unknown>; path: string }) {
  return (
    <article>
      <h1>{String(data.title ?? "")}</h1>
      <Markdown>{children}</Markdown>
    </article>
  );
}
`;

const markdownPage = `---
title: Hello
layout: site.tsx
---

# Hello Markdown

![same](./images/same.png)

![parent](../images/parent.png)

![root](/images/root.png)

![japanese](./images/%E7%94%BB%E5%83%8F%20test.png)

\`\`\`ts
const x: number = 1;
\`\`\`
`;

const xmlPage = `import { xml } from "dejamu-node/plugins/xml";

export default function Feed() {
  const FeedElement = xml("feed");
  const Entry = xml("entry");
  return (
    <FeedElement xmlns="http://www.w3.org/2005/Atom">
      <Entry>
        <title>Example</title>
      </Entry>
    </FeedElement>
  );
}
`;

const twindConfig = `import { defineConfig } from "@twind/core";
import presetTailwind from "@twind/preset-tailwind";
import presetExt from "@twind/preset-ext";

export default defineConfig({
  presets: [presetTailwind(), presetExt()],
});
`;

export function createSiteFixtureFiles(): FixtureFiles {
  return {
    "package.json": JSON.stringify(
      { name: "fixture-site", private: true, type: "module" },
      null,
      2,
    ),
    "dejamu.config.ts": config,
    "twind.config.ts": twindConfig,
    "pages/index.tsx": homePage,
    "pages/posts/hello.md": markdownPage,
    "pages/feed.xml.tsx": xmlPage,
    "layouts/site.tsx": layout,
    "components/Counter.islands.tsx": counterIsland,
    "styles/index.css": "@tailwind base;\n@tailwind components;\n@tailwind utilities;\n",
    "static/robots.txt": "User-agent: *\nAllow: /\n",
    "images/root.png": tinyPng,
    "pages/images/parent.png": tinyPng,
    "pages/posts/images/same.png": tinyPng,
    "pages/posts/images/画像 test.png": tinyPng,
  };
}

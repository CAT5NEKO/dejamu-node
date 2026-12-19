import { createRequire } from "node:module";
import path from "node:path";
import hljs from "highlight.js";
import type { Tokens } from "marked";
import type { MarkdownExtension } from "../MarkdownPlugin.tsx";
import { appendHead } from "../../render/index.ts";
import { assetFromFile } from "../../asset.ts";

const require = createRequire(import.meta.url);

export function HljsPlugin(
  { theme = "github-dark-dimmed" }: { theme?: string } = {},
): MarkdownExtension {
  return {
    onRender() {
      const cssPath = require.resolve(
        `highlight.js/styles/${theme}.css`,
      );
      const destination = `assets/highlight.js/${path.basename(cssPath)}`;
      const href = assetFromFile(cssPath, destination);
      appendHead(<link rel="stylesheet" href={href} />);
    },
    renderer: {
      code(token: Tokens.Code) {
        const result = token.lang
          ? hljs.highlight(token.text, { language: token.lang })
          : hljs.highlightAuto(token.text);
        const langClass = token.lang ? ` language-${token.lang}` : "";
        return `<pre class="hljs"><code class="hljs${langClass}">${result.value}</code></pre>`;
      },
    },
  };
}

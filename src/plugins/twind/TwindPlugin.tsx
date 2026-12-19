import path from "node:path";
import { pathToFileURL } from "node:url";
import { css, extract, setup, tw } from "@twind/core";
import type { TwindConfig } from "@twind/core";
import type { DejamuPlugin } from "../../core/plugins/index.ts";
import { DejamuContext } from "../../core/context/context.ts";
import { appendHead } from "../render/index.ts";
import { globFiles } from "../../shared/glob.ts";

export interface TwindPluginConfig {
  styles?: string[];
  config?: string;
}

export function TwindPlugin(
  {
    styles = [],
    config: configPathPattern = "./twind.config.{ts,js,tsx,jsx}",
  }: TwindPluginConfig = {},
): DejamuPlugin {
  let configPath = "";
  let config: TwindConfig | undefined;
  let hrKey = -1;

  return {
    type: "dejamu",
    plugin: {
      async onReady() {
        hrKey += 1;
        const context = DejamuContext.current;
        const configFiles = await globFiles(
          configPathPattern,
          context.paths.rootDir,
        );
        const firstConfig = configFiles[0];
        if (!firstConfig) {
          throw new Error(`Twind config was not found: ${configPathPattern}`);
        }
        configPath = pathToFileURL(firstConfig).href;
        const mod = await import(`${configPath}?t=${Date.now()}`) as {
          default: TwindConfig;
        };
        config = mod.default;
        setup(config);

        for (const pattern of styles) {
          const cssFiles = await globFiles(pattern, context.paths.rootDir);
          for (const filePath of cssFiles) {
            const content = await context.features.fs.readTextFile(filePath);
            tw(css(content));
          }
        }
      },
      onRender(body, script) {
        const { html, css: extractedCss } = extract(body);

        appendHead(
          <style
            x-key={String(hrKey)}
            id="__DJM_TWIND__"
            dangerouslySetInnerHTML={{ __html: extractedCss }}
          />,
        );

        if (script.hasIslands) {
          script.head.push(
            `import twind_config from ${
              JSON.stringify(configPath)
            };`,
          );
          script.head.push(
            'import { hydrate as twind_hydrate } from "dejamu-node/runtime/twind";',
          );
          script.footer.push(
            `window.addEventListener("load", function twindHydrateHandler() { twind_hydrate(twind_config); window.removeEventListener("load", twindHydrateHandler); });`,
          );
        }

        return html;
      },
    },
  };
}

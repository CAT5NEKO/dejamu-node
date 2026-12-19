import type { DejamuPlugin } from "../../core/plugins/index.ts";

export function HotReloadPlugin(): DejamuPlugin {
  return {
    type: "dejamu",
    plugin: {
      onRender(_, script) {
        script.footer.push(
          `window.addEventListener("load", (() => {
            let ws = globalThis.__dejamu_hr_ws__;
            return function handler() {
              if (ws) {
                window.removeEventListener("load", handler);
                return;
              }
              globalThis.__dejamu_hr_ws__ = ws = new WebSocket(\`ws://\${location.host}/$/__hot_reload__\`);
              ws.addEventListener("message", async e => {
                const changedFiles = JSON.parse(e.data);
                const hasIslandChanges = changedFiles.some(f => /\\.islands\\.[tj]sx?$/.test(f));
                if (hasIslandChanges) {
                  location.reload();
                } else {
                  try {
                    const { move, clearCache } = await import("dejamu-node/runtime/router");
                    clearCache();
                    await move(location.href, false);
                  } catch {
                    location.reload();
                  }
                }
              });
            };
          })());`,
        );
      },
    },
  };
}

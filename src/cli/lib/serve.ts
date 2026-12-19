import { createServer } from "node:http";
import { readFile, rm, stat } from "node:fs/promises";
import path from "node:path";
import { watch } from "chokidar";
import { WebSocket, WebSocketServer } from "ws";
import { contentType } from "mime-types";
import { loadConfig } from "../../core/config/load-config.ts";
import { DejamuContext } from "../../core/context/context.ts";
import { HotReloadPlugin } from "../../plugins/hot-reload/index.ts";
import { dynamicReload } from "../../services/module-loading/index.ts";
import { isNotFoundError } from "../../shared/types/errors.ts";

export interface ServeOptions {
  port: number;
  configFile?: string;
}

function toPosix(value: string): string {
  return value.replaceAll("\\", "/");
}

export async function serveProject(options: ServeOptions): Promise<void> {
  const rootDir = process.cwd();
  const config = await loadConfig(rootDir, options.configFile);
  const context = await DejamuContext.init(config, rootDir);
  await context.addPlugins(HotReloadPlugin());
  await rm(context.paths.outDir, { recursive: true, force: true });

  const outDir = context.paths.outDir;
  const basePath = context.paths.url.basePath;
  const bareBasePath = basePath === "/" ? "/" : basePath.slice(0, -1);
  const clients = new Set<WebSocket>();
  const wss = new WebSocketServer({ noServer: true });

  wss.on("connection", (socket) => {
    clients.add(socket);
    socket.on("close", () => {
      clients.delete(socket);
    });
  });

  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    let pathname: string;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      res.writeHead(400, { "Content-Type": "text/plain" });
      res.end("bad request");
      return;
    }

    if (pathname === "/$/__hot_reload__") {
      res.writeHead(426, { "Content-Type": "text/plain" });
      res.end("Upgrade required");
      return;
    }

    if (basePath !== "/" && pathname === bareBasePath) {
      res.writeHead(308, { Location: basePath });
      res.end();
      return;
    }

    if (!pathname.startsWith(basePath)) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("not found");
      return;
    }

    const relative = pathname.slice(basePath.length);
    let target = path.resolve(outDir, relative);
    if (target !== outDir && !target.startsWith(outDir + path.sep)) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("not found");
      return;
    }

    try {
      let info = await stat(target).catch((error: unknown) => {
        if (isNotFoundError(error)) {
          return null;
        }
        throw error;
      });
      if (!info) {
        res.writeHead(404, { "Content-Type": "text/plain" });
        res.end("not found");
        return;
      }
      if (info.isDirectory()) {
        target = path.join(target, "index.html");
        info = await stat(target).catch((error: unknown) => {
          if (isNotFoundError(error)) {
            return null;
          }
          throw error;
        });
        if (!info || !info.isFile()) {
          res.writeHead(404, { "Content-Type": "text/plain" });
          res.end("not found");
          return;
        }
      } else if (!info.isFile()) {
        res.writeHead(404, { "Content-Type": "text/plain" });
        res.end("not found");
        return;
      }

      const mime = contentType(path.extname(target)) || "application/octet-stream";
      const body = await readFile(target);
      res.writeHead(200, {
        "Content-Type": mime,
        "Cache-Control": "no-cache",
      });
      res.end(body);
    } catch (error) {
      if (isNotFoundError(error)) {
        res.writeHead(404, { "Content-Type": "text/plain" });
        res.end("not found");
      } else {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ message: String(error) }));
      }
    }
  });

  server.on("upgrade", (req, socket, head) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (url.pathname === "/$/__hot_reload__") {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req);
      });
    } else {
      socket.destroy();
    }
  });

  console.log("building...");
  console.time("build completed");
  await context.build();
  console.timeEnd("build completed");

  await new Promise<void>((resolve) => {
    server.listen(options.port, () => {
      console.log(`Waiting for connection at http://localhost:${options.port}${basePath}`);
      resolve();
    });
  });

  let rebuilding = false;
  let pendingPaths: Set<string> = new Set();

  const notifyClients = (paths: string[]) => {
    for (const socket of clients) {
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(paths));
      }
    }
  };

  const runRebuild = async () => {
    if (rebuilding) {
      return;
    }
    rebuilding = true;
    try {
      while (pendingPaths.size > 0) {
        const paths = Array.from(pendingPaths);
        pendingPaths = new Set();
        console.log(`[Hot Reload] Changed files: ${paths.join(", ")}`);
        console.log("building...");
        console.time("build completed");
        await context.build();
        console.timeEnd("build completed");
        notifyClients(paths);
      }
    } catch (error) {
      console.error("[Hot Reload] Rebuild failed:", error);
    } finally {
      rebuilding = false;
      if (pendingPaths.size > 0) {
        queueMicrotask(() => {
          void runRebuild();
        });
      }
    }
  };

  const ignoredRelative = new Set(
    [
      ".out",
      ".git",
      ".vscode",
      ".github",
      "node_modules",
      toPosix(path.relative(rootDir, outDir)),
    ].filter((item) => item.length > 0 && item !== "."),
  );

  const watcher = watch(rootDir, {
    ignored: (watchedPath: string) => {
      const relative = toPosix(path.relative(rootDir, watchedPath));
      if (relative === "" || relative.startsWith("..")) {
        return false;
      }
      const firstSegment = relative.split("/")[0] ?? "";
      return ignoredRelative.has(relative) || ignoredRelative.has(firstSegment);
    },
    ignoreInitial: true,
    persistent: true,
    usePolling: true,
    interval: 300,
  });

  watcher.on("all", async (_event, changedPath) => {
    const relative = toPosix(path.relative(rootDir, changedPath));
    if (relative === "" || relative.startsWith("..")) {
      return;
    }
    if (/\.[tj]sx?$/.test(relative)) {
      try {
        await dynamicReload(changedPath);
      } catch (error) {
        console.error(`[Hot Reload] Failed to reload module: ${relative}`, error);
      }
    }
    pendingPaths.add(relative);
    await runRebuild();
  });

  const shutdown = async () => {
    await watcher.close();
    for (const client of clients) {
      client.close();
    }
    wss.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await context.dispose();
  };

  process.once("SIGINT", () => {
    void shutdown().finally(() => process.exit(0));
  });
  process.once("SIGTERM", () => {
    void shutdown().finally(() => process.exit(0));
  });
}

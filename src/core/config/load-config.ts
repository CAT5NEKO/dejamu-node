import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import type { Config } from "./config.interface.ts";

export async function loadConfig(
  rootDir: string = process.cwd(),
  configFile: string = "dejamu.config.ts",
): Promise<Config> {
  const configPath = resolve(rootDir, configFile);
  const url = `${pathToFileURL(configPath).href}?t=${Date.now()}`;
  const mod = await import(url) as { default?: Config };
  if (!mod.default || typeof mod.default !== "object") {
    throw new Error(`Config default export was not found: ${configPath}`);
  }
  return mod.default;
}

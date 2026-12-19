import { rm } from "node:fs/promises";
import { loadConfig } from "../../core/config/load-config.ts";
import { DejamuContext } from "../../core/context/context.ts";

export async function buildProject(configFile = "dejamu.config.ts"): Promise<void> {
  const config = await loadConfig(process.cwd(), configFile);
  const context = await DejamuContext.init(config);

  try {
    await rm(context.paths.outDir, { recursive: true, force: true });
    console.log("building...");
    await context.build();
    console.log("build complete!");
  } finally {
    await context.dispose();
  }
}

export async function rebuildProject(configFile = "dejamu.config.ts"): Promise<void> {
  const config = await loadConfig(process.cwd(), configFile);
  const context = await DejamuContext.init(config);

  try {
    console.log("building...");
    await context.build();
    console.log("build complete!");
  } finally {
    await context.dispose();
  }
}

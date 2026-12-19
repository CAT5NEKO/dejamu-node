import { Command } from "commander";
import { buildProject, rebuildProject } from "./lib/build.ts";
import { serveProject } from "./lib/serve.ts";
import { initProject } from "./commands/init.ts";

const MINIMUM_NODE_MAJOR = 26;

function ensureNodeVersion(): void {
  const major = Number.parseInt(process.versions.node.split(".")[0] ?? "0", 10);
  if (Number.isNaN(major) || major < MINIMUM_NODE_MAJOR) {
    throw new Error(
      `Dejamu requires Node.js ${MINIMUM_NODE_MAJOR} or later. Current version: ${process.versions.node}`,
    );
  }
}

export async function main(argv: string[] = process.argv): Promise<void> {
  ensureNodeVersion();
  const program = new Command();
  program
    .name("dejamu")
    .description("Dejamu static site generator")
    .helpOption("-h, --help", "display help")
    .showHelpAfterError();

  program
    .command("build")
    .description("build site")
    .option("-c, --config <path>", "config file", "dejamu.config.ts")
    .action(async (options: { config: string }) => {
      await buildProject(options.config);
    });

  program
    .command("rebuild")
    .description("rebuild site")
    .option("-c, --config <path>", "config file", "dejamu.config.ts")
    .action(async (options: { config: string }) => {
      await rebuildProject(options.config);
    });

  program
    .command("serve [port]")
    .description("start development server")
    .option("-c, --config <path>", "config file", "dejamu.config.ts")
    .action(async (port: string | undefined, options: { config: string }) => {
      const parsedPort = port ? Number.parseInt(port, 10) : 8000;
      if (!Number.isInteger(parsedPort) || parsedPort <= 0) {
        throw new Error(`Invalid port: ${port}`);
      }
      await serveProject({ port: parsedPort, configFile: options.config });
    });

  program
    .command("init")
    .description("initialize a new project")
    .action(async () => {
      await initProject(process.cwd());
    });

  await program.parseAsync(argv);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});

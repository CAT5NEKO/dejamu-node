import { cp, mkdir, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export async function initProject(
  targetDirectory: string = process.cwd(),
): Promise<void> {
  const target = path.resolve(targetDirectory);
  const entries = await readdir(target).catch(() => []);
  if (entries.length > 0) {
    throw new Error(`Directory is not empty: ${target}`);
  }

  const templatesDirectory = fileURLToPath(
    new URL("../../../templates/", import.meta.url),
  );
  await mkdir(target, { recursive: true });
  await cp(templatesDirectory, target, { recursive: true });

  const packageJsonPath = path.join(target, "package.json");
  const rawPackageJson = await import("node:fs/promises").then((fs) =>
    fs.readFile(packageJsonPath, "utf-8")
  );
  const packageJson = JSON.parse(rawPackageJson) as {
    name?: string;
    [key: string]: unknown;
  };
  packageJson.name = path.basename(target)
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-");
  await writeFile(
    packageJsonPath,
    JSON.stringify(packageJson, null, 2) + "\n",
  );
  console.log(`Initialized Dejamu project in ${target}`);
}

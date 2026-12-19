import path from "node:path";
import { mkdir, readFile, writeFile } from "node:fs/promises";

export async function copyAssetFile(
  sourcePath: string,
  destinationRelativePath: string,
  outputDirectory: string,
): Promise<void> {
  const destinationPath = path.join(outputDirectory, destinationRelativePath);
  await mkdir(path.dirname(destinationPath), { recursive: true });
  await writeFile(destinationPath, await readFile(sourcePath));
}

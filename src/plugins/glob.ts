import { globFiles } from "../shared/glob.ts";

export async function glob(pattern: string): Promise<string[]> {
  return globFiles(pattern, process.cwd());
}

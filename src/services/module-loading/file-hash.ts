import type { Result } from "../../shared/types/result.ts";
import { err, ok } from "../../shared/types/result.ts";
import { FileSystemError } from "../../shared/types/errors.ts";
import type { ModuleLoadingContext } from "./module-loader.ts";

export async function calculateFileHash(
  filePath: string,
  context: ModuleLoadingContext,
): Promise<Result<string, FileSystemError>> {
  try {
    const hashBytes = await context.features.fs.getHash(filePath);
    const bytes = hashBytes instanceof Uint8Array
      ? hashBytes
      : new Uint8Array(hashBytes);
    return ok(Buffer.from(bytes).toString("base64"));
  } catch {
    return err(
      new FileSystemError(
        `Failed to calculate hash for file: ${filePath}`,
        filePath,
        "read",
      ),
    );
  }
}

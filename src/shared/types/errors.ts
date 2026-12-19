export class AppError extends Error {
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(
    message: string,
    code: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.code = code;
    this.details = details;
    this.name = "AppError";
  }
}

export class FileSystemError extends AppError {
  readonly path: string;
  readonly operation: "read" | "write" | "delete" | "stat";

  constructor(
    message: string,
    path: string,
    operation: "read" | "write" | "delete" | "stat",
  ) {
    super(message, "FILE_SYSTEM_ERROR", { path, operation });
    this.path = path;
    this.operation = operation;
    this.name = "FileSystemError";
  }
}

export class MarkdownParseError extends AppError {
  readonly filePath: string;

  constructor(message: string, filePath: string) {
    super(message, "MARKDOWN_PARSE_ERROR", { filePath });
    this.filePath = filePath;
    this.name = "MarkdownParseError";
  }
}

export class AssetProcessingError extends AppError {
  readonly assetPath: string;
  readonly reason: string;

  constructor(message: string, assetPath: string, reason: string) {
    super(message, "ASSET_PROCESSING_ERROR", { assetPath, reason });
    this.assetPath = assetPath;
    this.reason = reason;
    this.name = "AssetProcessingError";
  }
}

export class CacheError extends AppError {
  readonly key: string;

  constructor(message: string, key: string) {
    super(message, "CACHE_ERROR", { key });
    this.key = key;
    this.name = "CacheError";
  }
}

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof Error) return new AppError(error.message, "UNKNOWN_ERROR");
  return new AppError(String(error), "UNKNOWN_ERROR");
}

export class NotFoundError extends AppError {
  constructor(path = "") {
    super(path ? `Not found: ${path}` : "Not found", "NOT_FOUND", { path });
    this.name = "NotFoundError";
  }
}

export class PermissionDeniedError extends AppError {
  constructor(path = "") {
    super(
      path ? `Permission denied: ${path}` : "Permission denied",
      "PERMISSION_DENIED",
      { path },
    );
    this.name = "PermissionDeniedError";
  }
}

export function isNotFoundError(error: unknown): boolean {
  if (error instanceof NotFoundError) return true;
  return (
    !!error &&
    typeof error === "object" &&
    (error as { code?: unknown }).code === "ENOENT"
  );
}

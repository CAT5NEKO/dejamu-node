export function normalizeBasePath(input?: string): string {
  const raw = (input ?? "").trim();
  if (raw === "" || raw === "/") {
    return "/";
  }
  const withLeading = raw.startsWith("/") ? raw : `/${raw}`;
  return withLeading.endsWith("/") ? withLeading : `${withLeading}/`;
}

export function resolveBasePath(configBase?: string): string {
  return normalizeBasePath(configBase ?? process.env.DEJAMU_BASE);
}

export function encodePathSegments(path: string): string {
  return path
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export class PublicPathResolver {
  readonly basePath: string;

  constructor(basePath: string) {
    this.basePath = normalizeBasePath(basePath);
  }

  get legacyBasePath(): string {
    return this.basePath === "/" ? "" : this.basePath.slice(0, -1);
  }

  url(relativePath: string): string {
    const normalized = relativePath.replaceAll("\\", "/").replace(/^\/+/, "");
    if (normalized === "") {
      return this.basePath;
    }
    return `${this.basePath}${encodePathSegments(normalized)}`;
  }
}

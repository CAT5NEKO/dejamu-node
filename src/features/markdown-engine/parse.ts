import matter from "gray-matter";
import type { CacheStorageDriver } from "../../services/cache/cache-driver.ts";
import type { MarkdownDocument } from "./types.ts";

function toRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

export function parseMarkdownContent(content: string): MarkdownDocument {
  if (!matter.test(content)) {
    return { data: {}, markdownBody: content };
  }
  const parsed = matter(content);
  return {
    data: toRecord(parsed.data),
    markdownBody: parsed.content,
  };
}

interface CachedMarkdownDocument {
  hash: string;
  result: MarkdownDocument;
}

export async function getCachedOrParseMarkdown(
  cache: CacheStorageDriver,
  filePath: string,
  hash: string,
  readFileContent: (path: string) => Promise<string>,
): Promise<MarkdownDocument> {
  const rawCached = await cache.get("markdown:body:" + filePath);
  if (rawCached) {
    const cached = JSON.parse(rawCached) as CachedMarkdownDocument;
    if (cached.hash === hash) {
      return cached.result;
    }
  }

  const content = await readFileContent(filePath);
  const result = parseMarkdownContent(content);
  await cache.set(
    "markdown:body:" + filePath,
    JSON.stringify({ hash, result } satisfies CachedMarkdownDocument),
  );
  return result;
}

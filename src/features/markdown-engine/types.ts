export interface MarkdownDocument {
  data: Record<string, unknown>;
  markdownBody: string;
}

export interface MarkdownFrontMatter {
  title?: string;
  description?: string;
  date?: string;
  [key: string]: unknown;
}

export function extractFrontMatter(document: MarkdownDocument): Record<string, unknown> {
  return document.data;
}

export function extractBody(document: MarkdownDocument): string {
  return document.markdownBody;
}

export function hasValidFrontMatter(document: MarkdownDocument): boolean {
  return Object.keys(document.data).length > 0;
}

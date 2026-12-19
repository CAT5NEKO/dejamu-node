export interface PageInfo {
  title?: string;
  description?: string;
  sourcePath: string;
  outputPath?: string;
  timestamp?: Date;
}

export class PageInfoSystem extends Map<string, PageInfo> {}

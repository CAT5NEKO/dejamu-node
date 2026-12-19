export const IMAGE_EXTENSIONS = /\.(jpg|jpeg|png|gif|svg|webp|bmp|ico)$/i;

export interface AssetInfo {
  originalPath: string;
  destinationPath: string;
  extension: string;
}

export interface ImageInfo {
  href: string;
  title?: string | null;
  text?: string | null;
}

export function isImageAsset(path: string): boolean {
  return IMAGE_EXTENSIONS.test(path);
}

export function getFileExtension(path: string): string {
  const match = path.match(/\.[^.]+$/);
  return match ? match[0] : "";
}

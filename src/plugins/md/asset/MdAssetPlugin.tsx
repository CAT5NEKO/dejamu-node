import { escapeHTML } from "../../../shared/lib/html/html.ts";
import type { MarkdownExtension } from "../MarkdownPlugin.tsx";
import { useMarkdownBuildContext } from "../MarkdownPlugin.tsx";
import { asset, assetRelative } from "../../asset.ts";

export interface ImageToken {
  href: string;
  title?: string | null;
  text?: string | null;
}

function resolveImageSource(href: string): string {
  if (/^(?:https?:)?\/\//i.test(href) || /^data:/i.test(href)) {
    return href;
  }
  const context = useMarkdownBuildContext();
  if (href.startsWith("/")) {
    return asset(href);
  }
  return assetRelative(href, context.sourcePath);
}

function buildImgTag(
  image: ImageToken,
  source: string,
): string {
  const title = image.title ? ` title="${escapeHTML(image.title)}"` : "";
  const alt = image.text ? ` alt="${escapeHTML(image.text)}"` : "";
  return `<img${title}${alt} src="${escapeHTML(source)}" />`;
}

export function MdAssetPlugin(): MarkdownExtension {
  return {
    renderer: {
      image(image: ImageToken) {
        return buildImgTag(image, resolveImageSource(image.href));
      },
    },
  };
}

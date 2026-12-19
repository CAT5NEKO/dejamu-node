import { createHash } from "node:crypto";
import { getMarked } from "../../../plugins/md/MarkdownPlugin.tsx";

export function Markdown({ children }: { children: string }) {
  const hash = createHash("sha256").update(children).digest("base64");
  return (
    <div
      x-key={hash}
      dangerouslySetInnerHTML={{
        __html: getMarked().parse(children) as string,
      }}
    />
  );
}

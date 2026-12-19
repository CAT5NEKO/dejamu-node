import { Markdown } from "dejamu-node/plugins/markdown";

export default function SiteLayout(
  { children, data }: {
    children: string;
    data: Record<string, unknown>;
    path: string;
  },
) {
  return (
    <article>
      <h1>{String(data.title ?? "")}</h1>
      <Markdown>{children}</Markdown>
    </article>
  );
}

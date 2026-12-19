import type { LayoutComponent } from "../../../plugins/md/MarkdownPlugin.tsx";
import { Markdown } from "./Markdown.tsx";

export const EmptyLayout: LayoutComponent = ({ children }) => {
  return <Markdown>{children}</Markdown>;
};

export default EmptyLayout;

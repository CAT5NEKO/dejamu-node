export type { ComponentChild, ComponentChildren } from "preact";

export interface HeadProps {
  children: import("preact").ComponentChildren;
}

let headChildren: import("preact").ComponentChild[] = [];

export const getHeadChildren = () => {
  const result = headChildren;
  headChildren = [];
  return result;
};

export const appendHead = (
  children: import("preact").ComponentChildren,
) => {
  headChildren.push(children);
};

export function Head({ children }: HeadProps) {
  headChildren.push(children);
  return null;
}

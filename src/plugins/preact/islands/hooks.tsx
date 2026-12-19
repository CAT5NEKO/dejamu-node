import {
  Fragment,
  options as _options,
} from "preact";
import type { ComponentType, VNode } from "preact";
import { getIslandsState, type Island } from "./islands.ts";
import { serialize } from "./serialize.ts";
import { escapeHTML } from "../../../shared/lib/html/html.ts";

const options: typeof _options & {
  __b?(node: VNode): void;
  __r?(node: VNode): void;
} = _options;

let islands: Set<Island> = new Set();
let nodeStack: VNode[] = [];
let islandsNestLevel = 0;

export const getIslands = () => {
  const result = islands;
  islands = new Set();
  return result;
};

export const initHooks = () => {
  islandsNestLevel = 0;
  nodeStack = [];
  islands = new Set();
};

const patched = new WeakSet<VNode>();

const oldDiff = options.__b;
const oldDiffed = options.diffed;

options.__b = (vnode) => {
  nodeStack.push(vnode);

  const island = getIslandsState().islands.find((item) =>
    vnode.type === item.component
  );

  if (island && !patched.has(vnode)) {
    islandsNestLevel++;
  }

  if (island && islandsNestLevel === 1 && !patched.has(vnode)) {
    patched.add(vnode);
    islands.add(island);

    const Component = vnode.type as ComponentType<object>;
    vnode.type = ((props: object) => {
      const result = <Component {...props} />;
      patched.add(result);

      return (
        <Fragment>
          <Fragment
            {...{
              UNSTABLE_comment: `djm-ph:${island.id}:${
                escapeHTML(JSON.stringify(serialize(vnode.props)), [":"])
              }`,
              children: [],
            }}
          />
          {result}
          <Fragment
            {...{ UNSTABLE_comment: `/djm-ph:${island.id}`, children: [] }}
          />
        </Fragment>
      );
    }) satisfies ComponentType<object>;
  }

  oldDiff?.(vnode);
};

options.diffed = (vnode) => {
  const parent = nodeStack.pop();
  const isIsland = parent &&
    getIslandsState().islands.some((item) => parent.type === item.component);
  if (parent && isIsland) {
    islandsNestLevel--;
  }
  oldDiffed?.(vnode);
};

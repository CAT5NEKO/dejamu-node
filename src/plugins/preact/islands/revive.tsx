import { hydrate } from "preact";
import type { ComponentType } from "preact";
import { deserialize } from "./serialize.ts";
import { unescapeHTML } from "../../../shared/lib/html/html.ts";

type IslandProps = Record<string, unknown>;

interface HydrationInfo {
  id: string;
  prop: IslandProps;
  component?: ComponentType<IslandProps>;
  isHydrated: boolean;
  endpoint: Comment;
}

const HydrationInfo = new WeakMap<Comment, HydrationInfo>();

function toIslandProps(value: unknown): IslandProps {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as IslandProps;
  }
  return {};
}

export function revive(
  islands: Record<string, Promise<ComponentType<IslandProps>>>,
  node: Node,
  deferredTasks: Promise<(() => void) | undefined>[] = [],
  isRoot = true,
) {
  type StackContent =
    | {
      type: "start-islands";
      info: HydrationInfo;
    }
    | {
      type: "node";
      value: Node;
    };

  const stack: StackContent[] = [];
  const childNodes = Array.from(node.childNodes);

  while (childNodes.length) {
    const child = childNodes.shift()!;

    if (child instanceof Comment) {
      if (child.textContent?.startsWith("djm-ph")) {
        const [, id, propText] = child.textContent.split(":", 3);
        if (!id || propText === undefined || !(id in islands)) {
          continue;
        }

        const prop = toIslandProps(
          deserialize(
            JSON.parse(unescapeHTML(propText.replaceAll("&amp;", "&"), [":"])) as never,
          ),
        );

        let info = HydrationInfo.get(child);
        if (!info) {
          info = {
            id,
            prop,
            isHydrated: false,
            endpoint: child,
          };
          HydrationInfo.set(child, info);
        }

        stack.push({
          type: "start-islands",
          info,
        });
        continue;
      } else if (child.textContent?.startsWith("/djm-ph")) {
        const [, id] = child.textContent.split(":", 2);
        if (!id || !(id in islands)) {
          continue;
        }

        const componentPromise = islands[id]!;
        let info: HydrationInfo | undefined;
        const parent = child.parentNode;
        const children: Node[] = [];

        while (true) {
          const value = stack.pop();
          if (value == null) {
            throw new Error("invalid partial hydrate comment.");
          }
          if (value.type === "start-islands") {
            info = value.info;
            break;
          }
          children.push(value.value);
        }

        deferredTasks.push(
          componentPromise.then((Component) => {
            if (!info) {
              return undefined;
            }
            if (info.isHydrated && info.component === Component) {
              return undefined;
            }
            info.isHydrated = true;
            info.component = Component;

            const preactNode = <Component {...info.prop} />;
            return () => {
              const container = document.createDocumentFragment();
              container.append(...children);
              hydrate(preactNode, container);
              parent?.insertBefore(container, child);
            };
          }),
        );
        continue;
      }
    }

    if (child.childNodes.length) {
      revive(islands, child, deferredTasks, false);
    }

    stack.push({
      type: "node",
      value: child,
    });
  }

  if (isRoot) {
    let current = Promise.resolve();
    for (const promise of deferredTasks) {
      promise.then((fn) => {
        if (fn) {
          current = current.then(fn);
        }
      });
    }
  }
}

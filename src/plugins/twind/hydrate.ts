import { cssom, setup, tw } from "@twind/core";
import type { TwindConfig } from "@twind/core";
import { options as preactOptions } from "preact";
import type { VNode } from "preact";

type OptionsWithHooks = typeof preactOptions & {
  __b?(node: VNode): void;
};

const options = preactOptions as OptionsWithHooks;

let isSetupped = false;
let isHookAdapted = false;
let prevKey: string | null = null;

export function hydrate(config: TwindConfig) {
  const style = document.getElementById("__DJM_TWIND__") as HTMLStyleElement;
  prevKey ??= style.getAttribute("x-key");

  if (prevKey !== style.getAttribute("x-key")) {
    prevKey = style.getAttribute("x-key");
    isSetupped = false;
  }

  if (!isSetupped) {
    const observer = cssom(style);
    setup(config, observer);
    isSetupped = true;
  }

  if (!isHookAdapted) {
    const original = options.__b;
    options.__b = (vnode: VNode) => {
      if (typeof vnode.type === "string") {
        const props = vnode.props as { class?: string; className?: string };
        const className = props.class ?? props.className;
        if (typeof className === "string") {
          tw(className);
        }
      }
      original?.(vnode);
    };
    isHookAdapted = true;
  }
}

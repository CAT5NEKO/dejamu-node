import { createHash } from "node:crypto";

export const ModuleReloader = new EventTarget();
export const reloadHandlerName = "$__Dejamu_ModuleReloadingHandler__$";

export function dispatchReloadEvent(modulePath: string): void {
  ModuleReloader.dispatchEvent(new Event(modulePath));
}

export function addReloadListener(
  modulePath: string,
  handler: EventListenerOrEventListenerObject,
): void {
  ModuleReloader.addEventListener(modulePath, handler);
}

export function removeReloadListener(
  modulePath: string,
  handler: EventListenerOrEventListenerObject,
): void {
  ModuleReloader.removeEventListener(modulePath, handler);
}

export function createDataUrl(code: string): string {
  const digest = createHash("sha256").update(code).digest("hex").slice(0, 8);
  return `data:application/javascript;base64,${Buffer.from(code).toString("base64")}#${digest}`;
}

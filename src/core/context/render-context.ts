import { AsyncLocalStorage } from "node:async_hooks";

export interface RenderContext {
  pageDirectory: string;
  projectRoot: string;
  basePath: string;
  sourcePath?: string;
}

const renderContextStorage = new AsyncLocalStorage<RenderContext>();

let renderLock: Promise<void> = Promise.resolve();

export function getRenderContext(): RenderContext | undefined {
  return renderContextStorage.getStore();
}

export async function withPageContext<T>(
  context: RenderContext,
  task: () => Promise<T>,
): Promise<T> {
  const previous = renderLock;
  let release: () => void = () => {};
  renderLock = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;

  globalThis.pageDirectory = context.pageDirectory;
  globalThis.projectRoot = context.projectRoot;
  globalThis.basePath = context.basePath === "" ? undefined : context.basePath;

  try {
    return await renderContextStorage.run(context, task);
  } finally {
    release();
  }
}

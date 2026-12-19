import type { ComponentType } from "preact";
import path from "node:path";
import { createIdGenerator } from "../../../shared/lib/id/id.ts";

const id = createIdGenerator();
const ISLAND_FILE_REGEX = /\.islands\.[jt]sx$/;

export interface Island {
  id: string;
  modulePath: string;
  exportName: string;
  component: ComponentType;
}

export interface IslandsState {
  islands: Island[];
  loadedModules: Set<string>;
  moduleCache: Map<string, Island[]>;
}

let current: IslandsState;

function isComponentType(value: unknown): value is ComponentType {
  return typeof value === "function";
}

export const getIslandsState = (): IslandsState => current;

export const initIslandsState = (): void => {
  current = {
    islands: [],
    loadedModules: new Set(),
    moduleCache: new Map(),
  };
};

initIslandsState();

export const filterIslandsFiles = (paths: string[]): string[] => {
  return paths.filter((filePath) => ISLAND_FILE_REGEX.test(filePath));
};

export function replaceIsland(islandPath: string, module: object): void {
  const modulePath = path.resolve(islandPath).replaceAll("\\", "/");
  current.islands = current.islands.filter(
    (island) => island.modulePath !== modulePath,
  );
  current.loadedModules.add(modulePath);
  const newIslands: Island[] = [];

  for (const [exportName, component] of Object.entries(module)) {
    if (!isComponentType(component)) {
      continue;
    }
    const island: Island = {
      id: id(),
      modulePath,
      exportName,
      component,
    };
    newIslands.push(island);
    current.islands.push(island);
  }
  current.moduleCache.set(modulePath, newIslands);
}

export const collectIslands = (
  islands: Omit<Island, "component">[],
): { reviveArg: string } => {
  if (islands.length === 0) {
    return { reviveArg: "{}" };
  }
  const uniqueIslands = new Map<string, Omit<Island, "component">>();
  for (const island of islands) {
    uniqueIslands.set(island.id, island);
  }
  const reviveArgEntries = Array.from(uniqueIslands.values()).map((island) => {
    const importExpr = `import(${
      JSON.stringify(island.modulePath)
    }).then(x => x.${island.exportName})`;
    return `${JSON.stringify(island.id)}:${importExpr}`;
  });
  return { reviveArg: `{${reviveArgEntries.join(",")}}` };
};

export function clearIslands(): void {
  initIslandsState();
}

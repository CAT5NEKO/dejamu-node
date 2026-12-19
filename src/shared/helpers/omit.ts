export function omit<
  OriginalObject extends Record<string | number, unknown>,
  KeysToOmit extends (string | number)[],
>(
  object: OriginalObject,
  keys: KeysToOmit
): Omit<OriginalObject, KeysToOmit[number]> {
  const result: Record<string | number, unknown> = {};
  for (const key in object) {
    if (!keys.includes(key)) result[key] = object[key];
  }
  return result as Omit<OriginalObject, KeysToOmit[number]>;
}

export type SerializedData =
  | string
  | number
  | boolean
  | null
  | {
    date: string;
  }
  | {
    object: Record<string, SerializedData>;
  }
  | {
    array: SerializedData[];
  };

export const serialize = (value: unknown): SerializedData => {
  if (
    typeof value == "string" || typeof value == "number" ||
    typeof value == "boolean" || value == null
  ) {
    return value ?? null;
  } else if (value instanceof Date) {
    return { date: value.toJSON() };
  } else if (value instanceof Array) {
    return { array: value.map((x) => serialize(x)) };
  } else {
    return {
      object: Object.fromEntries(
        Object.entries(value).filter(([_, v]) => v !== undefined).map((
          [k, v],
        ) => [k, serialize(v)]),
      ),
    };
  }
};

export const deserialize = (value: SerializedData): unknown => {
  if (
    typeof value == "string" || typeof value == "number" ||
    typeof value == "boolean" || value == null
  ) {
    return value;
  } else if ("date" in value) {
    return new Date(value.date);
  } else if ("array" in value) {
    return value.array.map((x) => deserialize(x));
  } else {
    return Object.fromEntries(
      Object.entries(value.object).map(([k, v]) => [k, deserialize(v)]),
    );
  }
};

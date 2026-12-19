export type Awaitable<T> = T | Promise<T>;

export type ArgsType<T> = T extends (...args: infer Args) => unknown ? Args : never;

export type RemovePrefix<
  T extends string,
  Prefix extends string,
> = T extends `${Prefix}${infer Rest}` ? Rest : never;

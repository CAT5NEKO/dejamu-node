export interface AsyncTask<T> {
  task: () => PromiseLike<T>;
  resolve: (v: T) => void;
  reject: (e: unknown) => void;
  id: number;
}

export class AsyncTaskQueue {
  private concurrency: number;
  private running: number = 0;
  private queue: (() => void)[] = [];

  constructor(concurrency: number = 8) {
    this.concurrency = concurrency;
  }

  async run<T>(fn: () => PromiseLike<T>): Promise<T> {
    if (this.running >= this.concurrency) {
      await new Promise<void>(resolve => this.queue.push(resolve));
    }
    this.running++;
    try {
      return await fn();
    } finally {
      this.running--;
      if (this.queue.length > 0) {
        const next = this.queue.shift()!;
        next();
      }
    }
  }
}

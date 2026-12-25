export type Mutex = {
  runExclusive: <T>(fn: () => Promise<T>) => Promise<T>;
};

/** One in-process queue. Later callers wait until the current exclusive job finishes. */
export function createMutex(): Mutex {
  let tail = Promise.resolve();
  return {
    runExclusive<T>(fn: () => Promise<T>): Promise<T> {
      const run = tail.then(fn, fn);
      tail = run.then(
        () => undefined,
        () => undefined,
      );
      return run;
    },
  };
}

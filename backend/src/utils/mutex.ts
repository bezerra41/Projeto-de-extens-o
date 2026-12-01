/**
 * AsyncKeyLock provides serialized execution of asynchronous tasks sharing the same key.
 * Used to prevent race conditions when two or more clients attempt to book overlapping slots
 * at the exact same moment on the same date.
 */
export class AsyncKeyLock {
  private static locks = new Map<string, Promise<void>>();

  static async runExclusive<T>(key: string, task: () => Promise<T>): Promise<T> {
    const currentLock = this.locks.get(key) || Promise.resolve();

    let release: () => void;
    const nextLock = new Promise<void>((resolve) => {
      release = resolve;
    });

    this.locks.set(key, currentLock.then(() => nextLock));

    try {
      await currentLock;
      return await task();
    } finally {
      release!();
      if (this.locks.get(key) === nextLock) {
        this.locks.delete(key);
      }
    }
  }
}

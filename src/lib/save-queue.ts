/**
 * Runs one save at a time per key. Taps made while a save is running collapse
 * into a single follow-up save of the newest value, so an older value can never
 * arrive last and overwrite a newer one.
 */
export function createSaveQueue<T>() {
  const jobs = new Map<string, { saved: T; dirty: boolean }>();

  return async function push(key: string, options: {
    /** The value the database holds before this change. */
    before: T;
    /** Reads the newest value on screen. */
    read: () => T;
    write: (value: T) => Promise<void>;
    /** Gets the last value that really was saved. */
    onFail: (saved: T) => void;
  }): Promise<void> {
    const running = jobs.get(key);
    if (running) {
      running.dirty = true;
      return;
    }
    const job = { saved: options.before, dirty: true };
    jobs.set(key, job);
    try {
      while (job.dirty) {
        job.dirty = false;
        const value = options.read();
        await options.write(value);
        job.saved = value;
      }
    } catch {
      options.onFail(job.saved);
    } finally {
      jobs.delete(key);
    }
  };
}

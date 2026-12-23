/** Runs the tasks on one agent one after the other, in the order they came, within this process only. */
export class InMemoryLocks {
    private readonly tails = new Map<string, Promise<void>>();
    // Nothing takes a lock kept in memory away.
    private readonly alwaysHeld = new AbortController().signal;

    async run<T>(name: string, task: (held: AbortSignal) => Promise<T>): Promise<T> {
        const current = (this.tails.get(name) ?? Promise.resolve()).then(() => task(this.alwaysHeld));
        const tail = current.then(
            () => {},
            () => {}
        );
        this.tails.set(name, tail);
        try {
            return await current;
        } finally {
            if (this.tails.get(name) === tail) this.tails.delete(name);
        }
    }
}

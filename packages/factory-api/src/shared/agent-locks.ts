// A single factory-api runs: publishing, deleting and deactivating the same agent at once would undo one another (a
// round withdrawing an agent just republished, a deleted agent's record written back).
/** Runs the tasks on one agent one after the other, in the order they came. */
export class AgentLocks {
    private readonly tails = new Map<string, Promise<void>>();

    async run<T>(name: string, task: () => Promise<T>): Promise<T> {
        const current = (this.tails.get(name) ?? Promise.resolve()).then(task);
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

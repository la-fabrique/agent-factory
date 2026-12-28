/** A lock whose loss the task sees the given time it checks that it still holds it. */
export function lockLostAtCheck(lostAt: number) {
    const { signal } = new AbortController();
    let checks = 0;
    signal.throwIfAborted = () => {
        if (++checks === lostAt) throw new Error('lock lost');
    };
    return { run: <T>(_name: string, task: (held: AbortSignal) => Promise<T>): Promise<T> => task(signal) };
}

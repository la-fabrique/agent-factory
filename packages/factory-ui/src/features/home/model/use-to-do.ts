import { useCallback, useEffect, useState } from 'react';
import { listToDo, type ToDo } from '../../../shared/api/factory.ts';

export type ToDoList = { status: 'loading' } | { status: 'listed'; toDo: ToDo[] } | { status: 'unavailable'; reason: string; retry: () => void };

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** What Paul's agents ask of him, most pressing first, as the factory reads it. */
export function useToDo(): ToDoList {
    const [list, setList] = useState<ToDoList>({ status: 'loading' });
    const read = useCallback(() => {
        setList({ status: 'loading' });
        listToDo().then(
            toDo => setList({ status: 'listed', toDo }),
            (e: unknown) => setList({ status: 'unavailable', reason: messageOf(e), retry: read })
        );
    }, []);
    useEffect(read, [read]);
    return list;
}

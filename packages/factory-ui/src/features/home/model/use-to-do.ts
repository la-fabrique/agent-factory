import { useEffect, useState } from 'react';
import { listToDo, type ToDo } from '../../../shared/api/factory.ts';

export type ToDoList = { status: 'loading' } | { status: 'listed'; toDo: ToDo[] } | { status: 'unavailable'; reason: string };

/** What Paul's agents ask of him, most pressing first, as the factory reads it. */
export function useToDo(): ToDoList {
    const [list, setList] = useState<ToDoList>({ status: 'loading' });
    useEffect(() => {
        let cancelled = false;
        void listToDo().then(
            toDo => !cancelled && setList({ status: 'listed', toDo }),
            (e: unknown) => !cancelled && setList({ status: 'unavailable', reason: e instanceof Error ? e.message : String(e) })
        );
        return () => {
            cancelled = true;
        };
    }, []);
    return list;
}

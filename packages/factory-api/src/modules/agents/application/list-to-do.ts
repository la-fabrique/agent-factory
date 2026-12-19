import { type ToDo, toDoOf } from '../domain/to-do.ts';
import type { ListAgents } from './list-agents.ts';

export class ListToDo {
    private readonly listAgents: ListAgents;
    private readonly evaluatorAttached: boolean;

    constructor(listAgents: ListAgents, evaluatorAttached: boolean) {
        this.listAgents = listAgents;
        this.evaluatorAttached = evaluatorAttached;
    }

    // Without an evaluator, a draft has no examples to be checked on: nothing asks it.
    async execute(): Promise<ToDo[]> {
        const toDo = toDoOf(await this.listAgents.execute());
        return this.evaluatorAttached ? toDo : toDo.filter(item => item.action !== 'check');
    }
}

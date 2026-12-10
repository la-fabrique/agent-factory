import { type ToDo, toDoOf } from '../domain/to-do.ts';
import type { ListAgents } from './list-agents.ts';

export class ListToDo {
    private readonly listAgents: ListAgents;

    constructor(listAgents: ListAgents) {
        this.listAgents = listAgents;
    }

    async execute(): Promise<ToDo[]> {
        return toDoOf(await this.listAgents.execute());
    }
}

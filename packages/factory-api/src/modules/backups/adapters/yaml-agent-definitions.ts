import { parseDocument } from 'yaml';
import type { AgentDefinitions } from '../application/ports.ts';

export class YamlAgentDefinitions implements AgentDefinitions {
    declaresAgents(text: string): boolean {
        // Merge keys `<<` are applied as Docker Agent does.
        const document = parseDocument(text, { merge: true });
        if (document.errors.length > 0) return false;
        const declared: unknown = document.toJS();
        return typeof declared === 'object' && declared !== null && 'agents' in declared && typeof declared.agents === 'object' && declared.agents !== null;
    }
}

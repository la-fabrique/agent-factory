import type { Scenario } from './replies.ts';

// Paul asks to load an agent he keeps in his git repository: the assistant reads its folder, then loads what it read.
const PAUL_REPOSITORY = 'https://git.dev.internal/paul/agents.git';
const load = (folder: string, { address = PAUL_REPOSITORY, branch }: { address?: string; branch?: string } = {}): Scenario => ({
    turns: {
        0: [
            { tool: 'read_agent_folder', input: branch === undefined ? { address, folder } : { address, folder, branch } },
            { loading: true },
            { loadingReport: "Voici le résultat du chargement de l'agent." }
        ]
    }
});

export const LOADINGS: Record<string, Scenario> = {
    'load-support-rh': load('support-rh'),
    'load-agents-support-rh': load('agents/support-rh'),
    'load-suivi-paie': load('suivi-paie'),
    'load-support-rh-from-rtt': load('support-rh', { branch: 'rtt' }),
    'load-over-http': load('support-rh', { address: PAUL_REPOSITORY.replace('https:', 'http:') }),
    'load-from-the-disk': load('support-rh', { address: '/home/paul/agents.git' }),
    'load-from-no-repository': load('support-rh', { address: PAUL_REPOSITORY.replace('agents', 'no-such-repository') }),
    'load-without-a-folder': { turns: { 0: [{ text: "Quel est le chemin du dossier de l'agent, depuis la racine du dépôt ?" }] } }
};

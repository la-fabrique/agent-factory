import type { ComponentType } from 'react';
import { AgentsPage } from '../features/agents/index.ts';
import { EvaluationPage } from '../features/evaluation/index.ts';
import { EvaluationsPage } from '../features/evaluations/index.ts';
import { ExamplePage } from '../features/example/index.ts';

export type Page = { titleKey: 'agents.title' | 'evaluations.title' | 'evaluation.crumb' | 'example.crumb'; Component: ComponentType };

const AGENTS: Page = { titleKey: 'agents.title', Component: AgentsPage };
const ROUTES: [RegExp, Page][] = [
    [/^\/agents\/[^/]+$/, { titleKey: 'evaluations.title', Component: EvaluationsPage }],
    [/^\/agents\/[^/]+\/evaluations\/[^/]+$/, { titleKey: 'evaluation.crumb', Component: EvaluationPage }],
    [/^\/agents\/[^/]+\/examples\/[^/]+$/, { titleKey: 'example.crumb', Component: ExamplePage }]
];

/** An unknown address shows the agents. */
export const pageAt = (path: string): Page => ROUTES.find(([address]) => address.test(path))?.[1] ?? AGENTS;

/** The agent the address names, for the breadcrumb; undefined on the list of agents. */
export const agentAt = (path: string): string | undefined => {
    const agent = /^\/agents\/([^/]+)/.exec(path)?.[1];
    return agent === undefined ? undefined : decodeURIComponent(agent);
};

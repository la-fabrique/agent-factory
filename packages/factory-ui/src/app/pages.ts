import type { ComponentType } from 'react';
import { AgentsPage } from '../features/agents/index.ts';
import { CompanyToolPage } from '../features/company-tool/index.ts';
import { EvaluationPage } from '../features/evaluation/index.ts';
import { HomePage } from '../features/home/index.ts';
import { McpServersPage } from '../features/mcp-servers/index.ts';
import { WorkspacePage } from '../features/workspace/index.ts';

export type Page = { path: string; titleKey: 'home.title' | 'agents.title' | 'tools.title' | 'workspace.title' | 'evaluation.title'; Component: ComponentType };

export const PAGES: Page[] = [
    { path: '/', titleKey: 'home.title', Component: HomePage },
    { path: '/agents', titleKey: 'agents.title', Component: AgentsPage },
    { path: '/mcp-servers', titleKey: 'tools.title', Component: McpServersPage }
];

// Under the agents in the menu: an agent's workspace is reached from the agent registry.
const WORKSPACE_PAGE: Page = { path: '/agents', titleKey: 'workspace.title', Component: WorkspacePage };
const WORKSPACE_ADDRESS = /^\/agents\/[^/]+$/;
const EVALUATION_PAGE: Page = { path: '/agents', titleKey: 'evaluation.title', Component: EvaluationPage };
const EVALUATION_ADDRESS = /^\/agents\/[^/]+\/evaluation$/;
// Under the tools in the menu: a tool's page is reached from the tool registry.
const TOOL_PAGE: Page = { path: '/mcp-servers', titleKey: 'tools.title', Component: CompanyToolPage };
const TOOL_ADDRESS = /^\/tools\/[^/]+$/;

/** An unknown address shows the home page. */
export function pageAt(path: string): Page {
    if (WORKSPACE_ADDRESS.test(path)) return WORKSPACE_PAGE;
    if (EVALUATION_ADDRESS.test(path)) return EVALUATION_PAGE;
    if (TOOL_ADDRESS.test(path)) return TOOL_PAGE;
    return PAGES.find(page => page.path === path) ?? (PAGES[0] as Page);
}

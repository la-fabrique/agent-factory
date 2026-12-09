import type { ComponentType } from 'react';
import { AgentsPage } from '../features/agents/index.ts';
import { HomePage } from '../features/home/index.ts';
import { McpServersPage } from '../features/mcp-servers/index.ts';
import { WorkspacePage } from '../features/workspace/index.ts';

export type Page = { path: string; titleKey: 'home.title' | 'agents.title' | 'tools.title' | 'workspace.title'; Component: ComponentType };

export const PAGES: Page[] = [
    { path: '/', titleKey: 'home.title', Component: HomePage },
    { path: '/agents', titleKey: 'agents.title', Component: AgentsPage },
    { path: '/mcp-servers', titleKey: 'tools.title', Component: McpServersPage }
];

// Under the agents in the menu: an agent's workspace is reached from the agent registry.
const WORKSPACE_PAGE: Page = { path: '/agents', titleKey: 'workspace.title', Component: WorkspacePage };
const WORKSPACE_ADDRESS = /^\/agents\/[^/]+$/;

/** An unknown address shows the home page. */
export function pageAt(path: string): Page {
    if (WORKSPACE_ADDRESS.test(path)) return WORKSPACE_PAGE;
    return PAGES.find(page => page.path === path) ?? (PAGES[0] as Page);
}

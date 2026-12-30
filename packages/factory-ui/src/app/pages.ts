import type { ComponentType } from 'react';
import { AgentsPage, NEW_AGENT_LINK, NewAgentPage } from '../features/agents/index.ts';
import { BackupRepositoriesPage } from '../features/backups/index.ts';
import { CompanyToolPage } from '../features/company-tool/index.ts';
import { EvaluationPage } from '../features/evaluation/index.ts';
import { HomePage } from '../features/home/index.ts';
import { McpServersPage } from '../features/mcp-servers/index.ts';
import { ToolRequestsPage } from '../features/tool-requests/index.ts';
import { WorkspacePage } from '../features/workspace/index.ts';
import { type Access, opensWholeFactory } from '../shared/model/session.tsx';
import { ReservedPage } from './reserved-page.tsx';

export type Page = {
    path: string;
    titleKey:
        | 'home.title'
        | 'agents.title'
        | 'newAgent.title'
        | 'tools.title'
        | 'backupRepositories.title'
        | 'workspace.title'
        | 'evaluation.title'
        | 'toolRequests.title'
        | 'reserved.title';
    Component: ComponentType;
    /** For the pages of one agent: the agent named by the address, shown in the breadcrumb. */
    agentOf?: (path: string) => string;
};

const HOME_PAGE: Page = { path: '/', titleKey: 'home.title', Component: HomePage };
const PAGES: Page[] = [
    HOME_PAGE,
    { path: '/agents', titleKey: 'agents.title', Component: AgentsPage },
    { path: '/mcp-servers', titleKey: 'tools.title', Component: McpServersPage }
];
// Reached by the button that creates an agent and by its menu entry, not listed with the pages.
export const NEW_AGENT_PAGE: Page = { path: NEW_AGENT_LINK, titleKey: 'newAgent.title', Component: NewAgentPage };
const BACKUP_REPOSITORIES_PAGE: Page = { path: '/backup-repositories', titleKey: 'backupRepositories.title', Component: BackupRepositoriesPage };

/** The pages a person reaches at their own address; none without the whole factory. */
export function pagesOf(access: Access): Page[] {
    if (!opensWholeFactory(access)) return [];
    return access === 'administration' ? [...PAGES, BACKUP_REPOSITORIES_PAGE] : PAGES;
}

// /agents/<name> and /agents/<name>/evaluation.
const agentOf = (path: string) => decodeURIComponent(path.split('/')[2] ?? '');

// Under the agents in the menu: an agent's workspace is reached from the agent registry.
const WORKSPACE_PAGE: Page = { path: '/agents', titleKey: 'workspace.title', Component: WorkspacePage, agentOf };
const WORKSPACE_ADDRESS = /^\/agents\/[^/]+$/;
const EVALUATION_PAGE: Page = { path: '/agents', titleKey: 'evaluation.title', Component: EvaluationPage, agentOf };
const EVALUATION_ADDRESS = /^\/agents\/[^/]+\/evaluation$/;
// Under the tools in the menu: a tool's page is reached from the tool registry.
const TOOL_PAGE: Page = { path: '/mcp-servers', titleKey: 'tools.title', Component: CompanyToolPage };
const TOOL_ADDRESS = /^\/tools\/[^/]+$/;

const TOOL_REQUESTS_PAGE: Page = { path: '/', titleKey: 'toolRequests.title', Component: ToolRequestsPage };
const RESERVED_PAGE: Page = { path: '/', titleKey: 'reserved.title', Component: ReservedPage };

/** An unknown address shows the home page; a person without the whole factory gets their one page at any address. */
export function pageAt(path: string, access: Access): Page {
    if (access === 'tool-requests') return TOOL_REQUESTS_PAGE;
    if (access === 'none') return RESERVED_PAGE;
    if (WORKSPACE_ADDRESS.test(path)) return WORKSPACE_PAGE;
    if (EVALUATION_ADDRESS.test(path)) return EVALUATION_PAGE;
    if (TOOL_ADDRESS.test(path)) return TOOL_PAGE;
    if (path === NEW_AGENT_PAGE.path) return NEW_AGENT_PAGE;
    return pagesOf(access).find(page => page.path === path) ?? HOME_PAGE;
}

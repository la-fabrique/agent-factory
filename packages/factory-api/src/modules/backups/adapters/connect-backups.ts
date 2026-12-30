import type { Pool } from 'pg';
import type { VaultAccess } from '../../../shared/vault-access.ts';
import { BackUpAgent } from '../application/back-up-agent.ts';
import { ConfigureBackupRepositories } from '../application/configure-backup-repositories.ts';
import { LoadAgent } from '../application/load-agent.ts';
import type { DefinitionCheck, NewAgents, WorkspaceFiles } from '../application/ports.ts';
import { GitHubHost } from './github-host.ts';
import { OpenBaoRepositoryAccess } from './openbao-repository-access.ts';
import { PostgresBackupRepositories } from './postgres-backup-repositories.ts';
import { YamlAgentDefinitions } from './yaml-agent-definitions.ts';

type BackupsConfig = {
    database: Pool;
    vault: VaultAccess;
    workspaces: WorkspaceFiles & { createWith: NewAgents['create'] };
    check: DefinitionCheck;
    gitHostTimeoutMs: number;
};

/** The use cases of the configured repositories, on the real database, vault and git hosts. */
export function connectBackups({ database, vault, workspaces, check, gitHostTimeoutMs }: BackupsConfig): {
    configureBackupRepositories: ConfigureBackupRepositories;
    backUpAgent: BackUpAgent;
    loadAgent: LoadAgent;
} {
    const repositories = new PostgresBackupRepositories(database);
    const access = new OpenBaoRepositoryAccess(vault);
    const hosts = { github: new GitHubHost(gitHostTimeoutMs) };
    return {
        configureBackupRepositories: new ConfigureBackupRepositories(repositories),
        backUpAgent: new BackUpAgent({
            repositories,
            access,
            hosts,
            workspaces,
            definitions: new YamlAgentDefinitions()
        }),
        loadAgent: new LoadAgent({ repositories, access, hosts, check, agents: { create: (name, files) => workspaces.createWith(name, files) } })
    };
}

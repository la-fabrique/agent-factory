import type { Pool } from 'pg';
import type { VaultAccess } from '../../../shared/vault-access.ts';
import { BackUpAgent } from '../application/back-up-agent.ts';
import { ConfigureBackupRepositories } from '../application/configure-backup-repositories.ts';
import type { WorkspaceFiles } from '../application/ports.ts';
import { GitHubHost } from './github-host.ts';
import { OpenBaoRepositoryAccess } from './openbao-repository-access.ts';
import { PostgresBackupRepositories } from './postgres-backup-repositories.ts';
import { YamlAgentDefinitions } from './yaml-agent-definitions.ts';

type BackupsConfig = { database: Pool; vault: VaultAccess; workspaces: WorkspaceFiles; gitHostTimeoutMs: number };

/** The use cases of the backups, on the real database, vault and git hosts. */
export function connectBackups({ database, vault, workspaces, gitHostTimeoutMs }: BackupsConfig): {
    configureBackupRepositories: ConfigureBackupRepositories;
    backUpAgent: BackUpAgent;
} {
    const repositories = new PostgresBackupRepositories(database);
    return {
        configureBackupRepositories: new ConfigureBackupRepositories(repositories),
        backUpAgent: new BackUpAgent({
            repositories,
            access: new OpenBaoRepositoryAccess(vault),
            hosts: { github: new GitHubHost(gitHostTimeoutMs) },
            workspaces,
            definitions: new YamlAgentDefinitions()
        })
    };
}

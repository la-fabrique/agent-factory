import { callVault, type VaultAccess } from '../../../shared/vault-access.ts';
import type { CompanyToolAccess } from '../application/ports.ts';

// The subkeys endpoint of a version 2 key/value mount gives the names of an entry's keys with null values: the factory
// learns which access the IT entered without ever receiving it.
export class OpenBaoCompanyToolAccess implements CompanyToolAccess {
    private readonly vault: VaultAccess;

    constructor(vault: VaultAccess) {
        this.vault = vault;
    }

    async enteredVariablesOf(tool: string): Promise<string[]> {
        const response = await callVault(this.vault, `subkeys/${encodeURIComponent(tool)}?depth=1`);
        if (response === undefined) throw new Error('vault unreachable');
        if (response.status === 404) return [];
        if (!response.ok) throw new Error(`vault unavailable (HTTP ${response.status})`);
        const body = (await response.json()) as { data?: { subkeys?: Record<string, unknown> } };
        return Object.keys(body.data?.subkeys ?? {});
    }
}

import type { CompanyToolAccess } from '../application/ports.ts';

export type VaultAccess = { url: URL; token: string; mount: string };

// The subkeys endpoint of a version 2 key/value mount gives the names of an entry's keys with null values: the factory
// learns which access the IT entered without ever receiving it.
export class OpenBaoCompanyToolAccess implements CompanyToolAccess {
    private readonly vault: VaultAccess;

    constructor(vault: VaultAccess) {
        this.vault = vault;
    }

    async enteredVariablesOf(tool: string): Promise<string[]> {
        const url = new URL(`v1/${this.vault.mount}/subkeys/${encodeURIComponent(tool)}?depth=1`, this.vault.url);
        const response = await fetch(url, { headers: { 'X-Vault-Token': this.vault.token } }).catch(() => undefined);
        if (response === undefined) throw new Error('coffre-fort injoignable');
        if (response.status === 404) return [];
        if (!response.ok) throw new Error(`coffre-fort indisponible (HTTP ${response.status})`);
        const body = (await response.json()) as { data?: { subkeys?: Record<string, unknown> } };
        return Object.keys(body.data?.subkeys ?? {});
    }
}

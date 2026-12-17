import type { ToolAccessStore } from '../application/ports.ts';
import type { ToolAccess } from '../domain/evaluation.ts';

export type VaultAccess = { url: URL; token: string; mount: string };

// The latest version the IT entered, at <mount>/data/<tool> of a version 2 key/value mount: one field per variable.
export class OpenBaoToolAccess implements ToolAccessStore {
    private readonly vault: VaultAccess;

    constructor(vault: VaultAccess) {
        this.vault = vault;
    }

    async accessOf(tool: string): Promise<ToolAccess> {
        const url = new URL(`v1/${this.vault.mount}/data/${encodeURIComponent(tool)}`, this.vault.url);
        const response = await fetch(url, { headers: { 'X-Vault-Token': this.vault.token } }).catch(() => undefined);
        if (response === undefined) throw new Error('the vault is unreachable');
        const body = (await response.json().catch(() => ({}))) as { errors?: string[]; data?: { data?: Record<string, unknown> } | null };
        // OpenBao also answers 404 for a missing mount, and then names the missing route.
        if (response.status === 404 && (body.errors ?? []).length === 0) return {};
        if (!response.ok) throw new Error(`the vault cannot read the access of the tool ${tool} (HTTP ${response.status})`);
        return valuesOf(tool, body.data?.data ?? {});
    }
}

function valuesOf(tool: string, fields: Record<string, unknown>): ToolAccess {
    const access: ToolAccess = {};
    for (const [variable, value] of Object.entries(fields)) {
        if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') {
            throw new Error(`the field ${variable} of the access of the tool ${tool} is not a text, a number or a boolean`);
        }
        access[variable] = String(value);
    }
    return access;
}

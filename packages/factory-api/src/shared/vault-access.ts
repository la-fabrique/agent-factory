/** How the factory reaches one mount of the vault. */
export type VaultAccess = { url: URL; token: string; mount: string };

/** undefined when the vault cannot be reached, or did not answer within timeoutMs when one is given. */
export function callVault(access: VaultAccess, path: string, timeoutMs?: number): Promise<Response | undefined> {
    const signal = timeoutMs === undefined ? undefined : AbortSignal.timeout(timeoutMs);
    return fetch(new URL(`v1/${access.mount}/${path}`, access.url), { headers: { 'X-Vault-Token': access.token }, signal }).catch(() => undefined);
}

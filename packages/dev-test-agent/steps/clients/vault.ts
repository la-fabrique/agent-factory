// The company's vault, where a person enters the access of a company system with a role of their own.
import { itTokenFor } from './oidc.ts';

const vaultUrl = process.env.VAULT_URL ?? 'http://localhost:8200';

type AccessMount = {
    enter: (name: string, values: Record<string, string>) => Promise<void>;
    remove: (name: string) => Promise<void>;
    /** Removes what was entered since the last call, so that no scenario leaves an access to the next one. */
    removeEntered: () => Promise<void>;
};

type Keeper = { mount: string; role: string; person: string };

/** The part of the vault a person keeps the access in. */
export function accessMount(keeper: Keeper): AccessMount {
    const call = async (method: string, path: string, body?: string): Promise<Response> =>
        fetch(`${vaultUrl}/v1/${keeper.mount}/${path}`, {
            method,
            headers: { 'x-vault-token': await vaultTokenOf(keeper), ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
            ...(body === undefined ? {} : { body })
        });
    const entered = new Set<string>();
    const mount: AccessMount = {
        async enter(name, values) {
            entered.add(name);
            const response = await call('POST', `data/${encodeURIComponent(name)}`, JSON.stringify({ data: values }));
            if (!response.ok) throw new Error(`vault: access of ${name} not entered: HTTP ${response.status} ${await response.text()}`);
        },
        async remove(name) {
            const response = await call('DELETE', `metadata/${encodeURIComponent(name)}`);
            if (!response.ok && response.status !== 404) throw new Error(`vault: access of ${name} not removed: HTTP ${response.status}`);
            entered.delete(name);
        },
        async removeEntered() {
            for (const name of entered) await mount.remove(name);
        }
    };
    return mount;
}

// The vault gives the person a short-lived token of its own against their Keycloak token: one sign-in per call, as the
// scenarios make few of them.
async function vaultTokenOf({ role, person }: Keeper): Promise<string> {
    const response = await fetch(`${vaultUrl}/v1/auth/jwt/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ role, jwt: await itTokenFor(person, 'openbao') })
    });
    const token = response.ok ? ((await response.json()) as { auth?: { client_token?: string } }).auth?.client_token : undefined;
    if (token === undefined) throw new Error(`vault: sign-in of ${person} as ${role} refused: HTTP ${response.status}`);
    return token;
}

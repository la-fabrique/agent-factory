// Alice, who maintains the platform: she enters the access of a repository in the vault, then configures the repository
// on her page of the factory.
import { expect, type Page } from '@playwright/test';
import { createRepository, repositoryAddress } from './git-host.ts';
import { signIn } from './sign-in.ts';

const ALICE = 'alice';
const oidcIssuer = process.env.OIDC_ISSUER ?? 'http://keycloak.chat.local:8180/realms/agents';
const vaultUrl = process.env.VAULT_URL ?? 'http://localhost:8200';

export class PlatformAdministrator {
    private readonly page: Page;
    private isSignedIn = false;

    constructor(page: Page) {
        this.page = page;
    }

    async configuresRepository(name: string): Promise<void> {
        const token = `access-token-of-${name}`;
        await createRepository(name, token);
        await enterAccess(name, { token, address: repositoryAddress(name) });
        await this.opensTheRepositories();
        await this.page.getByLabel('Name', { exact: true }).fill(name);
        await this.page.getByLabel('Address', { exact: true }).fill(repositoryAddress(name));
        await this.page.getByRole('button', { name: 'Configure', exact: true }).click();
        await expect(this.repositories().and(this.page.locator(`[data-backup-repository="${name}"]`))).toBeVisible();
    }

    async withdrawsEveryRepository(): Promise<void> {
        await this.opensTheRepositories();
        await expect(this.repositories().first()).toBeVisible();
        for (let left = await this.repositories().count(); left > 0; left--) {
            await this.repositories().first().getByRole('button').click();
            await expect(this.repositories()).toHaveCount(left - 1);
        }
    }

    private repositories() {
        return this.page.locator('[data-backup-repository]');
    }

    private async opensTheRepositories(): Promise<void> {
        if (!this.isSignedIn) await signIn(this.page, ALICE, '/');
        this.isSignedIn = true;
        await this.page.getByRole('link', { name: 'Backup repositories' }).first().click();
        await expect(this.page.getByRole('heading', { name: 'Backup repositories' })).toBeVisible();
    }
}

async function enterAccess(repository: string, access: { token: string; address: string }): Promise<void> {
    const response = await fetch(`${vaultUrl}/v1/backup-repositories/data/${repository}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-vault-token': await vaultToken() },
        body: JSON.stringify({ data: access })
    });
    if (!response.ok) throw new Error(`vault: access of ${repository} not entered: HTTP ${response.status} ${await response.text()}`);
}

// The vault takes the token a person gets from the company's command line, and gives one of its own.
async function vaultToken(): Promise<string> {
    const signedIn = await fetch(`${oidcIssuer}/protocol/openid-connect/token`, {
        method: 'POST',
        body: new URLSearchParams({ grant_type: 'password', client_id: 'company-tools-cli', username: ALICE, password: ALICE, scope: 'openbao' })
    });
    const { access_token: jwt } = (await signedIn.json()) as { access_token?: string };
    const response = await fetch(`${vaultUrl}/v1/auth/jwt/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ role: 'platform-admin', jwt })
    });
    const token = ((await response.json()) as { auth?: { client_token?: string } }).auth?.client_token;
    if (token === undefined) throw new Error(`vault: sign-in of ${ALICE} refused: HTTP ${response.status}`);
    return token;
}

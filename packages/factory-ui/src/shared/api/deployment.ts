/**
 * What the deployment gives the web app: the identity server it signs in with, and the addresses of the other apps
 * (an empty one leaves its link out).
 */
export type DeploymentConfig = { oidcAuthority: string; oidcClientId: string; evaluatorUrl?: string };

let config: Promise<DeploymentConfig> | undefined;

async function load(): Promise<DeploymentConfig> {
    const response = await fetch('/config.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error(`/config.json: HTTP ${response.status}`);
    const { oidcAuthority, oidcClientId, evaluatorUrl } = (await response.json()) as Partial<DeploymentConfig>;
    // A container started without OIDC_AUTHORITY serves the placeholder of its template, not an address.
    if (!oidcAuthority || !URL.canParse(oidcAuthority)) throw new Error('/config.json: oidcAuthority is not a URL');
    if (!oidcClientId) throw new Error('/config.json: oidcClientId is missing');
    return { oidcAuthority, oidcClientId, ...(evaluatorUrl ? { evaluatorUrl } : {}) };
}

// Served beside the page, without a token: it holds no secret. Read once, for the sign-in and for the menu.
export function readDeploymentConfig(): Promise<DeploymentConfig> {
    config ??= load();
    return config;
}

/** The addresses the deployment gives the web app; an empty one leaves its link out. */
export type DeploymentConfig = { evaluatorUrl?: string };

// Served beside the page, without a token: it holds addresses only.
export async function readDeploymentConfig(): Promise<DeploymentConfig> {
    const response = await fetch('/config.json');
    if (!response.ok) return {};
    const { evaluatorUrl } = (await response.json()) as DeploymentConfig;
    return evaluatorUrl ? { evaluatorUrl } : {};
}

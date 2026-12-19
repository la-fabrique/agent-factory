import { Given } from './fixtures.ts';

// Same definition and phrases as the API scenarios in packages/dev-test-agent, copied: a package does not import
// another package.
export const SUPPORT_RH_YAML = `agents:
  root:
    model: haiku
    description: Répond aux salariés sur les congés
    instruction: |
      Tu réponds aux questions des salariés sur les congés, à partir du règlement de l'entreprise.
    toolsets:
      - type: shell
      - type: mcp
        allow_private_ips: true
        remote:
          url: http://rh-documents.dev.internal/mcp
          transport_type: streamable
models:
  haiku:
    provider: anthropic
    model: claude-haiku-5-5
`;

// What the assistant writes when Paul changes the HR support agent: it must cite the article of the regulation.
export const REVISED_SUPPORT_RH_YAML = SUPPORT_RH_YAML.replace("règlement de l'entreprise.", "règlement de l'entreprise, en citant l'article.");

Given('the HR support agent is ready', async ({ stack }) => {
    await stack.submitAgentDefinition('support-rh', SUPPORT_RH_YAML);
    await stack.declareAgentReady('support-rh');
});

Given('the agent "{word}" is ready', async ({ stack }, agent: string) => {
    await stack.submitAgentDefinition(agent, SUPPORT_RH_YAML);
    await stack.declareAgentReady(agent);
});

Given('the HR support agent is published', async ({ stack }) => {
    await stack.submitAgentDefinition('support-rh', SUPPORT_RH_YAML);
    await stack.declareAgentReady('support-rh');
    await stack.publishAgent('support-rh');
});

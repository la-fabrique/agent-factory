import type { AgentRegistryAccess } from '../src/shared/agent-registry-access.ts';

export const REGISTRY_TOKEN = 'publisher-token';

export const access = (url: URL): AgentRegistryAccess => ({ url, token: async () => REGISTRY_TOKEN });

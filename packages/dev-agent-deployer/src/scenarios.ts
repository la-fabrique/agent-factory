/** Why every new version fails to start in this scenario; without it, each one starts. */
export type Scenario = { startFailure?: string };

export const DEFAULT_SCENARIO = 'dev';

export const SCENARIOS: Record<string, Scenario> = {
    dev: {},
    'agents-do-not-start': { startFailure: "the agent's container stopped while starting" }
};

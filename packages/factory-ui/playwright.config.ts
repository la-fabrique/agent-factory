import { defineConfig } from '@playwright/test';
import { cucumberReporter, defineBddConfig } from 'playwright-bdd';

// The message report is the browser evidence that npm run spec:status reads.
const testDir = defineBddConfig({
    featuresRoot: '../../design',
    // Talking to the assistant happens in the chat (Agent Chat, another repository): no browser proof here.
    features: [
        '../../design/epics/browse-the-factory/*.feature',
        '../../design/epics/prepare-an-agent/*.feature',
        '../../design/epics/keep-the-agent-workspace/*.feature',
        '../../design/epics/check-each-step-of-the-build/*.feature',
        '../../design/epics/follow-the-tool-requests/*.feature',
        '../../design/epics/wait-for-a-requested-tool/*.feature',
        '../../design/epics/delete-an-agent/*.feature',
        '../../design/epics/evaluate-an-agent/*.feature',
        '../../design/epics/use-the-tools-of-the-team/*.feature',
        '../../design/epics/take-the-result-of-an-evaluator/*.feature',
        '../../design/epics/give-skills-to-an-agent/*.feature',
        '../../design/epics/ask-for-an-agent-from-a-repository/*.feature',
        '../../design/epics/back-up-an-agent-to-a-repository/*.feature'
    ],
    steps: 'e2e/steps/**/*.ts',
    // 'the agent "x" is ready' prepares the agent as a Given and checks it as a Then.
    matchKeywords: true,
    // "Paul tells the assistant that the agent is ready" happens in the chat (Agent Chat, another repository).
    missingSteps: 'skip-scenario',
    tags: '@e2e and not @todo'
});

const baseURL = process.env.FACTORY_UI_URL ?? 'http://localhost:8081';

export default defineConfig({
    testDir,
    // The LLM mock plays only one script at a time.
    workers: 1,
    timeout: 60_000,
    use: {
        baseURL,
        locale: 'en-US',
        trace: 'retain-on-failure',
        // PKCE needs Web Crypto, which the browser grants only to a secure origin: the e2e container reaches the UI over
        // plain HTTP under its service name, not localhost. Only full Chromium honours the flag below: the default
        // headless shell ignores it.
        channel: 'chromium',
        launchOptions: { args: [`--unsafely-treat-insecure-origin-as-secure=${new URL(baseURL).origin}`] }
    },
    reporter: [['list'], cucumberReporter('message', { outputFile: 'playwright-report/epics.ndjson' })]
});

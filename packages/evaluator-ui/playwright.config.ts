import { defineConfig } from '@playwright/test';
import { cucumberReporter, defineBddConfig } from 'playwright-bdd';

// The message report is the browser evidence that npm run spec:status reads.
const testDir = defineBddConfig({
    featuresRoot: '../../design',
    features: ['../../design/epics/browse-the-evaluations/*.feature'],
    steps: 'e2e/steps/**/*.ts',
    matchKeywords: true,
    missingSteps: 'skip-scenario',
    tags: '@e2e and not @todo'
});

const baseURL = process.env.EVALUATOR_UI_URL ?? 'http://localhost:8087';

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
        // plain HTTP under its service name, not localhost. Only full Chromium honours the flag below.
        channel: 'chromium',
        launchOptions: { args: [`--unsafely-treat-insecure-origin-as-secure=${new URL(baseURL).origin}`] }
    },
    reporter: [['list'], cucumberReporter('message', { outputFile: 'playwright-report/epics.ndjson' })]
});

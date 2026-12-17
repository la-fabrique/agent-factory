// In the container, the epics are mounted read-only and located by EPICS_DIR (compose.yml).
const epics = process.env.EPICS_DIR ?? '../../design/epics';
const sources = {
    paths: [
        `${epics}/describe-an-agent/*.feature`,
        `${epics}/publish-an-agent/*.feature`,
        `${epics}/browse-the-factory/*.feature`,
        `${epics}/prepare-an-agent/*.feature`,
        `${epics}/keep-the-agent-workspace/*.feature`,
        `${epics}/check-each-step-of-the-build/*.feature`,
        `${epics}/follow-the-tool-requests/*.feature`,
        `${epics}/wait-for-a-requested-tool/*.feature`,
        `${epics}/request-a-missing-tool/*.feature`,
        `${epics}/delete-an-agent/*.feature`,
        `${epics}/choose-who-uses-an-agent/*.feature`,
        `${epics}/evaluate-an-agent/*.feature`,
        `${epics}/run-the-published-agents/*.feature`,
        `${epics}/check-an-agent-on-examples/*.feature`,
        `${epics}/offer-the-tools-of-the-team/*.feature`,
        `${epics}/use-the-tools-of-the-team/*.feature`,
        `${epics}/give-their-access-to-the-tools-of-a-published-agent/*.feature`,
        `${epics}/evaluate-with-the-access-of-the-tools/*.feature`,
        `${epics}/take-the-result-of-an-evaluator/*.feature`,
        `${epics}/evaluate-an-agent-on-its-examples/*.feature`,
        `${epics}/browse-the-evaluations/*.feature`
    ],
    import: ['steps/**/*.ts']
};
// @todo scenarios are written but not implemented yet. reports/rerun.txt feeds npm run stack:verify:failed.
const run = {
    ...sources,
    tags: 'not @todo',
    formatOptions: { snippetInterface: 'async-await' }
};
// @slow scenarios wait for time to pass (expiry, window, absence of notice): they are kept out of the full run.
const withoutSlow = `${run.tags} and not @slow`;
const reports = dir => ['pretty', `html:${dir}/cucumber.html`, `junit:${dir}/cucumber.xml`, `message:${dir}/cucumber.ndjson`, 'rerun:reports/rerun.txt'];

// Its message report (ndjson) feeds the epics progress (npm run spec:status).
export default { ...run, tags: withoutSlow, format: reports('reports') };

// Separate reports, merged by spec:status with those of the full run.
export const slow = { ...run, tags: `${run.tags} and @slow`, format: reports('reports/slow') };

// Separate reports, so that spec:status does not turn to ⚪ the scenarios a targeted run did not play.
export const partial = { ...run, paths: [], format: reports('reports/partial') };

// Separate reports, ignored by spec:status: the real LLM skips the scenarios that force its replies.
export const realLlm = { ...run, paths: [], format: reports('reports/real-llm') };

// Dry run without the stack (npm run spec:html): must not overwrite the reports of the real run.
export const specs = {
    ...sources,
    dryRun: true,
    format: ['html:reports/specs.html', 'summary']
};

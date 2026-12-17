import { Loading } from 'core-ui/Feedback';
import { PageBody } from 'core-ui/PageBody';
import { PageHeading } from 'core-ui/PageHeading';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from 'core-ui/primitives/table';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { type ExampleHistory, readExample } from '../../../shared/api/evaluator.ts';
import { dateOf } from '../../../shared/model/format.ts';
import { evaluationLinkOf } from '../../../shared/model/links.ts';
import { useLoaded } from '../../../shared/model/use-loaded.ts';
import { ResultBadge } from '../../../shared/ui/result-badge.tsx';
import { Unavailable } from '../../../shared/ui/unavailable.tsx';
import { exampleOf } from '../model/example-of.ts';

// One example across the evaluations: whether the agent gets better from one to the next.
export function ExamplePage() {
    const { t } = useTranslation();
    const { agent, question } = exampleOf(window.location);
    const loaded = useLoaded(useCallback(() => readExample(agent, question), [agent, question]));
    return (
        <PageBody>
            <PageHeading title={question} lead={t('example.lead', { name: agent })} />
            {loaded.status === 'loading' && <Loading>{t('session.loading')}</Loading>}
            {loaded.status === 'unavailable' && <Unavailable title={t('example.unavailable')} reason={loaded.reason} onRetry={loaded.retry} />}
            {loaded.status === 'loaded' && <Outcomes agent={agent} example={loaded.value} />}
        </PageBody>
    );
}

function Outcomes({ agent, example }: { agent: string; example: ExampleHistory }) {
    const { t, i18n } = useTranslation();
    return (
        <>
            <p data-role="expected">{t('example.mustSay', { expected: example.expected })}</p>
            <Table aria-label={t('example.outcomes')}>
                <TableHeader>
                    <TableRow>
                        <TableHead>{t('evaluations.at')}</TableHead>
                        <TableHead>{t('example.result')}</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {example.outcomes.map(outcome => (
                        <TableRow key={outcome.evaluation} data-evaluation={outcome.evaluation}>
                            <TableCell className="font-medium">
                                <a className="underline-offset-4 hover:underline" href={evaluationLinkOf(agent, outcome.evaluation)}>
                                    {dateOf(outcome.at, i18n.language)}
                                </a>
                            </TableCell>
                            <TableCell>
                                <ResultBadge passed={outcome.passed} reason={outcome.reason} />
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </>
    );
}

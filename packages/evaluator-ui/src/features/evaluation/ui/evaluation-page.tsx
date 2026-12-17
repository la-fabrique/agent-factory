import { Loading } from 'core-ui/Feedback';
import { PageBody } from 'core-ui/PageBody';
import { PageHeading } from 'core-ui/PageHeading';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from 'core-ui/primitives/table';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { type EvaluationRecord, readEvaluation } from '../../../shared/api/evaluator.ts';
import { dateOf } from '../../../shared/model/format.ts';
import { exampleLinkOf } from '../../../shared/model/links.ts';
import { useLoaded } from '../../../shared/model/use-loaded.ts';
import { ResultBadge } from '../../../shared/ui/result-badge.tsx';
import { Unavailable } from '../../../shared/ui/unavailable.tsx';
import { evaluationOf } from '../model/evaluation-of.ts';

// One evaluation: each example, whether it passes, and why it fails.
export function EvaluationPage() {
    const { t } = useTranslation();
    const { agent, id } = evaluationOf(window.location);
    const loaded = useLoaded(useCallback(() => readEvaluation(agent, id), [agent, id]));
    return (
        <PageBody>
            {loaded.status === 'loading' && <Loading>{t('session.loading')}</Loading>}
            {loaded.status === 'unavailable' && <Unavailable title={t('evaluation.unavailable')} reason={loaded.reason} onRetry={loaded.retry} />}
            {loaded.status === 'loaded' && <Evaluation agent={agent} evaluation={loaded.value} />}
        </PageBody>
    );
}

function Evaluation({ agent, evaluation }: { agent: string; evaluation: EvaluationRecord }) {
    const { t, i18n } = useTranslation();
    const passed = evaluation.examples.filter(example => example.passed).length;
    return (
        <>
            <PageHeading
                title={t('evaluation.title', { name: agent, at: dateOf(evaluation.at, i18n.language) })}
                lead={t('result.summary', { passed, total: evaluation.examples.length })}
            />
            <Table aria-label={t('evaluation.examples')}>
                <TableHeader>
                    <TableRow>
                        <TableHead>{t('example.question')}</TableHead>
                        <TableHead>{t('example.expected')}</TableHead>
                        <TableHead>{t('example.result')}</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {evaluation.examples.map(example => (
                        <TableRow key={example.id} data-example={example.question}>
                            <TableCell className="font-medium">
                                <a className="underline-offset-4 hover:underline" href={exampleLinkOf(agent, example.question)}>
                                    {example.question}
                                </a>
                            </TableCell>
                            <TableCell>{example.expected}</TableCell>
                            <TableCell>
                                <ResultBadge passed={example.passed} reason={example.reason} />
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </>
    );
}

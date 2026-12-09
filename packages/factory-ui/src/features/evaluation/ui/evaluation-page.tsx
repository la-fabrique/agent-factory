import { ErrorAlert, Loading } from 'core-ui/Feedback';
import { PageHeading } from 'core-ui/PageHeading';
import { AlertDescription, AlertTitle } from 'core-ui/primitives/alert';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from 'core-ui/primitives/table';
import { ToneBadge } from 'core-ui/ToneBadge';
import { CircleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { EvaluatedExample, Evaluation } from '../../../shared/api/factory.ts';
import { evaluatedAgentOf, useEvaluation } from '../model/use-evaluation.ts';

// Read only: Paul adds examples and has the agent evaluated through the assistant.
export function EvaluationPage() {
    const { t } = useTranslation();
    const agent = evaluatedAgentOf(window.location);
    const loaded = useEvaluation(agent);
    return (
        <div className="h-full space-y-4 overflow-y-auto p-1">
            <PageHeading title={`${t('evaluation.title')} · ${agent}`} lead={t('evaluation.lead', { name: agent })} />
            {loaded.status === 'loading' && <Loading>{t('session.loading')}</Loading>}
            {loaded.status === 'unavailable' && (
                <ErrorAlert>
                    <CircleAlert />
                    <AlertTitle>{t('evaluation.unavailable')}</AlertTitle>
                    <AlertDescription>{loaded.reason}</AlertDescription>
                </ErrorAlert>
            )}
            {loaded.status === 'loaded' && <Examples evaluation={loaded.evaluation} />}
        </div>
    );
}

function Examples({ evaluation }: { evaluation: Evaluation }) {
    const { t } = useTranslation();
    if (evaluation.examples.length === 0) return <p className="text-muted-foreground">{t('evaluation.none')}</p>;
    return (
        <>
            <p data-role="evaluation-summary">
                {evaluation.evaluated ? t('evaluation.summary', { passed: evaluation.passed, total: evaluation.total }) : t('evaluation.notEvaluated')}
                {evaluation.outOfDate && (
                    <ToneBadge tone="warn" className="ml-2" data-role="out-of-date">
                        {t('evaluation.outOfDate')}
                    </ToneBadge>
                )}
            </p>
            <Table aria-label={t('evaluation.examples')}>
                <TableHeader>
                    <TableRow>
                        <TableHead>{t('evaluation.question')}</TableHead>
                        <TableHead>{t('evaluation.expected')}</TableHead>
                        <TableHead>{t('evaluation.result')}</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {evaluation.examples.map(example => (
                        <ExampleRow key={example.question} example={example} />
                    ))}
                </TableBody>
            </Table>
        </>
    );
}

function ExampleRow({ example }: { example: EvaluatedExample }) {
    const { t } = useTranslation();
    const { result } = example;
    return (
        <TableRow data-example={example.question}>
            <TableCell className="font-medium">{example.question}</TableCell>
            <TableCell>{example.expected}</TableCell>
            <TableCell className="space-y-1">
                {result === undefined ? (
                    <span className="text-muted-foreground">{t('evaluation.notEvaluated')}</span>
                ) : (
                    <ToneBadge tone={result.passed ? 'ok' : 'danger'} data-role="example-result">
                        {t(result.passed ? 'evaluation.passes' : 'evaluation.fails')}
                    </ToneBadge>
                )}
                {result?.reason && (
                    <p className="text-muted-foreground text-sm" data-role="example-reason">
                        {result.reason}
                    </p>
                )}
            </TableCell>
        </TableRow>
    );
}

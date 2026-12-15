import { EmptyState, Loading } from 'core-ui/Feedback';
import { PageBody } from 'core-ui/PageBody';
import { PageHeading } from 'core-ui/PageHeading';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from 'core-ui/primitives/table';
import { ScoreMeter } from 'core-ui/ScoreMeter';
import { ToneBadge } from 'core-ui/ToneBadge';
import { ListChecks } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { EvaluatedExample, Evaluation } from '../../../shared/api/factory.ts';
import { Unavailable } from '../../../shared/ui/unavailable.tsx';
import { AgentTabs } from '../../agents/index.ts';
import { evaluatedAgentOf, useEvaluation } from '../model/use-evaluation.ts';

// Read only: Paul adds examples and has the agent evaluated through the assistant.
export function EvaluationPage() {
    const { t } = useTranslation();
    const agent = evaluatedAgentOf(window.location);
    const loaded = useEvaluation(agent);
    return (
        <PageBody>
            <PageHeading title={`${t('evaluation.title')} · ${agent}`} lead={t('evaluation.lead', { name: agent })} />
            <AgentTabs agent={agent} current="evaluation" />
            {loaded.status === 'loading' && <Loading>{t('session.loading')}</Loading>}
            {loaded.status === 'unavailable' && <Unavailable title={t('evaluation.unavailable')} reason={loaded.reason} onRetry={loaded.retry} />}
            {loaded.status === 'loaded' && <Examples evaluation={loaded.evaluation} />}
        </PageBody>
    );
}

function Examples({ evaluation }: { evaluation: Evaluation }) {
    const { t } = useTranslation();
    if (evaluation.examples.length === 0) return <EmptyState icon={<ListChecks />} title={t('evaluation.none')} />;
    return (
        <>
            <div className="flex flex-col gap-2" data-role="evaluation-summary">
                {evaluation.evaluated ? <Score evaluation={evaluation} /> : <p>{t('evaluation.notEvaluated')}</p>}
                {evaluation.outOfDate && (
                    <ToneBadge tone="warn" className="self-start" data-role="out-of-date">
                        {t('evaluation.outOfDate')}
                    </ToneBadge>
                )}
            </div>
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

function Score({ evaluation }: { evaluation: Evaluation }) {
    const { t } = useTranslation();
    const summary = t('evaluation.summary', { passed: evaluation.passed, total: evaluation.total });
    return (
        <ScoreMeter
            className="max-w-md"
            value={evaluation.passed}
            max={evaluation.total}
            parts={[
                { value: evaluation.passed, tone: 'ok' },
                { value: evaluation.total - evaluation.passed, tone: 'danger' }
            ]}
            label={t('evaluation.score')}
            valueLabel={summary}
            aria-valuetext={summary}
        />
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

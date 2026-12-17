import { EmptyState, Loading } from 'core-ui/Feedback';
import { PageBody } from 'core-ui/PageBody';
import { PageHeading } from 'core-ui/PageHeading';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from 'core-ui/primitives/table';
import { ListChecks } from 'lucide-react';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { type EvaluationEntry, readEvaluations } from '../../../shared/api/evaluator.ts';
import { dateOf } from '../../../shared/model/format.ts';
import { evaluationLinkOf } from '../../../shared/model/links.ts';
import { useLoaded } from '../../../shared/model/use-loaded.ts';
import { Unavailable } from '../../../shared/ui/unavailable.tsx';
import { agentOf } from '../model/agent-of.ts';

// The evaluations of one agent, the latest first.
export function EvaluationsPage() {
    const { t } = useTranslation();
    const agent = agentOf(window.location);
    const loaded = useLoaded(useCallback(() => readEvaluations(agent), [agent]));
    return (
        <PageBody>
            <PageHeading title={agent} lead={t('evaluations.lead', { name: agent })} />
            {loaded.status === 'loading' && <Loading>{t('session.loading')}</Loading>}
            {loaded.status === 'unavailable' && <Unavailable title={t('evaluations.unavailable')} reason={loaded.reason} onRetry={loaded.retry} />}
            {loaded.status === 'loaded' && <Evaluations agent={agent} evaluations={loaded.value} />}
        </PageBody>
    );
}

function Evaluations({ agent, evaluations }: { agent: string; evaluations: EvaluationEntry[] }) {
    const { t, i18n } = useTranslation();
    if (evaluations.length === 0) return <EmptyState icon={<ListChecks />} title={t('evaluations.none')} />;
    return (
        <Table aria-label={t('evaluations.title')}>
            <TableHeader>
                <TableRow>
                    <TableHead>{t('evaluations.at')}</TableHead>
                    <TableHead>{t('evaluations.result')}</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {evaluations.map(evaluation => (
                    <TableRow key={evaluation.id} data-evaluation={evaluation.id}>
                        <TableCell className="font-medium">
                            <a className="underline-offset-4 hover:underline" href={evaluationLinkOf(agent, evaluation.id)}>
                                {dateOf(evaluation.at, i18n.language)}
                            </a>
                        </TableCell>
                        <TableCell data-role="evaluation-result">{t('result.summary', { passed: evaluation.passed, total: evaluation.total })}</TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}

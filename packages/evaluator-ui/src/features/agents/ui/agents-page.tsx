import { EmptyState, Loading } from 'core-ui/Feedback';
import { PageBody } from 'core-ui/PageBody';
import { PageHeading } from 'core-ui/PageHeading';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from 'core-ui/primitives/table';
import { Library } from 'lucide-react';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { type EvaluatedAgent, readAgents } from '../../../shared/api/evaluator.ts';
import { agentLinkOf } from '../../../shared/model/links.ts';
import { useLoaded } from '../../../shared/model/use-loaded.ts';
import { Unavailable } from '../../../shared/ui/unavailable.tsx';

export function AgentsPage() {
    const { t } = useTranslation();
    const loaded = useLoaded(useCallback(readAgents, []));
    return (
        <PageBody>
            <PageHeading title={t('agents.title')} lead={t('agents.lead')} />
            {loaded.status === 'loading' && <Loading>{t('session.loading')}</Loading>}
            {loaded.status === 'unavailable' && <Unavailable title={t('agents.unavailable')} reason={loaded.reason} onRetry={loaded.retry} />}
            {loaded.status === 'loaded' && <Agents agents={loaded.value} />}
        </PageBody>
    );
}

function Agents({ agents }: { agents: EvaluatedAgent[] }) {
    const { t } = useTranslation();
    if (agents.length === 0) return <EmptyState icon={<Library />} title={t('agents.none')} />;
    return (
        <Table aria-label={t('agents.title')}>
            <TableHeader>
                <TableRow>
                    <TableHead>{t('agents.name')}</TableHead>
                    <TableHead>{t('agents.evaluations')}</TableHead>
                    <TableHead>{t('agents.last')}</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {agents.map(agent => (
                    <TableRow key={agent.name} data-agent={agent.name}>
                        <TableCell className="font-medium">
                            <a className="underline-offset-4 hover:underline" href={agentLinkOf(agent.name)}>
                                {agent.name}
                            </a>
                        </TableCell>
                        <TableCell>{agent.evaluations}</TableCell>
                        <TableCell data-role="last-result">
                            {agent.last === undefined
                                ? t('agents.neverEvaluated')
                                : t('result.summary', { passed: agent.last.passed, total: agent.last.total })}
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}

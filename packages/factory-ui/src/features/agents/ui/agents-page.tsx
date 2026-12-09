import { ErrorAlert, Loading } from 'core-ui/Feedback';
import { PageHeading } from 'core-ui/PageHeading';
import { AlertDescription, AlertTitle } from 'core-ui/primitives/alert';
import { Button } from 'core-ui/primitives/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from 'core-ui/primitives/table';
import { type Tone, ToneBadge } from 'core-ui/ToneBadge';
import { CircleAlert } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Agent, AgentState } from '../../../shared/api/factory.ts';
import { useAgents } from '../model/use-agents.ts';
import { DeleteAgentDialog } from './delete-agent-dialog.tsx';

const workspaceLinkOf = (name: string) => `/agents/${encodeURIComponent(name)}`;

const TONES: Record<AgentState, Tone> = { 'in-progress': 'neutral', draft: 'neutral', ready: 'warn', published: 'ok' };

export function AgentsPage() {
    const { t } = useTranslation();
    const { list, refusal, declareReady, remove } = useAgents();
    const [toDelete, setToDelete] = useState<Agent>();
    return (
        <div className="h-full space-y-4 overflow-y-auto p-1">
            <PageHeading title={t('agents.title')} lead={t('agents.lead')} />
            {refusal && (
                <ErrorAlert>
                    <CircleAlert />
                    <AlertTitle>{t(refusal.action === 'delete' ? 'agents.deletion.failed' : 'agents.declareReadyFailed')}</AlertTitle>
                    <AlertDescription>{refusal.reason}</AlertDescription>
                </ErrorAlert>
            )}
            {list.status === 'loading' && <Loading>{t('session.loading')}</Loading>}
            {list.status === 'unavailable' && (
                <ErrorAlert>
                    <CircleAlert />
                    <AlertTitle>{t('agents.unavailable')}</AlertTitle>
                    <AlertDescription>{list.reason}</AlertDescription>
                </ErrorAlert>
            )}
            {list.status === 'listed' && (
                <AgentsTable agents={list.agents} onDeclareReady={name => void declareReady(name)} onDelete={agent => setToDelete(agent)} />
            )}
            <DeleteAgentDialog
                agent={toDelete}
                onCancel={() => setToDelete(undefined)}
                onConfirm={name => {
                    setToDelete(undefined);
                    void remove(name);
                }}
            />
        </div>
    );
}

type AgentsTableProps = { agents: Agent[]; onDeclareReady: (name: string) => void; onDelete: (agent: Agent) => void };

function AgentsTable({ agents, onDeclareReady, onDelete }: AgentsTableProps) {
    const { t } = useTranslation();
    if (agents.length === 0) return <p className="text-muted-foreground">{t('agents.none')}</p>;
    return (
        <Table aria-label={t('agents.title')}>
            <TableHeader>
                <TableRow>
                    <TableHead>{t('agents.name')}</TableHead>
                    <TableHead>{t('agents.state')}</TableHead>
                    <TableHead />
                </TableRow>
            </TableHeader>
            <TableBody>
                {agents.map(agent => (
                    <TableRow key={agent.name} data-agent={agent.name}>
                        <TableCell className="font-medium">
                            {agent.chatLink ? (
                                <a className="underline" href={agent.chatLink} aria-label={t('agents.openInChat', { name: agent.name })}>
                                    {agent.name}
                                </a>
                            ) : (
                                agent.name
                            )}
                        </TableCell>
                        <TableCell className="space-x-2">
                            <ToneBadge tone={TONES[agent.state]} data-role="agent-state">
                                {t(`agents.states.${agent.state}`)}
                            </ToneBadge>
                            <WaitingMarks agent={agent} />
                        </TableCell>
                        <TableCell className="space-x-2 text-right">
                            <a className="text-sm underline" href={workspaceLinkOf(agent.name)} aria-label={t('agents.openWorkspaceOf', { name: agent.name })}>
                                {t('agents.openWorkspace')}
                            </a>
                            {agent.state === 'draft' && (
                                <Button variant="outline" size="sm" type="button" onClick={() => onDeclareReady(agent.name)}>
                                    {t('agents.declareReady')}
                                </Button>
                            )}
                            <Button
                                variant="ghost"
                                size="sm"
                                type="button"
                                onClick={() => onDelete(agent)}
                                aria-label={t('agents.deleteOf', { name: agent.name })}
                            >
                                {t('agents.delete')}
                            </Button>
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}

// Waiting and blocked are marks next to the state, not states: the agent stays a draft while it waits.
function WaitingMarks({ agent }: { agent: Agent }) {
    const { t } = useTranslation();
    const waiting = agent.waitsFor.filter(tool => !agent.blockedBy.includes(tool));
    return (
        <>
            {waiting.length > 0 && (
                <ToneBadge tone="warn" data-role="waits-for">
                    {t('agents.waitsFor', { tools: waiting.join(', ') })}
                </ToneBadge>
            )}
            {agent.blockedBy.length > 0 && (
                <ToneBadge tone="danger" data-role="blocked-by">
                    {t('agents.blockedBy', { tools: agent.blockedBy.join(', ') })}
                </ToneBadge>
            )}
        </>
    );
}

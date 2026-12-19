import { BadgeList } from 'core-ui/BadgeList';
import { TableRowAction, TableRowActionLink, TableRowActions, TableRowActionsSeparator } from 'core-ui/DataTable';
import { Button } from 'core-ui/primitives/button';
import { TableCell, TableRow } from 'core-ui/primitives/table';
import { ScoreMeter } from 'core-ui/ScoreMeter';
import { TextLink } from 'core-ui/TextLink';
import { type Tone, ToneBadge } from 'core-ui/ToneBadge';
import { useTranslation } from 'react-i18next';
import type { Agent, AgentState } from '../../../shared/api/factory.ts';
import { evaluationLinkOf, workspaceLinkOf } from '../model/links.ts';

const TONES: Record<AgentState, Tone> = { 'in-progress': 'neutral', draft: 'neutral', ready: 'warn', published: 'ok' };

export type AgentActions = { onDeclareReady: (name: string) => void; onDelete: (agent: Agent) => void };

export function AgentRow({ agent, onDeclareReady, onDelete }: { agent: Agent } & AgentActions) {
    const { t } = useTranslation();
    return (
        <TableRow data-agent={agent.name}>
            <TableCell>
                {agent.hasWorkspace ? (
                    <TextLink href={workspaceLinkOf(agent.name)} aria-label={t('agents.openWorkspaceOf', { name: agent.name })}>
                        {agent.name}
                    </TextLink>
                ) : (
                    <span className="font-medium">{agent.name}</span>
                )}
            </TableCell>
            <TableCell>
                <div className="flex flex-wrap items-center gap-2">
                    <ToneBadge tone={TONES[agent.state]} data-role="agent-state">
                        {t(`agents.states.${agent.state}`)}
                    </ToneBadge>
                    <NewVersionMark agent={agent} />
                    <WaitingMarks agent={agent} />
                    <EvaluationMark agent={agent} />
                </div>
            </TableCell>
            <TableCell>
                <TableRowActions label={t('agents.actionsOf', { name: agent.name })} primary={<PrimaryAction agent={agent} onDeclareReady={onDeclareReady} />}>
                    {agent.hasWorkspace && <TableRowActionLink href={workspaceLinkOf(agent.name)}>{t('agents.openWorkspace')}</TableRowActionLink>}
                    {agent.evaluation && <TableRowActionLink href={evaluationLinkOf(agent.name)}>{t('agents.openEvaluation')}</TableRowActionLink>}
                    {(agent.hasWorkspace || agent.evaluation) && <TableRowActionsSeparator />}
                    <TableRowAction destructive onClick={() => onDelete(agent)}>
                        {t('agents.delete')}
                    </TableRowAction>
                </TableRowActions>
            </TableCell>
        </TableRow>
    );
}

// A draft waits to be declared ready, a published agent's draft new version too; a published agent is used in the chat,
// its previous version until the new one is published.
function PrimaryAction({ agent, onDeclareReady }: { agent: Agent; onDeclareReady: (name: string) => void }) {
    const { t } = useTranslation();
    const declareReady = (agent.state === 'draft' || agent.newVersion === 'draft') && (
        <Button variant="outline" size="sm" type="button" onClick={() => onDeclareReady(agent.name)}>
            {t('agents.declareReady')}
        </Button>
    );
    if (!agent.chatLink) return declareReady || null;
    return (
        <span className="flex items-center gap-3">
            {declareReady}
            <ChatLink agent={agent} chatLink={agent.chatLink} />
        </span>
    );
}

function ChatLink({ agent, chatLink }: { agent: Agent; chatLink: string }) {
    const { t } = useTranslation();
    return (
        <TextLink
            className="text-sm"
            href={chatLink}
            external
            newTabLabel={t('feedback.newTab')}
            aria-label={`${t('agents.openInChat', { name: agent.name })} ${t('feedback.newTab')}`}
        >
            {t('agents.openChat')}
        </TextLink>
    );
}

// The agent stays published, so the state filter does not change: its new version is a mark next to the state.
function NewVersionMark({ agent }: { agent: Agent }) {
    const { t } = useTranslation();
    if (agent.newVersion === undefined) return null;
    return (
        <div className="flex items-center gap-1 text-xs" data-role="new-version">
            <span className="text-muted-foreground">{t('agents.newVersion')}</span>
            <ToneBadge tone={TONES[agent.newVersion]} data-role="new-version-state">
                {t(`agents.states.${agent.newVersion}`)}
            </ToneBadge>
        </div>
    );
}

// Waiting and blocked are marks next to the state, not states: the agent stays a draft while it waits.
function WaitingMarks({ agent }: { agent: Agent }) {
    const waiting = agent.waitsFor.filter(tool => !agent.blockedBy.includes(tool));
    return (
        <>
            {waiting.length > 0 && <ToolMarks tools={waiting} labelKey="agents.waitsFor" variant="warning" dataRole="waits-for" />}
            {agent.blockedBy.length > 0 && <ToolMarks tools={agent.blockedBy} labelKey="agents.blockedBy" variant="destructive" dataRole="blocked-by" />}
        </>
    );
}

type ToolMarksProps = { tools: string[]; labelKey: 'agents.waitsFor' | 'agents.blockedBy'; variant: 'warning' | 'destructive'; dataRole: string };

function ToolMarks({ tools, labelKey, variant, dataRole }: ToolMarksProps) {
    const { t } = useTranslation();
    return (
        <div className="flex min-w-0 items-center gap-1 text-xs" data-role={dataRole}>
            <span className="text-muted-foreground">{t(labelKey)}</span>
            <BadgeList items={tools} label={t(labelKey)} moreLabel={count => t('agents.moreTools', { count })} max={2} variant={variant} />
        </div>
    );
}

// Evaluating is optional: an agent never evaluated has no mark.
function EvaluationMark({ agent }: { agent: Agent }) {
    const { t } = useTranslation();
    const { evaluation } = agent;
    if (evaluation === undefined) return null;
    const { passed, total, outOfDate } = evaluation;
    const tone: Tone = outOfDate ? 'neutral' : passed === total ? 'ok' : 'danger';
    const text = t(outOfDate ? 'agents.evaluationOutOfDate' : 'agents.evaluation', { passed, total });
    return (
        <span className="flex items-center gap-2">
            <a href={evaluationLinkOf(agent.name)} aria-label={t('agents.openEvaluationOf', { name: agent.name })}>
                <ToneBadge tone={tone} data-role="evaluation">
                    {text}
                </ToneBadge>
            </a>
            <ScoreMeter
                size="sm"
                value={passed}
                max={total}
                // An out-of-date result still shows its share of passing examples, without claiming what fails now.
                parts={
                    outOfDate
                        ? [{ value: passed, tone: 'neutral' }]
                        : [
                              { value: passed, tone: 'ok' },
                              { value: total - passed, tone: 'danger' }
                          ]
                }
                aria-label={t('evaluation.score')}
                aria-valuetext={text}
            />
        </span>
    );
}

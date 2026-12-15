import { TableRowAction, TableRowActions, TableRowActionsSeparator } from 'core-ui/DataTable';
import { Button } from 'core-ui/primitives/button';
import { TableCell, TableRow } from 'core-ui/primitives/table';
import { Textarea } from 'core-ui/primitives/textarea';
import { type Tone, ToneBadge } from 'core-ui/ToneBadge';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ToolRequest, ToolRequestMove, ToolRequestState } from '../../../shared/api/factory.ts';
import type { ToolRequestChange } from '../model/use-tool-requests.ts';

const TONES: Record<ToolRequestState, Tone> = { requested: 'neutral', 'being-built': 'warn', refused: 'danger', validated: 'ok' };

type Props = { request: ToolRequest; onChange: (change: ToolRequestChange) => void };

export function ToolRequestRow({ request: { tool, offers }, onChange }: Props) {
    const { t } = useTranslation();
    const [description, setDescription] = useState(tool.description);
    return (
        <TableRow data-tool-request={tool.name}>
            <TableCell className="font-medium">{tool.title ?? tool.name}</TableCell>
            <TableCell className="space-y-2">
                {offers.description ? (
                    <>
                        <Textarea
                            aria-label={t('toolRequests.descriptionOf', { name: tool.name })}
                            value={description}
                            onChange={event => setDescription(event.target.value)}
                        />
                        <Button
                            variant="outline"
                            size="sm"
                            type="button"
                            disabled={description.trim() === tool.description}
                            onClick={() => onChange({ description })}
                        >
                            {t('toolRequests.saveDescription')}
                        </Button>
                    </>
                ) : (
                    <span data-role="tool-description">{tool.description}</span>
                )}
            </TableCell>
            <TableCell>
                <ToneBadge tone={TONES[tool.state]} data-role="tool-state">
                    {t(`toolRequests.states.${tool.state}`)}
                </ToneBadge>
            </TableCell>
            <TableCell data-role="needed-by">{tool.neededBy.join(', ')}</TableCell>
            <TableCell>
                <Moves name={tool.name} moves={offers.states} onMove={state => onChange({ state })} />
            </TableCell>
        </TableRow>
    );
}

// The move that moves the building forward is the row's button; refusing, final for the agents that wait, comes last in the menu.
function Moves({ name, moves, onMove }: { name: string; moves: ToolRequestMove[]; onMove: (state: ToolRequestMove) => void }) {
    const { t } = useTranslation();
    const [primary, ...others] = moves.filter(move => move !== 'refused');
    const refusable = moves.includes('refused');
    return (
        <TableRowActions
            label={t('toolRequests.actionsOf', { name })}
            primary={
                primary && (
                    <Button variant="outline" size="sm" type="button" onClick={() => onMove(primary)}>
                        {t(`toolRequests.moveTo.${primary}`)}
                    </Button>
                )
            }
        >
            {others.map(move => (
                <TableRowAction key={move} onClick={() => onMove(move)}>
                    {t(`toolRequests.moveTo.${move}`)}
                </TableRowAction>
            ))}
            {others.length > 0 && refusable && <TableRowActionsSeparator />}
            {refusable && (
                <TableRowAction destructive onClick={() => onMove('refused')}>
                    {t('toolRequests.moveTo.refused')}
                </TableRowAction>
            )}
        </TableRowActions>
    );
}

import { Button } from 'core-ui/primitives/button';
import { TableCell, TableRow } from 'core-ui/primitives/table';
import { Textarea } from 'core-ui/primitives/textarea';
import { type Tone, ToneBadge } from 'core-ui/ToneBadge';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ToolRequest, ToolRequestMove, ToolRequestState } from '../../../shared/api/factory.ts';

const TONES: Record<ToolRequestState, Tone> = { requested: 'neutral', 'being-built': 'warn', refused: 'danger', validated: 'ok' };

type Props = { request: ToolRequest; onChange: (change: { description: string } | { state: ToolRequestMove }) => void };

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
            <TableCell className="space-x-2 text-right">
                {offers.states.map(state => (
                    <Button key={state} variant="outline" size="sm" type="button" onClick={() => onChange({ state })}>
                        {t(`toolRequests.moveTo.${state}`)}
                    </Button>
                ))}
            </TableCell>
        </TableRow>
    );
}

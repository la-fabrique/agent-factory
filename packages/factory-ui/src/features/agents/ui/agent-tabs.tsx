import { Tabs, TabsList, TabsTrigger } from 'core-ui/primitives/tabs';
import { useTranslation } from 'react-i18next';
import { useSettings } from '../../../shared/model/settings.ts';
import { evaluationLinkOf, workspaceLinkOf } from '../model/links.ts';

export type AgentTab = 'workspace' | 'evaluation';

/** Goes from one page of the agent to the other: each tab is the page's own address. */
export function AgentTabs({ agent, current }: { agent: string; current: AgentTab }) {
    const { t } = useTranslation();
    // Without an evaluator, the agent has its workspace only: no tab to go anywhere else.
    if (useSettings().evaluation !== true) return null;
    return (
        <Tabs value={current}>
            <TabsList aria-label={t('agents.pagesOf', { name: agent })}>
                <TabsTrigger value="workspace" render={<a href={workspaceLinkOf(agent)} />} nativeButton={false}>
                    {t('workspace.title')}
                </TabsTrigger>
                <TabsTrigger value="evaluation" render={<a href={evaluationLinkOf(agent)} />} nativeButton={false}>
                    {t('evaluation.title')}
                </TabsTrigger>
            </TabsList>
        </Tabs>
    );
}

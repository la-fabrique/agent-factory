import { Button } from 'core-ui/primitives/button';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { NEW_AGENT_LINK } from '../model/links.ts';

/** The one way in to creating an agent, wherever it is offered: the ways to create it are chosen on the page it opens. */
export function CreateAgentButton() {
    const { t } = useTranslation();
    return (
        <Button render={<a href={NEW_AGENT_LINK} />} nativeButton={false} data-role="create-agent">
            <Plus />
            {t('newAgent.title')}
        </Button>
    );
}

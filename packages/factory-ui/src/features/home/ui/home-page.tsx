import { PageBody } from 'core-ui/PageBody';
import { PageHeading } from 'core-ui/PageHeading';
import { Button } from 'core-ui/primitives/button';
import { MessageSquarePlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { assistantLinkOf, useSettings } from '../../../shared/model/settings.ts';
import { LoadAgent } from '../../backups/index.ts';
import { JourneySection } from './journey-section.tsx';
import { ToDoSection } from './to-do-section.tsx';
import { ToolsSection } from './tools-section.tsx';

// In the order of Paul's journey: what waits for him, his agents on their way to the chat, then the tools apart.
export function HomePage() {
    const { t } = useTranslation();
    const { chatUrl } = useSettings();
    return (
        <PageBody>
            <PageHeading title={t('home.title')} lead={t('home.lead')}>
                <LoadAgent />
                {chatUrl && (
                    <Button render={<a href={assistantLinkOf(chatUrl)} />} nativeButton={false}>
                        <MessageSquarePlus />
                        {t('home.createWithAssistant')}
                    </Button>
                )}
            </PageHeading>
            <ToDoSection />
            <JourneySection />
            <ToolsSection />
        </PageBody>
    );
}

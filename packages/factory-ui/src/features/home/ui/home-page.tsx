import { PageBody } from 'core-ui/PageBody';
import { PageHeading } from 'core-ui/PageHeading';
import { useTranslation } from 'react-i18next';
import { CreateAgentButton } from '../../agents/index.ts';
import { JourneySection } from './journey-section.tsx';
import { ToDoSection } from './to-do-section.tsx';
import { ToolsSection } from './tools-section.tsx';

// In the order of Paul's journey: what waits for him, his agents on their way to the chat, then the tools apart.
export function HomePage() {
    const { t } = useTranslation();
    return (
        <PageBody>
            <PageHeading title={t('home.title')} lead={t('home.lead')}>
                <CreateAgentButton />
            </PageHeading>
            <ToDoSection />
            <JourneySection />
            <ToolsSection />
        </PageBody>
    );
}

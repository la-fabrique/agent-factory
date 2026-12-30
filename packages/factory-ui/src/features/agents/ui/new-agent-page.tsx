import { PageBody } from 'core-ui/PageBody';
import { PageHeading } from 'core-ui/PageHeading';
import { Button } from 'core-ui/primitives/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from 'core-ui/primitives/card';
import { FolderGit2, MessageSquarePlus } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { assistantLinkOf, useSettings } from '../../../shared/model/settings.ts';
import { LoadAgent, useBackupRepositories } from '../../backups/index.ts';

// A way to create an agent is shown only when the platform has what it needs: a chat, a configured repository.
export function NewAgentPage() {
    const { t } = useTranslation();
    const { chatUrl } = useSettings();
    const { list } = useBackupRepositories();
    const repositories = list.status === 'listed' ? list.repositories.map(({ name }) => name) : [];
    return (
        <PageBody>
            <PageHeading title={t('newAgent.title')} lead={t('newAgent.lead')} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:w-2/3">
                {chatUrl && (
                    <Choice way="assistant" icon={<MessageSquarePlus />} title={t('newAgent.assistant.title')} lead={t('newAgent.assistant.lead')}>
                        <Button render={<a href={assistantLinkOf(chatUrl)} />} nativeButton={false} data-role="create-with-assistant">
                            {t('newAgent.assistant.ask')}
                        </Button>
                    </Choice>
                )}
                {repositories.length > 0 && (
                    <Choice way="import" icon={<FolderGit2 />} title={t('newAgent.import.title')} lead={t('newAgent.import.lead')}>
                        <LoadAgent repositories={repositories} />
                    </Choice>
                )}
            </div>
        </PageBody>
    );
}

function Choice({ way, icon, title, lead, children }: { way: string; icon: ReactNode; title: string; lead: string; children: ReactNode }) {
    return (
        <Card data-way={way}>
            <CardHeader>
                <CardTitle className="flex items-center gap-2 [&_svg]:size-4">
                    {icon}
                    {title}
                </CardTitle>
                <CardDescription>{lead}</CardDescription>
            </CardHeader>
            {/* The buttons of two cards stay on one line, whatever the length of their texts. */}
            <CardContent className="mt-auto">{children}</CardContent>
        </Card>
    );
}

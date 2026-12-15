import { PageBody } from 'core-ui/PageBody';
import { PageHeading } from 'core-ui/PageHeading';
import { useTranslation } from 'react-i18next';

/** What a signed-in person who may not use the factory gets at any address, instead of screens that all fail. */
export function ReservedPage() {
    const { t } = useTranslation();
    return (
        <PageBody data-role="factory-reserved">
            <PageHeading title={t('reserved.title')} lead={t('reserved.lead')} />
        </PageBody>
    );
}

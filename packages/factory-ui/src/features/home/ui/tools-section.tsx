import { StatTile } from 'core-ui/StatTile';
import { Surface } from 'core-ui/Surface';
import { Hourglass, Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ToolRequestState } from '../../../shared/api/factory.ts';
import { useMcpServers } from '../../mcp-servers/index.ts';
import { useToolRequests } from '../../tool-requests/index.ts';
import { countOf, shownCount } from '../model/count.ts';

// A refused tool will never come and a validated one is counted with the validated MCP servers.
const STILL_REQUESTED: ToolRequestState[] = ['requested', 'being-built'];

export function ToolsSection() {
    const { t } = useTranslation();
    const servers = useMcpServers();
    const { list: requests } = useToolRequests();
    const validated = countOf(servers, ({ servers }) => servers.length);
    const requested = countOf(requests, ({ requests }) => requests.filter(({ tool }) => STILL_REQUESTED.includes(tool.state)).length);
    return (
        <Surface title={t('home.tools.title')} data-section="tools">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:w-2/3">
                <StatTile
                    render={<a href="/mcp-servers" />}
                    label={t('home.tools.validated')}
                    loading={servers.status === 'loading' && t('session.loading')}
                    value={shownCount(validated)}
                    detail={servers.status === 'unavailable' ? t('home.countUnavailable') : t('home.tools.validatedExplains')}
                    icon={<Wrench />}
                    data-tool-count="validated"
                />
                <StatTile
                    render={<a href="/mcp-servers" />}
                    label={t('home.tools.requested')}
                    loading={requests.status === 'loading' && t('session.loading')}
                    value={shownCount(requested)}
                    detail={requests.status === 'unavailable' ? t('home.countUnavailable') : t('home.tools.requestedExplains')}
                    icon={<Hourglass />}
                    data-tool-count="requested"
                />
            </div>
        </Surface>
    );
}

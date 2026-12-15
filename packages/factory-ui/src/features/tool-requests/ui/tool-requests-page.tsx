import { PageBody } from 'core-ui/PageBody';
import { ToolRequests } from './tool-requests.tsx';

/** The tool requests on their own, for a person of the IT: the rest of the factory is for the agent creators. */
export function ToolRequestsPage() {
    return (
        <PageBody>
            <ToolRequests />
        </PageBody>
    );
}

import { EmptyState, Loading } from 'core-ui/Feedback';
import { Surface } from 'core-ui/Surface';
import { TextLink } from 'core-ui/TextLink';
import { CircleCheck, Hourglass, ListChecks, OctagonX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ToDo } from '../../../shared/api/factory.ts';
import { Unavailable } from '../../../shared/ui/unavailable.tsx';
import { evaluationLinkOf, workspaceLinkOf } from '../../agents/index.ts';
import { useToDo } from '../model/use-to-do.ts';

const ICONS = { change: <OctagonX className="text-destructive" />, follow: <Hourglass />, check: <ListChecks /> };

export function ToDoSection() {
    const { t } = useTranslation();
    const list = useToDo();
    return (
        <Surface accent title={t('home.toDo.title')} data-section="to-do">
            {list.status === 'loading' && <Loading>{t('session.loading')}</Loading>}
            {list.status === 'unavailable' && <Unavailable title={t('home.toDo.unavailable')} reason={list.reason} onRetry={list.retry} />}
            {list.status === 'listed' && list.toDo.length === 0 && <EmptyState size="sm" icon={<CircleCheck />} title={t('home.toDo.none')} />}
            {list.status === 'listed' && list.toDo.length > 0 && (
                <ul className="divide-y divide-foreground/10">
                    {list.toDo.map(item => (
                        <ToDoLine key={item.agent} item={item} />
                    ))}
                </ul>
            )}
        </Surface>
    );
}

function ToDoLine({ item }: { item: ToDo }) {
    const { t } = useTranslation();
    const { text, link, linkText } = lineOf(item, t);
    return (
        <li className="flex items-center gap-3 py-2" data-to-do={item.agent} data-action={item.action}>
            <span className="[&_svg]:size-4 [&_svg]:shrink-0">{ICONS[item.action]}</span>
            <span className="flex-1">{text}</span>
            <TextLink className="text-sm whitespace-nowrap" href={link} arrow>
                {linkText}
            </TextLink>
        </li>
    );
}

type Translate = ReturnType<typeof useTranslation>['t'];

function lineOf(item: ToDo, t: Translate): { text: string; link: string; linkText: string } {
    if (item.action === 'check') {
        const { evaluation } = item;
        return {
            text: evaluation
                ? t('home.toDo.checkWithMark', { agent: item.agent, passed: evaluation.passed, total: evaluation.total })
                : t('home.toDo.check', { agent: item.agent }),
            link: evaluationLinkOf(item.agent),
            linkText: t('home.toDo.openEvaluation')
        };
    }
    const tools = item.tools.map(name => t('home.toDo.tool', { name })).join(', ');
    if (item.action === 'change')
        return { text: t('home.toDo.change', { agent: item.agent, tools }), link: workspaceLinkOf(item.agent), linkText: t('home.toDo.openAgent') };
    return { text: t('home.toDo.follow', { agent: item.agent, tools }), link: '/mcp-servers', linkText: t('home.toDo.followRequest') };
}

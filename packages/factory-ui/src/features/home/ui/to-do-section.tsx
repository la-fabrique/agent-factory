import { ErrorAlert, Loading } from 'core-ui/Feedback';
import { AlertDescription, AlertTitle } from 'core-ui/primitives/alert';
import { Surface } from 'core-ui/Surface';
import { CircleAlert, Hourglass, ListChecks, OctagonX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ToDo } from '../../../shared/api/factory.ts';
import { evaluationLinkOf, workspaceLinkOf } from '../../agents/index.ts';
import { useToDo } from '../model/use-to-do.ts';

const ICONS = { change: <OctagonX className="text-destructive" />, follow: <Hourglass />, check: <ListChecks /> };

export function ToDoSection() {
    const { t } = useTranslation();
    const list = useToDo();
    return (
        <Surface accent aria-labelledby="to-do-title" data-section="to-do">
            <h2 id="to-do-title" className="font-heading text-lg font-semibold">
                {t('home.toDo.title')}
            </h2>
            {list.status === 'loading' && <Loading>{t('session.loading')}</Loading>}
            {list.status === 'unavailable' && (
                <ErrorAlert>
                    <CircleAlert />
                    <AlertTitle>{t('home.toDo.unavailable')}</AlertTitle>
                    <AlertDescription>{list.reason}</AlertDescription>
                </ErrorAlert>
            )}
            {list.status === 'listed' && list.toDo.length === 0 && <p className="text-muted-foreground">{t('home.toDo.none')}</p>}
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
        <li className="flex items-center gap-3 py-2 [&_svg]:size-4 [&_svg]:shrink-0" data-to-do={item.agent} data-action={item.action}>
            {ICONS[item.action]}
            <span className="flex-1">{text}</span>
            <a className="text-sm whitespace-nowrap underline" href={link}>
                {linkText} →
            </a>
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

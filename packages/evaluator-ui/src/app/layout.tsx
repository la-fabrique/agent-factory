import { AppShell, type ShellCrumb, type ShellNavItem } from 'core-ui/AppShell';
import { Bot, ClipboardCheck, Library } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { logout } from '../shared/model/auth.ts';
import { useDeploymentConfig } from '../shared/model/deployment.ts';
import { agentLinkOf } from '../shared/model/links.ts';
import { useMe } from '../shared/model/session.tsx';
import { agentAt, type Page } from './pages.ts';

/** The navigation button renders its icon and label inside the link it is given. */
function NavLink(props: ComponentProps<'a'>) {
    return <a {...props}>{props.children}</a>;
}

export function Layout({ page, children }: { page: Page; children: ReactNode }) {
    const { t } = useTranslation();
    const me = useMe();
    const path = window.location.pathname;
    const { factoryUrl } = useDeploymentConfig();
    const otherApps: ShellNavItem[] | undefined = factoryUrl ? [{ label: t('openFactory'), icon: <Bot />, link: <NavLink href={factoryUrl} /> }] : undefined;
    return (
        <AppShell
            title={t('appTitle')}
            logo={<ClipboardCheck />}
            home={<a href="/" aria-label={t('appTitle')} />}
            nav={[{ label: t('agents.title'), icon: <Library />, link: <NavLink href="/" />, active: agentAt(path) === undefined }]}
            otherApps={otherApps}
            crumbs={crumbsOf(page, path, t)}
            user={{ name: me.name ?? me.username, detail: me.username }}
            onLogout={() => void logout()}
            texts={t('shell', { returnObjects: true })}
            content="scroll"
        >
            {children}
        </AppShell>
    );
}

// Agents › support-rh › Evaluation.
function crumbsOf(page: Page, path: string, t: ReturnType<typeof useTranslation>['t']): ShellCrumb[] {
    const agent = agentAt(path);
    if (agent === undefined) return [{ label: t('agents.title') }];
    const crumbs: ShellCrumb[] = [{ label: t('agents.title'), link: <NavLink href="/" /> }];
    if (page.titleKey === 'evaluations.title') return [...crumbs, { label: agent }];
    return [...crumbs, { label: agent, link: <NavLink href={agentLinkOf(agent)} /> }, { label: t(page.titleKey) }];
}

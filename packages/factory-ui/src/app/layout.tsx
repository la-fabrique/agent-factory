import { AppShell, type ShellCrumb, type ShellNavItem } from 'core-ui/AppShell';
import { Bot, ClipboardCheck, FolderGit2, Library, LinkIcon, MessagesSquare, Plus, Server } from 'lucide-react';
import { DynamicIcon, type IconName } from 'lucide-react/dynamic';
import type { ComponentProps, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { workspaceLinkOf } from '../features/agents/index.ts';
import type { AppLink } from '../shared/api/factory.ts';
import { logout } from '../shared/model/auth.ts';
import { useDeploymentConfig } from '../shared/model/deployment.ts';
import { type Access, opensWholeFactory, useMe } from '../shared/model/session.tsx';
import { useSettings } from '../shared/model/settings.ts';
import { NEW_AGENT_PAGE, type Page, pagesOf } from './pages.ts';

const ICONS: Record<string, ReactNode> = { '/agents': <Library />, '/mcp-servers': <Server />, '/backup-repositories': <FolderGit2 /> };

/** The navigation button renders its icon and label inside the link it is given. */
function NavLink(props: ComponentProps<'a'>) {
    return <a {...props}>{props.children}</a>;
}

/** Without the whole factory, a person's menu holds neither its pages nor what creates an agent. */
export function Layout({ page, access, children }: { page: Page; access: Access; children: ReactNode }) {
    const { t } = useTranslation();
    const me = useMe();
    const wholeFactory = opensWholeFactory(access);
    const { chatUrl, appLinks = [] } = useSettings(access !== 'none');
    const { evaluatorUrl } = useDeploymentConfig();
    // The home page is reached by the logo, not by the menu.
    const pages: ShellNavItem[] = pagesOf(access)
        .filter(item => item.path !== '/')
        .map(item => ({
            label: t(item.titleKey),
            icon: ICONS[item.path],
            link: <NavLink href={item.path} />,
            active: item.path === page.path
        }));
    const create: ShellNavItem[] = wholeFactory
        ? [{ label: t(NEW_AGENT_PAGE.titleKey), icon: <Plus />, link: <NavLink href={NEW_AGENT_PAGE.path} />, active: page === NEW_AGENT_PAGE }]
        : [];
    // Without a configured chat, the factory does not lead to it: the entry is left out rather than shown inactive.
    const otherApps: ShellNavItem[] = [
        ...(chatUrl ? [{ label: t('openChat'), icon: <MessagesSquare />, link: <NavLink href={chatUrl} /> }] : []),
        // Only when the company installed an evaluator: the factory works without one.
        ...(evaluatorUrl && wholeFactory ? [{ label: t('openEvaluator'), icon: <ClipboardCheck />, link: <NavLink href={evaluatorUrl} /> }] : []),
        ...appLinks.map(link => companyApp(link, t))
    ];
    return (
        <AppShell
            title={t('appTitle')}
            logo={<Bot />}
            home={<a href="/" aria-label={t('appTitle')} />}
            nav={[...create, ...pages]}
            otherApps={otherApps.length > 0 ? otherApps : undefined}
            crumbs={crumbsOf(page, t)}
            user={{ name: me.name ?? me.username, detail: me.username }}
            onLogout={() => void logout()}
            // Text by text: the company may replace one of them, and a whole group would come from its file alone.
            texts={{
                navigation: t('shell.navigation'),
                otherApps: t('shell.otherApps'),
                logout: t('shell.logout'),
                breadcrumb: t('shell.breadcrumb'),
                toggleMenu: t('shell.toggleMenu'),
                menuTitle: t('shell.menuTitle'),
                menuDescription: t('shell.menuDescription')
            }}
            // The header stays in view while a long list scrolls.
            content="scroll"
        >
            {children}
        </AppShell>
    );
}

const genericIcon = () => <LinkIcon />;

function companyApp({ label, url, icon, newTab }: AppLink, t: ReturnType<typeof useTranslation>['t']): ShellNavItem {
    return {
        // The key comes from the deployment, not from the code: it escapes the type check of the texts.
        label: t(label.key as never, { defaultValue: label.fallback ?? label.key }) as string,
        icon: icon ? <DynamicIcon name={icon as IconName} fallback={genericIcon} /> : <LinkIcon />,
        link: <NavLink href={url} {...(newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})} />
    };
}

// The page of one agent shows where it sits: Agents › hr-support › Evaluation.
function crumbsOf(page: Page, t: ReturnType<typeof useTranslation>['t']): ShellCrumb[] {
    if (!page.agentOf) return [{ label: t(page.titleKey) }];
    const agent = page.agentOf(window.location.pathname);
    return [
        { label: t('agents.title'), link: <NavLink href="/agents" /> },
        { label: agent, link: <NavLink href={workspaceLinkOf(agent)} /> },
        { label: t(page.titleKey) }
    ];
}

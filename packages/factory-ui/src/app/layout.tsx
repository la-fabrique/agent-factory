import { AppShell, type ShellCrumb, type ShellNavItem } from 'core-ui/AppShell';
import { Bot, ClipboardCheck, Library, LinkIcon, MessageSquarePlus, MessagesSquare, Server } from 'lucide-react';
import { DynamicIcon, type IconName } from 'lucide-react/dynamic';
import type { ComponentProps, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { workspaceLinkOf } from '../features/agents/index.ts';
import type { AppLink } from '../shared/api/factory.ts';
import { logout } from '../shared/model/auth.ts';
import { useDeploymentConfig } from '../shared/model/deployment.ts';
import { useMe } from '../shared/model/session.tsx';
import { assistantLinkOf, useSettings } from '../shared/model/settings.ts';
import { PAGES, type Page } from './pages.ts';

const ICONS: Record<string, ReactNode> = { '/agents': <Library />, '/mcp-servers': <Server /> };

/** The navigation button renders its icon and label inside the link it is given. */
function NavLink(props: ComponentProps<'a'>) {
    return <a {...props}>{props.children}</a>;
}

/** menu: false for a person who gets one page only; the header still lets them sign out. */
export function Layout({ page, menu, children }: { page: Page; menu: boolean; children: ReactNode }) {
    const { t } = useTranslation();
    const me = useMe();
    const { chatUrl, appLinks = [] } = useSettings(menu);
    const { evaluatorUrl } = useDeploymentConfig();
    // The home page is reached by the logo, not by the menu.
    const pages: ShellNavItem[] = (menu ? PAGES : [])
        .filter(item => item.path !== '/')
        .map(item => ({
            label: t(item.titleKey),
            icon: ICONS[item.path],
            link: <NavLink href={item.path} />,
            active: item.path === page.path
        }));
    // Without a configured chat, the factory leads nowhere: its entries are left out rather than shown inactive.
    const describe: ShellNavItem[] = chatUrl
        ? [{ label: t('describeNewAgent'), icon: <MessageSquarePlus />, link: <NavLink href={assistantLinkOf(chatUrl)} /> }]
        : [];
    const otherApps: ShellNavItem[] = [
        ...(chatUrl ? [{ label: t('openChat'), icon: <MessagesSquare />, link: <NavLink href={chatUrl} /> }] : []),
        // Only when the company installed an evaluator: the factory works without one.
        ...(evaluatorUrl && menu ? [{ label: t('openEvaluator'), icon: <ClipboardCheck />, link: <NavLink href={evaluatorUrl} /> }] : []),
        ...appLinks.map(link => companyApp(link, t))
    ];
    return (
        <AppShell
            title={t('appTitle')}
            logo={<Bot />}
            home={<a href="/" aria-label={t('appTitle')} />}
            nav={[...describe, ...pages]}
            otherApps={otherApps.length > 0 ? otherApps : undefined}
            crumbs={crumbsOf(page, t)}
            user={{ name: me.name ?? me.username, detail: me.username }}
            onLogout={() => void logout()}
            texts={t('shell', { returnObjects: true })}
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

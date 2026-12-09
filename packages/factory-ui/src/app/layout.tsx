import { AppShell, type ShellNavItem } from 'core-ui/AppShell';
import { Bot, Library, MessageSquarePlus, MessagesSquare, Server } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { logout } from '../shared/model/auth.ts';
import { useMe } from '../shared/model/session.tsx';
import { assistantLinkOf, useSettings } from '../shared/model/settings.ts';
import { PAGES, type Page } from './pages.ts';

const ICONS: Record<string, ReactNode> = { '/agents': <Library />, '/mcp-servers': <Server /> };

/** The navigation button renders its icon and label inside the link it is given. */
function NavLink(props: ComponentProps<'a'>) {
    return <a {...props}>{props.children}</a>;
}

/** The screen fills the height under the header: each page scrolls its own content. */
export function Layout({ page, children }: { page: Page; children: ReactNode }) {
    const { t } = useTranslation();
    const me = useMe();
    const { chatUrl } = useSettings();
    // The home page is reached by the logo, not by the menu.
    const pages: ShellNavItem[] = PAGES.filter(item => item.path !== '/').map(item => ({
        label: t(item.titleKey),
        icon: ICONS[item.path],
        link: <NavLink href={item.path} />,
        active: item.path === page.path
    }));
    // Without a configured chat, the factory leads nowhere: its entries are left out rather than shown inactive.
    const describe: ShellNavItem[] = chatUrl
        ? [{ label: t('describeNewAgent'), icon: <MessageSquarePlus />, link: <NavLink href={assistantLinkOf(chatUrl)} /> }]
        : [];
    const otherApps = chatUrl ? [{ label: t('openChat'), icon: <MessagesSquare />, link: <NavLink href={chatUrl} /> }] : undefined;
    return (
        <AppShell
            title={t('appTitle')}
            logo={<Bot />}
            home={<a href="/" aria-label={t('appTitle')} />}
            nav={[...describe, ...pages]}
            otherApps={otherApps}
            crumbs={[{ label: t(page.titleKey) }]}
            user={{ name: me.name ?? me.username, detail: me.username }}
            onLogout={() => void logout()}
            texts={t('shell', { returnObjects: true })}
            // Window height minus the header (3rem) and, on wide screens, the shell margins (1rem).
            contentClassName="h-[calc(100svh-3rem)] overflow-hidden md:h-[calc(100svh-4rem)]"
        >
            {children}
        </AppShell>
    );
}

/** label.key is translated by the web app; fallback shows when the person's language has no text for it. */
export type AppLinkLabel = { key: string; fallback?: string };

/** What the web app shows and opens. icon is a Lucide icon name. */
export type AppLink = { label: AppLinkLabel; url: string; icon?: string; newTab?: boolean };

/** Without groups, everyone sees the link. */
export type OfferedAppLink = AppLink & { groups?: string[] };

const LINK_FIELDS = ['label', 'url', 'icon', 'newTab', 'groups'];
const LABEL_FIELDS = ['key', 'fallback'];

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const unknownField = (value: unknown, known: string[]) => (isObject(value) ? Object.keys(value).find(field => !known.includes(field)) : undefined);
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
// Any other scheme is refused: a javascript: address would run in the factory's page.
const isWebAddress = (value: unknown): value is string => isText(value) && /^https?:\/\//i.test(value) && URL.canParse(value);

/** The links of the deployment's list; an Error names the faulty one. The format is the chat's: one list serves both. */
export function parseAppLinks(content: unknown): OfferedAppLink[] {
    if (!Array.isArray(content)) throw new Error('links to other apps: a list is expected');
    return content.map(parseAppLink);
}

function parseAppLink(entry: unknown, index: number): OfferedAppLink {
    const { label, url, icon, newTab, groups } = isObject(entry) ? entry : {};
    const { key, fallback } = isObject(label) ? label : {};
    const fail = (reason: string) => new Error(`link to another app ${isText(key) ? `"${key}"` : `#${index + 1}`}: ${reason}`);
    if (!isText(key)) throw fail('label.key is required');
    // A misspelled groups would otherwise show the link to everyone.
    const unknown = unknownField(entry, LINK_FIELDS) ?? unknownField(label, LABEL_FIELDS);
    if (unknown !== undefined) throw fail(`unknown field "${unknown}"`);
    if (fallback !== undefined && !isText(fallback)) throw fail('label.fallback must be a text');
    if (!isWebAddress(url)) throw fail('url must be an http or https address');
    if (icon !== undefined && !isText(icon)) throw fail('icon must be a text');
    if (newTab !== undefined && typeof newTab !== 'boolean') throw fail('newTab must be true or false');
    if (groups !== undefined && !(Array.isArray(groups) && groups.every(isText))) throw fail('groups must be a list of group names');
    if (groups?.length === 0) throw fail('groups is empty, the link would be shown to no one');
    return { label: { key, fallback }, url, icon, newTab, groups };
}

/** The links a person sees, in the list's order, without the groups they are meant for. */
export function linksFor(links: OfferedAppLink[], personGroups: string[]): AppLink[] {
    return links.filter(({ groups }) => groups === undefined || groups.some(group => personGroups.includes(group))).map(({ groups: _, ...link }) => link);
}

const NEED = 'need.md';
const SKILL = /^\.agents\/skills\/([^/]+)\/SKILL\.md$/;

export type WorkspaceFile = { path: string; kind: 'need' | 'definition' | 'other' } | { path: string; kind: 'skill'; skill: string };

function workspaceFileOf(agent: string, path: string): WorkspaceFile {
    if (path === NEED) return { path, kind: 'need' };
    if (path === `${agent}.yaml`) return { path, kind: 'definition' };
    const skill = SKILL.exec(path)?.[1];
    return skill === undefined ? { path, kind: 'other' } : { path, kind: 'skill', skill };
}

// The files Paul can check without technical knowledge come first.
const ORDER: WorkspaceFile['kind'][] = ['need', 'skill', 'definition', 'other'];

/** The need stays in the factory; publishing copies every other file, whatever it is. */
export function groupsOf(agent: string, paths: string[]): { need: WorkspaceFile[]; published: WorkspaceFile[] } {
    const files = paths.map(path => workspaceFileOf(agent, path)).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
    return { need: files.filter(file => file.kind === 'need'), published: files.filter(file => file.kind !== 'need') };
}

/** The file shown when the address names none. */
export function firstFileOf(agent: string, paths: string[]): string | undefined {
    const { need, published } = groupsOf(agent, paths);
    return [...need, ...published][0]?.path;
}

/** The header a skill starts with, between two "---" lines, is not Markdown: rendered as such, it becomes a title. */
export function splitFrontMatter(content: string): { header?: string; body: string } {
    const match = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(content);
    return match ? { header: match[1], body: content.slice(match[0].length) } : { body: content };
}

const WORKSPACE = 'http://workspace.invalid';

/** The workspace file a link written in another one leads to; undefined when it leads elsewhere, or within the same text. */
export function linkedFileOf(from: string, href: string): string | undefined {
    if (href.startsWith('#')) return undefined;
    try {
        const target = new URL(href, `${WORKSPACE}/${from.split('/').map(encodeURIComponent).join('/')}`);
        return target.origin === WORKSPACE ? decodeURIComponent(target.pathname.slice(1)) : undefined;
    } catch {
        return undefined;
    }
}

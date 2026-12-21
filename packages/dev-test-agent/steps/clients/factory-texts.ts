import type { AppLink } from './factory.ts';

const factoryUiUrl = process.env.FACTORY_UI_URL ?? 'http://localhost:8081';

type Texts = { [key: string]: string | Texts };

/** The name the factory's page gives an app: the text of its key, otherwise its fallback, otherwise the key. */
export async function nameOfApp({ label }: AppLink, language: string): Promise<string> {
    return (await factoryText(label.key, language)) ?? label.fallback ?? label.key;
}

/** The text the factory's page shows for a key: the company's first, then the factory's own. */
export async function factoryText(key: string, language: string): Promise<string | undefined> {
    const company = await readTexts(`/company-locales/${language}.json`);
    return textOf(company, key) ?? textOf(await readTexts(`/locales/${language}/factory.json`), key);
}

// The company may give no text in a language: any answer but its file or a 404 would break the page.
async function readTexts(path: string): Promise<Texts> {
    const response = await fetch(`${factoryUiUrl}${path}`);
    if (response.status === 404) return {};
    if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
    return (await response.json()) as Texts;
}

function textOf(texts: Texts, key: string): string | undefined {
    const found = key.split('.').reduce<string | Texts | undefined>((node, part) => (typeof node === 'object' ? node[part] : undefined), texts);
    return typeof found === 'string' ? found : undefined;
}

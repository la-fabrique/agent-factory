import type { Authorization, Factory, FactoryAgent } from '../application/ports.ts';
import type { FactoryResult } from '../domain/evaluation.ts';

type Reply = { status: number; body: Record<string, unknown> };

const UNREACHABLE = 'factory injoignable';

// The factory's contract for evaluators: it gives an agent to evaluate, checked against its rules, and takes the
// result. Every call carries the person's token: the factory accepts no other.
export class FactoryAgents implements Factory {
    private readonly url: URL;

    constructor(url: URL) {
        this.url = url;
    }

    async agentOf(name: string, as: Authorization): Promise<FactoryAgent | { unknown: string; gone: boolean }> {
        const { status, body } = await this.call('GET', `${this.agentPath(name)}/to-evaluate`, as);
        // Only the factory's own word: a 404 from a wrong address or an older factory must not drop Paul's examples.
        if (status === 404 && body.unknown === true) return { unknown: reasonOf(body, `l'agent « ${name} » n'existe pas dans la factory`), gone: true };
        // Any other 404 (a factory without this route, a proxy) does not say the agent is gone: Paul's examples stay.
        if (status === 404 && typeof body.error === 'string') return { unknown: body.error, gone: false };
        if (typeof body.uid !== 'string') throw new Error(`factory : ${reasonOf(body, `réponse ${status} sans uid`)}`);
        if (status === 409) return { name, uid: body.uid, refusal: reasonOf(body, `l'agent « ${name} » ne peut pas être évalué`) };
        const { digest, llm, tools } = body;
        if (status !== 200 || typeof digest !== 'string' || !isLlm(llm) || !isNames(tools)) throw new Error(`factory : réponse ${status} inattendue`);
        return { name, uid: body.uid, evaluable: { digest, llm, tools } };
    }

    async agentsOf(as: Authorization): Promise<{ name: string; uid: string }[]> {
        const { status, body } = await this.call('GET', '/api/agents', as);
        if (status !== 200 || !Array.isArray(body.agents)) throw new Error(`factory : ${reasonOf(body, `réponse ${status} à la liste des agents`)}`);
        return body.agents.flatMap((agent: unknown) => {
            const { name, uid } = (typeof agent === 'object' && agent !== null ? agent : {}) as { name?: unknown; uid?: unknown };
            return typeof name === 'string' && typeof uid === 'string' ? [{ name, uid }] : [];
        });
    }

    async giveResult(name: string, result: FactoryResult, as: Authorization): Promise<boolean> {
        const { status, body } = await this.call('PUT', `${this.agentPath(name)}/evaluation`, as, result);
        if (status === 404) return false;
        if (status !== 204) throw new Error(`factory : ${reasonOf(body, `réponse ${status} au résultat`)}`);
        return true;
    }

    private agentPath(name: string): string {
        return `/api/agents/${encodeURIComponent(name)}`;
    }

    private async call(method: string, path: string, as: Authorization, body?: unknown): Promise<Reply> {
        const response = await fetch(new URL(path, this.url), {
            method,
            headers: { ...(as === undefined ? {} : { authorization: as }), ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
            body: body === undefined ? undefined : JSON.stringify(body)
        }).catch(() => undefined);
        if (response === undefined) throw new Error(UNREACHABLE);
        const text = await response.text();
        if (response.status === 401 || response.status === 403) throw new Error(`factory : ${reasonOf(parse(text), `accès refusé (HTTP ${response.status})`)}`);
        return { status: response.status, body: parse(text) };
    }
}

function parse(text: string): Record<string, unknown> {
    try {
        const value: unknown = text === '' ? {} : JSON.parse(text);
        return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
    } catch {
        return {};
    }
}

const reasonOf = (body: Record<string, unknown>, fallback: string): string => (typeof body.error === 'string' ? body.error : fallback);

const isNames = (value: unknown): value is string[] => Array.isArray(value) && value.every(item => typeof item === 'string');

const isLlm = (value: unknown): value is { provider: string; models: string[] } =>
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { provider?: unknown }).provider === 'string' &&
    isNames((value as { models?: unknown }).models);

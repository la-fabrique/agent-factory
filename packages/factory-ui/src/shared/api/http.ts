import { fetchAsPerson } from '../model/auth.ts';

// Sent with the person's token; without a session or on a 401, the page leaves to sign in.
export const call = (path: string, init?: RequestInit): Promise<Response> => fetchAsPerson(path, init);

async function failureOf(response: Response): Promise<string> {
    const body = await response.text();
    try {
        // A refusal gives its reason; any other failure, its error.
        const { error, reason } = JSON.parse(body) as { error?: string; reason?: string };
        return error ?? reason ?? body;
    } catch {
        return body || `HTTP ${response.status}`;
    }
}

/** Throws what the factory answers when it refuses the call. */
export async function send(path: string, init?: RequestInit): Promise<Response> {
    const response = await call(path, init);
    if (!response.ok) throw new Error(await failureOf(response));
    return response;
}

export async function readJson<T>(path: string, init?: RequestInit): Promise<T> {
    return (await (await send(path, init)).json()) as T;
}

export const sending = (method: string, body: unknown): RequestInit => ({
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
});

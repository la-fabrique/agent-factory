import { fetchAsPerson } from '../model/auth.ts';

// Sent with the person's token; without a session or on a 401, the page leaves to sign in.
export const call = (path: string, init?: RequestInit): Promise<Response> => fetchAsPerson(path, init);

export async function failureOf(response: Response): Promise<string> {
    const body = await response.text();
    try {
        // A refusal gives its reason; any other failure, its error.
        const { error, reason } = JSON.parse(body) as { error?: string; reason?: string };
        return error ?? reason ?? body;
    } catch {
        return body || `HTTP ${response.status}`;
    }
}

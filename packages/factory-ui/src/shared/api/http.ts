import i18n from 'i18next';
import { currentUser, login } from '../model/auth.ts';

// Sent with the person's token; without a session, the page leaves to sign in.
export async function call(path: string, init: RequestInit = {}): Promise<Response> {
    const user = await currentUser();
    if (!user) {
        await login();
        throw new Error(i18n.t('session.expired'));
    }
    const headers = new Headers(init.headers);
    headers.set('authorization', `Bearer ${user.access_token}`);
    return fetch(path, { ...init, headers });
}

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

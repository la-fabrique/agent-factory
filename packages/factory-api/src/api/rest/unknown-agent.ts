import type { ServerResponse } from 'node:http';
import { sendJson } from '../http/index.ts';

// unknown: an evaluator drops what it kept of the agent only on this word, never on any 404.
export const sendUnknownAgent = (response: ServerResponse, reason: string): void => sendJson(response, 404, { error: reason, unknown: true });

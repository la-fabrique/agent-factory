import { createHash } from 'node:crypto';

/** A fingerprint of a text: two equal digests mean the same text. */
export const digestOf = (text: string): string => createHash('sha256').update(text).digest('hex');

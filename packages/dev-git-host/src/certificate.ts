import { execFileSync } from 'node:child_process';
import { copyFileSync, readFileSync } from 'node:fs';

export const HOST = 'git.dev.internal';
const KEY_FILE = '/tmp/git-host.key';
const CERTIFICATE_FILE = '/tmp/git-host.pem';

/** A new certificate at each start, shared with the clients once complete. */
export function makeCertificate(sharedFile: string): { key: Buffer; cert: Buffer } {
    const args = ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes', '-days', '30'];
    const names = ['-subj', `/CN=${HOST}`, '-addext', `subjectAltName=DNS:${HOST}`];
    execFileSync('openssl', [...args, ...names, '-keyout', KEY_FILE, '-out', CERTIFICATE_FILE], { stdio: 'pipe' });
    copyFileSync(CERTIFICATE_FILE, sharedFile);
    return { key: readFileSync(KEY_FILE), cert: readFileSync(CERTIFICATE_FILE) };
}

import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { OpenBaoToolAccess } from '../src/modules/evaluations/adapters/openbao-tool-access.ts';

describe('the access of a company tool in the vault', () => {
    let vault: Server;
    let url: URL;
    const tokens: (string | undefined)[] = [];

    before(async () => {
        vault = createServer((request, response) => {
            tokens.push(request.headers['x-vault-token'] as string | undefined);
            const reply = (status: number, body: object) => response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
            if (request.url === '/v1/company-tools/data/leave-balances') reply(200, { data: { data: { PAYROLL_KEY_RO: 'key-1', PORT: 8443 } } });
            else if (request.url === '/v1/company-tools/data/unentered') reply(404, { errors: [] });
            else reply(404, { errors: ['no handler for route'] });
        });
        await new Promise<void>(resolve => vault.listen(0, '127.0.0.1', resolve));
        url = new URL(`http://127.0.0.1:${(vault.address() as AddressInfo).port}/`);
    });
    after(() => vault.close());

    const access = (mount = 'company-tools') => new OpenBaoToolAccess({ url, token: 'evaluator-token', mount });

    it('reads every value the IT entered, as text, with its own token', async () => {
        assert.deepEqual(await access().accessOf('leave-balances'), { PAYROLL_KEY_RO: 'key-1', PORT: '8443' });
        assert.equal(tokens.at(-1), 'evaluator-token');
    });

    it('gives no access for a tool the IT entered nothing for', async () => {
        assert.deepEqual(await access().accessOf('unentered'), {});
    });

    it('fails when the mount is missing rather than evaluate without access', async () => {
        await assert.rejects(access('missing').accessOf('leave-balances'));
    });
});

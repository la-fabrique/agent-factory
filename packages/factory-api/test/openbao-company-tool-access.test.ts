import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { OpenBaoCompanyToolAccess } from '../src/modules/publication/adapters/openbao-company-tool-access.ts';

describe('the access of a company tool read in the vault', () => {
    let vault: Server;
    let status = 200;
    let url: URL;
    let data: unknown = { subkeys: { PAYROLL_KEY_RO: null, PAYROLL_API_URL: null } };

    before(async () => {
        vault = createServer((request, response) => {
            if (request.headers['x-vault-token'] !== 'factory-token') return void response.writeHead(403).end();
            const found = request.url?.startsWith('/v1/company-tools/subkeys/leave-balances') ?? false;
            response.writeHead(found ? status : 404, { 'content-type': 'application/json' });
            response.end(JSON.stringify({ data }));
        });
        await new Promise<void>(resolve => vault.listen(0, '127.0.0.1', resolve));
        url = new URL(`http://127.0.0.1:${(vault.address() as AddressInfo).port}`);
    });
    after(() => vault.close());

    const access = () => new OpenBaoCompanyToolAccess({ url, token: 'factory-token', mount: 'company-tools' });

    it('gives the names of the values the IT entered, never a value', async () => {
        status = 200;
        assert.deepEqual(await access().enteredVariablesOf('leave-balances'), ['PAYROLL_KEY_RO', 'PAYROLL_API_URL']);
    });

    it('gives none for a tool the IT entered nothing for', async () => {
        assert.deepEqual(await access().enteredVariablesOf('payroll-data'), []);
    });

    it('gives none for an entry without a value', async () => {
        const entered = data;
        data = {};
        assert.deepEqual(await access().enteredVariablesOf('leave-balances'), []);
        data = entered;
    });

    it('fails when the vault cannot be reached', async () => {
        const down = new OpenBaoCompanyToolAccess({ url: new URL('http://127.0.0.1:1'), token: 'factory-token', mount: 'company-tools' });
        await assert.rejects(down.enteredVariablesOf('leave-balances'), /vault unreachable/);
    });

    it('fails when the vault refuses to answer', async () => {
        status = 503;
        await assert.rejects(access().enteredVariablesOf('leave-balances'), /HTTP 503/);
    });
});

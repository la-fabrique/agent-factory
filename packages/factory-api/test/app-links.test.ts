import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { readAppLinksFile } from '../src/modules/app-links/adapters/app-links-file.ts';
import { parseAppLinks } from '../src/modules/app-links/domain/app-link.ts';
import { ListAppLinks } from '../src/modules/app-links/index.ts';

const intranet = { label: { key: 'appLinks.intranet', fallback: 'Intranet' }, url: 'https://intranet.example.com/' };
const monitoring = { label: { key: 'appLinks.monitoring' }, url: 'https://monitoring.example.com/', icon: 'activity', newTab: true, groups: ['it'] };
const shownTo = (groups: string[], links: unknown[] = [intranet, monitoring]) =>
    JSON.parse(JSON.stringify(new ListAppLinks(parseAppLinks(links)).ofGroups(groups)));

describe('links to other apps', () => {
    it('shows a link meant for some groups to their members only, without naming the groups', () => {
        const { groups: _, ...shown } = monitoring;
        assert.deepEqual(shownTo(['it']), [intranet, shown]);
        assert.deepEqual(shownTo(['human-resources']), [intranet]);
    });

    it('shows a link meant for several groups to a member of one of them', () => {
        assert.equal(shownTo(['it'], [{ ...monitoring, groups: ['it', 'human-resources'] }]).length, 1);
    });

    it('shows a link without groups to a person in no group', () => {
        assert.deepEqual(shownTo([]), [intranet]);
    });

    it('refuses an address that is not a web address, naming the link', () => {
        for (const url of [
            'javascript:alert(1)',
            'data:text/html,x',
            'intranet.example.com',
            'https://',
            '',
            undefined,
            ['https://a.example'],
            'javascript:alert(1)//https://a.example'
        ])
            assert.throws(() => parseAppLinks([{ ...intranet, url }]), /"appLinks.intranet": url must be an http or https address/);
    });

    it('refuses an empty list of groups, which would show the link to no one', () => {
        assert.throws(() => parseAppLinks([{ ...monitoring, groups: [] }]), /shown to no one/);
    });

    it('refuses an unknown field, such as a misspelled groups, which would show the link to everyone', () => {
        const { groups, ...forEveryone } = monitoring;
        assert.throws(() => parseAppLinks([{ ...forEveryone, group: groups }]), /"appLinks.monitoring": unknown field "group"/);
        assert.throws(() => parseAppLinks([{ ...intranet, label: { key: 'a', fallbak: 'A' } }]), /unknown field "fallbak"/);
    });

    it('refuses a content that is not a list, a link without a label key and values of another type', () => {
        assert.throws(() => parseAppLinks({}), /a list is expected/);
        for (const entry of [null, 'intranet', { url: intranet.url }, { ...intranet, label: { key: ' ' } }])
            assert.throws(() => parseAppLinks([entry]), /#1: label.key is required/);
        assert.throws(() => parseAppLinks([{ ...intranet, label: { key: 'a', fallback: 1 } }]), /label.fallback must be a text/);
        assert.throws(() => parseAppLinks([{ ...intranet, icon: 3 }]), /icon must be a text/);
        assert.throws(() => parseAppLinks([{ ...intranet, newTab: 'yes' }]), /newTab must be true or false/);
        assert.throws(() => parseAppLinks([{ ...intranet, groups: 'it' }]), /groups must be a list/);
        assert.throws(() => parseAppLinks([{ ...intranet, groups: [1] }]), /groups must be a list/);
    });
});

describe('the file of the links to other apps', () => {
    it('gives no link when the deployment names no file', async () => {
        assert.deepEqual(await readAppLinksFile(undefined), []);
    });

    it('stops on a missing or faulty file, naming it', async () => {
        const folder = await mkdtemp(join(tmpdir(), 'app-links-'));
        try {
            const path = join(folder, 'app-links.json');
            await assert.rejects(readAppLinksFile(path), /app-links\.json/);
            await writeFile(path, 'not json');
            await assert.rejects(readAppLinksFile(path), /app-links\.json/);
            await writeFile(path, JSON.stringify([intranet]));
            assert.equal((await readAppLinksFile(path)).length, 1);
        } finally {
            await rm(folder, { recursive: true });
        }
    });
});

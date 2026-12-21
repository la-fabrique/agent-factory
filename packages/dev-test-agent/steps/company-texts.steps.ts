import assert from 'node:assert/strict';
import { Given, Then } from '@cucumber/cucumber';
import { factoryText, nameOfApp } from './clients/factory-texts.ts';
import type { ScenarioWorld } from './world.ts';

const LANGUAGES: Record<string, string> = { French: 'fr', English: 'en' };

Given(/^the factory speaks (French|English) to (?:Paul|Jean)$/, function (this: ScenarioWorld, language: string) {
    this.language = LANGUAGES[language] ?? this.language;
});

Then('the factory names the app {quoted} {quoted}', async function (this: ScenarioWorld, app: string, name: string) {
    const link = this.settings?.appLinks.find(({ label }) => label.fallback === app);
    assert.ok(link !== undefined, `other apps: ${JSON.stringify(this.settings?.appLinks)}`);
    assert.equal(await nameOfApp(link, this.language), name);
});

Then('the menu of the factory gathers the other apps under {quoted}', async function (this: ScenarioWorld, title: string) {
    assert.equal(await factoryText('shell.otherApps', this.language), title);
});

Then('the menu of the factory keeps its own text {quoted}', async function (this: ScenarioWorld, text: string) {
    assert.equal(await factoryText('shell.navigation', this.language), text);
});

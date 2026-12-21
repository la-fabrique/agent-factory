import { expect } from '@playwright/test';
import { Given, Then } from './fixtures.ts';

const LANGUAGES: Record<string, string> = { French: 'fr-FR', English: 'en-US' };
const APP_ADDRESSES: Record<string, string> = { Intranet: 'http://intranet.example.com/', 'Agent monitoring': 'http://monitoring.example.com/' };

Given(/^the factory speaks (French|English) to (?:Paul|Jean)$/, async ({ page }, language: string) => {
    await page.addInitScript(locale => Object.defineProperty(navigator, 'languages', { get: () => [locale] }), LANGUAGES[language]);
});

Then('the factory names the app {string} {string}', async ({ page }, app: string, name: string) => {
    await expect(page.locator(`a[href="${APP_ADDRESSES[app]}"]`)).toHaveText(name);
});

Then('the menu of the factory gathers the other apps under {string}', async ({ page }, title: string) => {
    const otherApps = page.getByRole('navigation', { name: title, exact: true });
    await expect(otherApps.locator(`a[href="${APP_ADDRESSES.Intranet}"]`)).toBeVisible();
});

Then('the menu of the factory keeps its own text {string}', async ({ page }, text: string) => {
    await expect(page.getByRole('navigation', { name: text, exact: true })).toBeVisible();
});

import { expect, type Page } from '@playwright/test';

/** Signs a person of the development realm in, whose password is their username, on the way to a page. */
export async function signIn(page: Page, username: string, path: string): Promise<void> {
    await page.goto(path);
    await page.waitForURL(/\/realms\/agents\/protocol\/openid-connect\/auth/);
    await page.locator('#username').fill(username);
    await page.locator('#password').fill(username);
    await page.locator('#kc-login').click();
    await expect(page.getByTestId('current-user')).toContainText(username, { ignoreCase: true });
}

import fs from "fs";
import path from "path";

export async function login(
    page,
    username,
    password,
    loginButtonIdentifier,
) {
    console.log('Login attempt started');
    try {
        await page.waitForSelector(username.usernameIdentifier, { visible: true });
        await page.type(username.usernameIdentifier, username.username);
        await page.type(password.passwordIdentifier, password.password);
        await page.click(loginButtonIdentifier);
    } catch (error) {
        console.error('Login error:', error);
    }

}

export async function loginWithMerchant(
    page,
    merchant,
    username,
    password,
    loginButtonIdentifier,
) {
    console.log('Login attempt started');
    try {
        await page.waitForSelector(username.usernameIdentifier, { visible: true });
        await page.type(merchant.merchantIdentifier, merchant.merchant);
        await page.type(username.usernameIdentifier, username.username);
        await page.type(password.passwordIdentifier, password.password);
        await page.click(loginButtonIdentifier);
        await page.waitForTimeout(2000);
    } catch (error) {
        console.error('Login error:', error);
    }
}
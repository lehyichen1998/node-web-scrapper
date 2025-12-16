import { login } from "../utils/webscraper-helpers.mjs";
import { ReportingAdapter } from "../adapters/adapters.mjs";
import pg from 'pg';
import { v4 as uuidv4 } from 'uuid';
import dbConfig from '../services/db-config.mjs';
import fetch from 'node-fetch';

export async function logPublicIp() {
    try {
        const response = await fetch('https://checkip.amazonaws.com');
        const ip = (await response.text()).trim();
        console.log(`Public IP address: ${ip}`);
    } catch (err) {
        console.error("Failed to get public IP address:", err.message);
    }
}

export class ZotaPayAdapter extends ReportingAdapter {
    constructor(secrets) {
        super("https://dashboard.zota.com/", secrets);
        this.dbPool = new pg.Pool(dbConfig);

        this.dbPool.on('error', (err, client) => {
            console.error('ZotaPayAdapter: Unexpected error on idle PostgreSQL client', err.message, err.stack);
        });
    }

    async #extractBalanceAndCurrency(page, selector) {
        try {
            await page.waitForSelector(selector, { visible: true, timeout: 30000 });
            const balanceTextWithCurrency = await page.$eval(selector, el => el.textContent.trim());

            if (balanceTextWithCurrency) {
                const normalizedText = balanceTextWithCurrency.replace(/\s+/g, ' ').replace(/[^\x20-\x7E]+/g, '').trim();
                const balanceMatch = normalizedText.match(/([0-9.,]+)\s*([A-Z]{3})?/i);

                let balance = null;
                let currency = null;

                if (balanceMatch) {
                    balance = parseFloat(balanceMatch[1].replace(/,/g, ''));
                    currency = (balanceMatch[2] || 'USD').toUpperCase();
                } else {
                    const fallback = normalizedText.replace(/[^0-9.,]/g, '');
                    balance = parseFloat(fallback.replace(/,/g, ''));
                    currency = "USD";
                }

                if (!isNaN(balance)) {
                    return { balance, currency };
                }
            }
        } catch (error) {
            console.warn(`ZotaPayAdapter: Error extracting from selector "${selector}": ${error.message}`);
        }

        return null;
    }

    async #saveBalancesToPostgres(balances) {
        let client;
        try {
            client = await this.dbPool.connect();

            for (const balanceEntry of balances) {
                if (balanceEntry.balance !== null) {
                    const selectSql = `
                        SELECT "Id" FROM "PspBalanceScrapers"
                        WHERE "PaymentProvider" = $1 AND "Wallet" = $2;
                    `;
                    const selectValues = ['ZotaPay', balanceEntry.wallet];
                    const existingRecordResult = await client.query(selectSql, selectValues);

                    if (existingRecordResult.rows.length > 0) {
                        const updateSql = `
                            UPDATE "PspBalanceScrapers"
                            SET "Balance" = $1, "Currency" = $2, "UpdatedAt" = NOW()
                            WHERE "PaymentProvider" = $3 AND "Wallet" = $4;
                        `;
                        const updateValues = [
                            balanceEntry.balance,
                            balanceEntry.currency,
                            'ZotaPay',
                            balanceEntry.wallet
                        ];
                        await client.query(updateSql, updateValues);
                    } else {
                        const insertSql = `
                            INSERT INTO "PspBalanceScrapers" ("Id", "PaymentProvider", "Wallet", "Balance", "Currency", "UpdatedAt")
                            VALUES ($1, $2, $3, $4, $5, $6)
                        `;
                        const insertValues = [
                            uuidv4(),
                            'ZotaPay',
                            balanceEntry.wallet,
                            balanceEntry.balance,
                            balanceEntry.currency,
                            new Date()
                        ];
                        await client.query(insertSql, insertValues);
                    }
                }
            }
        } catch (dbError) {
            console.error("ZotaPayAdapter Error: Failed to save to PostgreSQL:", dbError);
            throw dbError;
        } finally {
            if (client) client.release();
        }
    }

    async getBalances(page) {
        try {
            await page.goto(this.baseUrl, { waitUntil: "networkidle2" });
            await login(
                page,
                { username: this.secrets.ZotaPayUsername, usernameIdentifier: "#username" },
                { password: this.secrets.ZotaPayPassword, passwordIdentifier: "#password" },
                'button[type="submit"]'
            );

            await page.waitForSelector('.text-base.text-colorStrong-700 span', { timeout: 15000 });
        } catch (err) {
            console.error("ZotaPayAdapter Error during login or navigation:", err);
            return null;
        }

        try {
            const allBalances = [];

            const zotaPayInfo = await this.#extractBalanceAndCurrency(page, '.text-base.text-colorStrong-700 span');
            if (zotaPayInfo && zotaPayInfo.balance !== null) {
                allBalances.push({
                    provider: "ZotaPay",
                    wallet: "ZotaPay",
                    balance: zotaPayInfo.balance,
                    currency: zotaPayInfo.currency
                });
            } else {
                allBalances.push({ provider: "ZotaPay", wallet: "ZotaPay", balance: null, currency: null });
            }
            console.log("ZotaPayAdapter allBalances:", JSON.stringify(allBalances, null, 2));

            if (allBalances.length > 0) {
                await this.#saveBalancesToPostgres(allBalances);
            }

            return allBalances;
        } catch (err) {
            console.error("ZotaPayAdapter Error during balance retrieval or DB saving:", err);
            return null;
        }
    }

    async closeDbConnection() {
        await this.dbPool.end();
    }
}

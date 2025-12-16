import { loginWithMerchant } from "../utils/webscraper-helpers.mjs";
import { ReportingAdapter } from "./adapters.mjs";
import pg from 'pg';
import { v4 as uuidv4 } from 'uuid';
import dbConfig from '../services/db-config.mjs';

export class PaymentAsiaAdapter extends ReportingAdapter {
    constructor(secrets) {
        super("https://merchant.pa-sys.com/user/sign-in", secrets);
        this.dbPool = new pg.Pool(dbConfig);

        this.dbPool.on('error', (err, client) => {
            console.error('PaymentAsiaAdapter: Unexpected error on idle PostgreSQL client', err.message, err.stack);
        });
    }

    async #extractBalanceAndCurrency(page, selector) {
        try {
            await page.waitForSelector(selector, { timeout: 10000 });
            return await page.evaluate((sel) => {
                const widget = document.querySelector(sel);
                if (widget) {
                    const currencyElement = widget.querySelector('.widget-thumb-subtitle');
                    const balanceElement = widget.querySelector('.widget-thumb-body-stat');

                    const currency = currencyElement ? currencyElement.textContent.trim() : null;
                    let balanceText = null;

                    if (balanceElement) {
                        balanceText = balanceElement.getAttribute('data-value');
                        if (!balanceText) {
                            balanceText = balanceElement.textContent.trim();
                        }
                    }

                    return { balance: balanceText, currency: currency };
                }
                return null;
            }, selector);
        } catch (error) {
            console.warn(`PaymentAsiaAdapter: Selector "${selector}" not found or timed out. Skipping extraction for this wallet.`);
            return null;
        }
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
                    const selectValues = [balanceEntry.provider, balanceEntry.wallet];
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
                            balanceEntry.provider,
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
                            balanceEntry.provider,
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
            console.error("PaymentAsiaAdapter Error: Failed to process balances to PostgreSQL:", dbError);
            throw dbError;
        } finally {
            if (client) client.release();
        }
    }

    async getBalances(page) {
        try {
            await page.goto(this.baseUrl, { waitUntil: "networkidle2" });
            await loginWithMerchant(
                page,
                {
                    merchant: this.secrets.PaymentAsiaMerchant,
                    merchantIdentifier: "#merchant_id",
                },
                {
                    username: this.secrets.PaymentAsiaUsername,
                    usernameIdentifier: "#username",
                },
                {
                    password: this.secrets.PaymentAsiaPassword,
                    passwordIdentifier: 'input[name="password"]',
                },
                'button[type="submit"]'
            );
        }
        catch (err) {
            console.error("PaymentAsiaAdapter Error during login or navigation:", err);
            return null;
        }

        try {
            const allBalances = [];
            const provider = "PaymentAsia";

            const getWalletBalance = async (page, walletName, url, selector) => {
                await page.goto(url);
                const walletInfo = await this.#extractBalanceAndCurrency(page, selector);

                if (walletInfo && walletInfo.balance && walletInfo.currency) {
                    const parsedBalance = parseFloat(walletInfo.balance.replace(/,/g, ''));
                    const balanceEntry = {
                        provider: provider,
                        wallet: walletName,
                        balance: parsedBalance,
                        currency: walletInfo.currency
                    };
                    allBalances.push(balanceEntry);
                } else {
                    allBalances.push({ provider: provider, wallet: walletName, balance: null, currency: null });
                }
            };

            const walletsToScrape = [
                { name: "DokuV2", url: "https://merchant.pa-sys.com/wallet/dokuv2", selector: '.widget-thumb-body' },
                { name: "DragonPay", url: "https://merchant.pa-sys.com/wallet/dragonpay", selector: '.widget-thumb-body' },
                { name: "VA FPX", url: "https://merchant.pa-sys.com/wallet/gate8fpx", selector: '.widget-thumb-body' },
                { name: "SaPay", url: "https://merchant.pa-sys.com/wallet/sapay", selector: '.widget-thumb-body' },
                { name: "Shop2Pay", url: "https://merchant.pa-sys.com/wallet/shop2pay", selector: '.widget-thumb-body' },
                { name: "VNPAY", url: "https://merchant.pa-sys.com/wallet/vnpay", selector: '.widget-thumb-body' },
            ];

            for (const wallet of walletsToScrape) {
                await getWalletBalance(page, wallet.name, wallet.url, wallet.selector);
            }
            console.log("PaymentAsiaAdapter allBalances:", JSON.stringify(allBalances, null, 2));

            if (allBalances.length > 0) {
                await this.#saveBalancesToPostgres(allBalances);
            }

            return allBalances;

        } catch (err) {
            console.error("PaymentAsiaAdapter Error during balance retrieval:", err);
            return null;
        }
    }

    async closeDbConnection() {
        await this.dbPool.end();
    }
}
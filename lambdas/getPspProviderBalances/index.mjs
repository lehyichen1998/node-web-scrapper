import puppeteer from "puppeteer";
import { getAdapter } from "./services/adapterResolvers.mjs";

let chromium;
let isLambda = !!process.env.AWS_LAMBDA_FUNCTION_NAME;

if (isLambda) {
  const mod = await import("@sparticuz/chromium");
  chromium = mod.default;
}

export async function handler(event) {
  console.log("Handler start");
  console.log("Received event:", JSON.stringify(event, null, 2));

  const providersToProcess =
    Array.isArray(event) && event.length > 0
      ? event
      : [
          { provider: "zotapay" },
          { provider: "paymentasia" },
        ];

  let allBalances = {};

  for (const providerObject of providersToProcess) {
    const provider = providerObject.provider;

    if (!provider) {
      console.error("Error: Missing 'provider' in event item. Skipping.");
      continue;
    }

    let browser;

    try {
      const launchOptions = isLambda
        ? {
            args: [...chromium.args, "--no-sandbox", "--disable-setuid-sandbox"],
            executablePath: await chromium.executablePath(),
            headless: true,
          }
        : {
            headless: true,
            args: ["--no-sandbox", "--disable-setuid-sandbox"],
          };

      browser = await puppeteer.launch(launchOptions);
      console.log(`Browser launched for ${provider}`);

      const page = await browser.newPage();
      console.log(`Page opened for ${provider}`);

      const adapter = await getAdapter(provider);
      const balances = await adapter.getBalances(page);

      allBalances[provider] = balances;

    } catch (err) {
      console.error(`Handler Error for ${provider}:`, err);
    } finally {
      if (browser) await browser.close();
      console.log(`Browser closed for ${provider}.`);
    }
  }

  return {
    statusCode: 200,
    body: JSON.stringify(allBalances),
  };
}

if (process.argv[1].endsWith("index.mjs")) {
  const event = [
    { provider: "zotapay" },
    { provider: "paymentasia" }
  ];

  const result = await handler(event);
  console.log("Lambda result:", JSON.stringify(result, null, 2));
}
// 1.
import { ZotaPayAdapter } from "../adapters/ZotaPayAdapter.mjs"
import { PaymentAsiaAdapter } from "../adapters/PaymentAsiaAdapter.mjs"
import { getSecrets } from "./secretsManagerService.mjs";
import { logPublicIp } from "../adapters/ZotaPayAdapter.mjs";

export async function getAdapter(provider) {
    if (!provider || typeof provider !== 'string' || provider.trim() === '') {
        throw new Error("Invalid or missing 'provider' specified.");
    }
    await logPublicIp();

    const normalizedProvider = provider.toUpperCase();

    switch (normalizedProvider) {
        case "ZOTAPAY":
            const zotapay_secrets = await getSecrets("BbmTech.Treasury.Api__ZotaPaySettings");
            return new ZotaPayAdapter(zotapay_secrets);
        case "PAYMENTASIA":
            const paymentasia_secrets = await getSecrets("BbmTech.Treasury.Api__PaymentAsiaSettings");
            return new PaymentAsiaAdapter(paymentasia_secrets);
        default:
            throw new Error(`Unsupported provider: ${provider}`);
    }
}
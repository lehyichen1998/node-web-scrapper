import {
	SecretsManagerClient,
	GetSecretValueCommand,
} from "@aws-sdk/client-secrets-manager";

const client = new SecretsManagerClient({
	region: "ap-southeast-2",
});

const Db_SECRET_ID = "BbmTech.Treasury.Api__DbCredentials";

let cachedSecrets;

export const getSecrets = async (secret_ID) => {

	try {
		const command = new GetSecretValueCommand({
			SecretId: secret_ID,
		});

		const response = await client.send(command);

		if (response.SecretString) {
			cachedSecrets = JSON.parse(response.SecretString);
			return JSON.parse(response.SecretString);
		} else {
			throw new Error("SecretString is missing in the retrieved secret");
		}
	} catch (error) {
		console.error("Error object:", error);
		throw new Error(`Could not retrieve secrets: ${error.message}`);
	}
};

export const getDbSecrets = async () => {
	if (cachedSecrets) {
		return cachedSecrets;
	}

	try {
		const command = new GetSecretValueCommand({
			SecretId: Db_SECRET_ID,
		});

		const response = await client.send(command);

		if (response.SecretString) {
			cachedSecrets = JSON.parse(response.SecretString);
			return cachedSecrets;
		} else {
			throw new Error("SecretString is missing in the retrieved secret");
		}
	} catch (error) {
		console.error("Error object:", error);
		throw new Error(`Could not retrieve secrets: ${error.message}`);
	}
};
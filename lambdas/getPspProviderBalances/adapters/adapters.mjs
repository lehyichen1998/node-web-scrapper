export class ReportingAdapter {
	constructor(baseUrl, secrets) {
		this.baseUrl = baseUrl;
		this.secrets = secrets;
	}

	async getBalances(page) {
		throw new Error("Method not implemented");
	}
}
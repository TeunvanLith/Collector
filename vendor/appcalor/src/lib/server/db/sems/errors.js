// Only fixed messages/codes leave the server; never forward a driver's message or URI.
export function semsFailureDetails(failure, stage = 'storage') {
	if (failure?.semsDiagnostic) return failure.semsDiagnostic;
	const errors = [];
	const pending = [failure];
	while (pending.length && errors.length < 20) {
		const current = pending.shift();
		if (!current || errors.includes(current)) continue;
		errors.push(current);
		pending.push(current.cause, current.reason?.error);
		if (current.reason?.servers instanceof Map) {
			for (const server of [...current.reason.servers.values()].slice(0, 10)) pending.push(server.error);
		}
	}
	const codes = errors.map(error => error.code);
	// Inspect messages only to select fixed explanations; never return the message itself.
	const matches = pattern => errors.some(error => pattern.test(String(error.message ?? '')));
	const knownNames = ['Error', 'TypeError', 'MongoServerError', 'MongoServerSelectionError', 'MongoNetworkError', 'MongoNetworkTimeoutError', 'MongoParseError', 'MongoAPIError', 'MongoInvalidArgumentError', 'MongoRuntimeError', 'MongoCompatibilityError'];
	const driverType = errors.map(error => error.name).find(name => knownNames.includes(name)) ?? 'Error';
	const driverCode = codes.find(code => Number.isSafeInteger(code) || ['ENOTFOUND', 'EAI_AGAIN', 'ENODATA', 'ESERVFAIL', 'ETIMEOUT', 'ETIMEDOUT', 'ECONNREFUSED', 'ECONNRESET'].includes(code)) ?? null;
	let code = 'UNKNOWN';
	let message = `SEMS-opslag mislukt (${driverType}${driverCode !== null ? `, code ${driverCode}` : ''}). Controleer de serverdiagnostiek.`;
	if (codes.includes('SEMS_URI_MISSING')) {
		code = 'CONFIGURATION'; message = 'MONGODB_URI_SEMS ontbreekt in het draaiende serverproces. Herstart de server na het instellen.';
	} else if (codes.includes(18) || matches(/bad auth|authentication failed|authentication failure|unable to authenticate|auth failed/i)) {
		code = 'AUTHENTICATION'; message = 'Aanmelden bij SEMS mislukt. Controleer de databasegebruiker, het wachtwoord en authSource in de URI.';
	} else if (codes.includes(13) || matches(/not authorized on|not authorized to execute|unauthorized/i)) {
		code = 'PERMISSION'; message = 'De SEMS-gebruiker heeft onvoldoende databaserechten. Controleer lees-, schrijf- en indexrechten op de gekozen SEMS-database (standaard sems_test).';
	} else if (codes.includes(20) && stage === 'transaction') {
		code = 'TRANSACTIONS'; message = 'De SEMS-server accepteert deze transactie niet. Historieopslag vereist een replica set of Atlas-cluster.';
	} else if (codes.some(code => [85, 86].includes(code))) {
		code = 'INDEX_CONFLICT'; message = 'Een bestaande SEMS-index heeft afwijkende instellingen. Laat de indexconfiguratie controleren; bestaande data zijn niet verwijderd.';
	} else if (errors.some(error => /querySrv|queryTxt|getaddrinfo/i.test(String(error.syscall ?? ''))) || matches(/querySrv|queryTxt|getaddrinfo/) || codes.some(code => ['ENOTFOUND', 'EAI_AGAIN', 'ENODATA', 'ESERVFAIL'].includes(code))) {
		code = 'DNS'; message = 'De databasehostnaam kan niet via DNS worden opgezocht. Controleer DNS en netwerktoegang op de server.';
	} else if (errors.some(error => error.name === 'MongoParseError')) {
		code = 'URI'; message = 'De SEMS-verbindings-URI is ongeldig. Controleer de URI en de codering van bijzondere tekens in de inloggegevens.';
	} else if (codes.some(code => typeof code === 'string' && /^(?:ERR_SSL_|ERR_TLS_|CERT_|DEPTH_ZERO_SELF_SIGNED_CERT|UNABLE_TO_VERIFY_LEAF_SIGNATURE)/.test(code))) {
		code = 'TLS'; message = 'De beveiligde verbinding met SEMS wordt geweigerd. Controleer certificaten, systeemtijd en eventuele TLS-inspectie; schakel certificaatcontrole niet uit.';
	} else if (errors.some(error => ['MongoServerSelectionError', 'MongoNetworkError', 'MongoNetworkTimeoutError'].includes(error.name)) || codes.some(code => ['ETIMEOUT', 'ETIMEDOUT', 'ECONNREFUSED', 'ECONNRESET'].includes(code))) {
		code = 'NETWORK'; message = 'De SEMS-server is niet bereikbaar. Controleer DNS, firewall en de IP-toegangslijst van de database.';
	}
	return { code, stage, message, driverType, driverCode };
}

// Standalone Node defaults to process.env. SvelteKit supplies its private runtime
// environment explicitly, including Vite's local .env values; no framework import here.
export let databaseEnvironment = process.env;
export function configureDatabaseEnvironment(environment) {
 databaseEnvironment = environment;
}

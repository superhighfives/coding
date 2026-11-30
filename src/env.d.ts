// Secrets, set with `wrangler secret put` (or .dev.vars locally). Not in
// wrangler.jsonc, so `wrangler types` doesn't know about them.
declare namespace Cloudflare {
	interface Env {
		ANTHROPIC_API_KEY?: string;
		ANTHROPIC_BASE_URL?: string;
		ANTHROPIC_WORKSPACE_ID?: string;
		CRON_SECRET?: string;
	}
}

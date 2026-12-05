import entry from "@tanstack/react-start/server-entry";
import { appDeps } from "#/lib/context";
import { sendDaily } from "#/lib/daily";
import { handleInbound } from "#/lib/inbound";

/**
 * Worker entry: TanStack Start handles fetch (the web view, server functions,
 * /api/cron/daily); `scheduled` sends the daily question; `email` takes
 * replies from Email Routing.
 */
export default {
	fetch: (request) => entry.fetch(request),
	scheduled(_controller, env, ctx) {
		const deps = appDeps(env);
		ctx.waitUntil(sendDaily(deps).then((r) => console.log("daily", r)));
	},
	async email(message, env) {
		console.log("inbound", await handleInbound({ message, ...appDeps(env) }));
	},
} satisfies ExportedHandler<Cloudflare.Env>;

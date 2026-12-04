import entry from "@tanstack/react-start/server-entry";
import { appDeps } from "#/lib/context";
import { prepareNext, sendDaily } from "#/lib/daily";
import { handleInbound } from "#/lib/inbound";

/**
 * Worker entry: TanStack Start handles fetch (the web view, server functions,
 * /api/cron/daily); `scheduled` sends the daily question and writes the next lessons; `email` takes
 * replies from Email Routing.
 */
export default {
	fetch: (request) => entry.fetch(request),
	scheduled(_controller, env, ctx) {
		const deps = appDeps(env);
		// The cron has 15 minutes; writing the next lessons uses what's left.
		ctx.waitUntil(
			sendDaily(deps)
				.then((r) => console.log("daily", r))
				.then(() => prepareNext(deps))
				.then((ids) => console.log("lessons ahead", ids)),
		);
	},
	async email(message, env) {
		console.log("inbound", await handleInbound({ message, ...appDeps(env) }));
	},
} satisfies ExportedHandler<Cloudflare.Env>;

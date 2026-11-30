import { createFileRoute } from "@tanstack/react-router";
import { appDeps } from "#/lib/context";
import { sendDaily } from "#/lib/daily";

/**
 * Sends the daily question on demand, guarded by `x-cron-secret`. The cron
 * trigger calls sendDaily directly (src/server.ts); this is for testing.
 */
export const Route = createFileRoute("/api/cron/daily")({
	server: {
		handlers: {
			POST: async ({ request }) => {
				const deps = appDeps();
				const secret = deps.env.CRON_SECRET;
				if (!secret || request.headers.get("x-cron-secret") !== secret) {
					return Response.json({ error: "unauthorized" }, { status: 401 });
				}
				return Response.json(await sendDaily(deps));
			},
		},
	},
});

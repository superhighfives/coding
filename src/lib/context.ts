import { env as workerEnv } from "cloudflare:workers";
import { getDb } from "#/db";
import { createGrader } from "./grader";

/** The real dependencies, from the Worker's bindings. */
export function appDeps(env: Cloudflare.Env = workerEnv) {
	return {
		db: getDb(env.DB),
		grade: createGrader({
			apiKey: env.ANTHROPIC_API_KEY,
			baseURL: env.ANTHROPIC_BASE_URL,
			workspaceId: env.ANTHROPIC_WORKSPACE_ID,
		}),
		env,
	};
}

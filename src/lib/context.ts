import { env as workerEnv } from "cloudflare:workers";
import { getDb } from "#/db";
import { createConceptWriter, createDiscussant } from "./discuss";
import { createGrader } from "./grader";
import { createGuideWriter } from "./guide";
import { createTutor } from "./tutor";

/** The real dependencies, from the Worker's bindings. */
export function appDeps(env: Cloudflare.Env = workerEnv) {
	const claude = {
		apiKey: env.ANTHROPIC_API_KEY,
		baseURL: env.ANTHROPIC_BASE_URL,
		workspaceId: env.ANTHROPIC_WORKSPACE_ID,
	};
	return {
		db: getDb(env.DB),
		grade: createGrader(claude),
		writeGuide: createGuideWriter(claude),
		tutor: createTutor(claude),
		writeConcepts: createConceptWriter(claude),
		discuss: createDiscussant(claude),
		env,
	};
}

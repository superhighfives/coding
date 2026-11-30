import type { HelpLevel, HelpUse } from "#/db/schema";
import type { Skill } from "./questions-md";

/**
 * Training wheels fade per skill. A score of 4 or more counts towards a skill
 * if it was earned with light help or none (primer, starter, hints), so
 * leaning on the walkthrough or the tutor can't fast-forward you.
 *
 * - full: primer and starter code come with the question
 * - light: starter code only
 * - off: nothing up front
 *
 * The walkthrough, tutor, primer and starter are always there on request.
 */

export type Tier = "full" | "light" | "off";

export const LIGHT_AT = 2; // solid scores before the primer stops coming
export const OFF_AT = 4; // solid scores before the starter stops coming

export interface ScoredAttempt {
	skills: Skill[];
	score: number;
	help: HelpLevel;
}

/** Solid (4+, not heavily helped) scores per skill. */
export function skillCounts(history: ScoredAttempt[]): Map<Skill, number> {
	const counts = new Map<Skill, number>();
	for (const a of history) {
		if (a.score < 4 || a.help === "heavy") continue;
		for (const s of a.skills) counts.set(s, (counts.get(s) ?? 0) + 1);
	}
	return counts;
}

export function tierForCount(n: number): Tier {
	if (n >= OFF_AT) return "off";
	if (n >= LIGHT_AT) return "light";
	return "full";
}

/** A question gets the help its least-practised skill needs. */
export function tierFor(skills: Skill[], counts: Map<Skill, number>): Tier {
	if (skills.length === 0) return "full";
	const least = Math.min(...skills.map((s) => counts.get(s) ?? 0));
	return tierForCount(least);
}

/** How much help a level's attempt was made with, for the record. */
export function helpLevel(
	use: HelpUse | undefined,
	hintsShown: number,
): HelpLevel {
	if (use?.steps || use?.chat) return "heavy";
	if (use?.primer || use?.starter || hintsShown > 0) return "light";
	return "none";
}

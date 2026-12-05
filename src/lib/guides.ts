import type { Guide } from "./guide";
import type { Lesson } from "./lesson";

/**
 * The lessons and guides, written ahead by scripts/write-guides.ts into
 * questions/guides/<ID>.json and bundled at build time, so edits ship on
 * deploy. Each question is its own chunk, loaded the first time it's needed.
 */
export interface GuideFile {
	lesson?: Lesson;
	levels: Record<string, Guide>;
}

export const GUIDES_DIR = "questions/guides";

const files = import.meta.glob<GuideFile>("/questions/guides/*.json", {
	import: "default",
});

/** The question's file, or null if nothing has been written for it. */
export async function guideFile(id: string): Promise<GuideFile | null> {
	const load = files[`/${GUIDES_DIR}/${id}.json`];
	return load ? load() : null;
}

/** The guide for one level, or null if it hasn't been written. */
export async function guideForLevel(
	id: string,
	level: number,
): Promise<Guide | null> {
	return (await guideFile(id))?.levels[level] ?? null;
}

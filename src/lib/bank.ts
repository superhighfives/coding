import { index, loaders } from "virtual:bank";
import type { ParsedQuestion } from "./questions-md";

/**
 * The question bank, built from questions/questions.md at build time (see
 * bank-plugin.ts). The index is always loaded; each question's intro and
 * levels are their own chunk, loaded the first time they're needed.
 */

export type Question = ParsedQuestion;
export type QuestionMeta = Omit<ParsedQuestion, "intro" | "levels"> & {
	levelCount: number;
};

/** Every question, in file order. */
export function bankIndex(): QuestionMeta[] {
	return index;
}

export function metaById(id: string): QuestionMeta | null {
	return index.find((q) => q.id === id) ?? null;
}

export function metaByNum(num: number): QuestionMeta | null {
	return index.find((q) => q.num === num) ?? null;
}

/** The question in full, or null if it isn't in the bank. */
export async function questionById(id: string): Promise<Question | null> {
	const load = loaders[id];
	return load ? (await load()).default : null;
}

import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin } from "vite";
import { type ParsedQuestion, parseQuestions } from "./questions-md.ts";

/**
 * Builds the question bank from questions/questions.md, so questions ship on
 * deploy with their guides. `virtual:bank` is the index (everything but the
 * intro and levels, with a level count) plus a loader per question;
 * `virtual:bank/<ID>` is one question in full, its own chunk. A file that doesn't parse fails the build.
 */

const ID = "virtual:bank";
const RESOLVED = `\0${ID}`;
const FILE = "questions/questions.md";

export function bankPlugin(): Plugin {
	let file = FILE;
	// Every virtual module reads the same parse; parse again when the file changes.
	let cache: { mtime: number; bank: ParsedQuestion[] } | null = null;
	const parsed = () => {
		const mtime = statSync(file).mtimeMs;
		if (cache?.mtime !== mtime) {
			cache = { mtime, bank: parseQuestions(readFileSync(file, "utf8")) };
		}
		return cache.bank;
	};
	return {
		name: "coding-bank",
		configResolved(config) {
			file = resolve(config.root, FILE);
		},
		resolveId(id) {
			if (id === ID || id.startsWith(`${ID}/`)) return `\0${id}`;
		},
		load(id) {
			if (!id.startsWith(RESOLVED)) return;
			this.addWatchFile(file);
			const bank = parsed();
			if (id === RESOLVED) {
				const index = bank.map(({ intro: _i, levels, ...meta }) => ({
					...meta,
					levelCount: levels.length,
				}));
				const loaders = bank
					.map(
						(q) =>
							`${JSON.stringify(q.id)}: () => import(${JSON.stringify(`${ID}/${q.id}`)})`,
					)
					.join(",\n");
				return `export const index = ${JSON.stringify(index)};\nexport const loaders = {\n${loaders}\n};\n`;
			}
			const qid = id.slice(RESOLVED.length + 1);
			const q = bank.find((b) => b.id === qid);
			if (!q) throw new Error(`${FILE}: no question ${qid}`);
			return `export default ${JSON.stringify(q)};\n`;
		},
		hotUpdate({ file: changed, modules }) {
			if (changed !== file) return;
			const graph = this.environment.moduleGraph;
			const stale = [...graph.idToModuleMap.values()].filter((m) =>
				m.id?.startsWith(RESOLVED),
			);
			for (const m of stale) graph.invalidateModule(m);
			return [...modules, ...stale];
		},
	};
}

/**
 * The files of a front-end ticket (kind "UI"). The question bank stores code as
 * fenced blocks in Markdown: each file starts with a `// src/…` comment, or
 * `/* src/… *\/` for CSS (see questions/FORMAT.md). These helpers turn those
 * blocks into a file map, and a file map back into an answer to submit.
 */
export type Files = Record<string, string>;

const BLOCK = /```(\w+)\n([\s\S]*?)```/g;
const HEADER = /^(?:\/\/\s*(src\/\S+)|\/\*\s*(src\/\S+)\s*\*\/)[^\n]*\n?/;

/**
 * Every file in `markdown`. A CSS block without a header is new CSS for an
 * existing stylesheet, as in the model answers, so it goes on the end of
 * `src/styles.css`. Blocks without a header in other languages are snippets
 * (a signature in a prompt) and are left out.
 */
export function parseFiles(markdown: string, into: Files = {}): Files {
	const files = { ...into };
	for (const [, lang, body] of markdown.matchAll(BLOCK)) {
		const header = body.match(HEADER);
		if (header) {
			files[header[1] ?? header[2]] = body.slice(header[0].length);
		} else if (lang === "css") {
			const css = files["src/styles.css"] ?? "";
			files["src/styles.css"] =
				css && !css.endsWith("\n") ? `${css}\n${body}` : css + body;
		}
	}
	return files;
}

/** The codebase from the intro, with each model answer applied in order. */
export function stageFiles(intro: string, answers: string[]): Files {
	return answers.reduce(
		(files, answer) => parseFiles(answer, files),
		parseFiles(intro),
	);
}

/** Files that are new or different from `base`, in path order. */
export function changedFiles(files: Files, base: Files): string[] {
	return Object.keys(files)
		.filter((path) => files[path] !== base[path])
		.sort();
}

/** The answer to submit: each file as a fenced block with its header. */
export function serializeFiles(files: Files, paths: string[]): string {
	return paths
		.map((path) => {
			const lang = path.split(".").pop() ?? "";
			const header = lang === "css" ? `/* ${path} */` : `// ${path}`;
			const body = files[path].endsWith("\n")
				? files[path]
				: `${files[path]}\n`;
			return `\`\`\`${lang}\n${header}\n${body}\`\`\``;
		})
		.join("\n\n");
}

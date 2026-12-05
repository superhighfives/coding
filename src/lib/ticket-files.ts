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

// The same order the preview tries (preview.ts). "./styles.css" matches as is.
const EXTENSIONS = [
	"",
	".tsx",
	".ts",
	".jsx",
	".js",
	"/index.tsx",
	"/index.ts",
];

/** The file a relative import from `from` points to, if it's one of `paths`. */
export function resolveImport(
	from: string,
	spec: string,
	paths: string[],
): string | null {
	if (!spec.startsWith(".")) return null;
	const parts = from.split("/").slice(0, -1);
	for (const part of spec.split("/")) {
		if (part === "..") parts.pop();
		else if (part !== ".") parts.push(part);
	}
	const base = parts.join("/");
	return (
		EXTENSIONS.map((ext) => base + ext).find((p) => paths.includes(p)) ?? null
	);
}

/**
 * Go to definition, for ⌘-click: the file behind what's at `pos` in `doc`,
 * the file `from`, and the span of text that leads there (`from` and `to`
 * offsets, to highlight). On an import's path, that path's file; on a name,
 * the file it's imported from. Only follows this codebase's relative
 * imports, not a full language server.
 */
export function definitionAt(
	doc: string,
	pos: number,
	from: string,
	paths: string[],
): { path: string; from: number; to: number } | null {
	const lineStart = doc.lastIndexOf("\n", pos - 1) + 1;
	const lineEnd = doc.indexOf("\n", pos);
	const line = doc.slice(lineStart, lineEnd === -1 ? undefined : lineEnd);
	const at = pos - lineStart;

	// On a quoted path in an import or export line.
	for (const m of line.matchAll(/(["'])(\.[^"']*)\1/g)) {
		const start = m.index ?? 0;
		const end = start + m[0].length;
		if (at >= start && at < end && /\b(from|import)\b/.test(line)) {
			const path = resolveImport(from, m[2], paths);
			return path
				? { path, from: lineStart + start, to: lineStart + end }
				: null;
		}
	}

	// On a name: find the import that brings it in.
	const word = /[\w$]+$/.exec(line.slice(0, at))?.[0] ?? "";
	const rest = /^[\w$]*/.exec(line.slice(at))?.[0] ?? "";
	const name = word + rest;
	if (!name) return null;
	for (const m of doc.matchAll(
		/import\s+([^;]*?)\s+from\s+(["'])(\.[^"']*)\2/g,
	)) {
		const names = m[1]
			.replace(/\btype\b/g, "")
			.split(/[\s,{}]+/)
			.flatMap((part, i, all) => (all[i - 1] === "as" ? [] : [part]))
			.filter((part) => part && part !== "as" && part !== "*");
		const aliased = [...m[1].matchAll(/as\s+([\w$]+)/g)].map((a) => a[1]);
		if (names.includes(name) || aliased.includes(name)) {
			const path = resolveImport(from, m[3], paths);
			const start = pos - word.length;
			return path ? { path, from: start, to: start + name.length } : null;
		}
	}
	return null;
}

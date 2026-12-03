import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildPreview } from "./preview";
import { parseQuestions } from "./questions-md";
import {
	changedFiles,
	parseFiles,
	serializeFiles,
	stageFiles,
} from "./ticket-files";

const tickets = parseQuestions(
	readFileSync("questions/questions.md", "utf8"),
).filter((q) => q.kind === "UI");

describe("ticket files", () => {
	it("reads headed blocks, appends bare CSS and skips snippets", () => {
		const files = parseFiles(
			[
				"```tsx\n// src/App.tsx\nexport default 1;\n```",
				"```css\n/* src/styles.css */\n.a {}\n```",
				"```tsx\nexport function Tabs(): JSX.Element;\n```",
				"```css\n.b {}\n```",
			].join("\n\n"),
		);
		expect(files).toEqual({
			"src/App.tsx": "export default 1;\n",
			"src/styles.css": ".a {}\n.b {}\n",
		});
	});

	it("submits only changed files, in a form it can read back", () => {
		const base = { "src/App.tsx": "a\n", "src/styles.css": ".a {}\n" };
		const files = { ...base, "src/App.tsx": "b\n", "src/Tabs.tsx": "c\n" };
		const paths = changedFiles(files, base);
		expect(paths).toEqual(["src/App.tsx", "src/Tabs.tsx"]);
		expect(parseFiles(serializeFiles(files, paths))).toEqual({
			"src/App.tsx": "b\n",
			"src/Tabs.tsx": "c\n",
		});
	});

	it("builds a preview of every stage of every ticket in the bank", () => {
		expect(tickets.length).toBeGreaterThan(0);
		for (const q of tickets) {
			for (let n = 0; n <= q.levels.length; n++) {
				const files = stageFiles(
					q.intro,
					q.levels.slice(0, n).map((l) => l.answer),
				);
				expect(Object.keys(files), `${q.id} L${n}`).toContain("src/App.tsx");
				const build = buildPreview(files);
				expect(build, `${q.id} L${n}`).toMatchObject({ ok: true });
			}
		}
	});
});

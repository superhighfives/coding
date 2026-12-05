import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildPreview } from "./preview";
import { parseQuestions } from "./questions-md";
import {
	changedFiles,
	definitionAt,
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

describe("go to definition", () => {
	const paths = [
		"src/App.tsx",
		"src/SettingsPage.tsx",
		"src/components/Tabs.tsx",
		"src/styles.css",
	];
	const app = [
		'import { SettingsPage } from "./SettingsPage";',
		'import { Tabs as TabBar } from "./components/Tabs";',
		'import "./styles.css";',
		"",
		"export default function App() {",
		"  return <SettingsPage />;",
		"}",
	].join("\n");
	// What's at `offset` into the first `text`: the file, and the text to highlight.
	const goTo = (
		doc: string,
		text: string,
		offset: number,
		from = "src/App.tsx",
	) => {
		const found = definitionAt(doc, doc.indexOf(text) + offset, from, paths);
		return found && { path: found.path, text: doc.slice(found.from, found.to) };
	};

	it("opens the file behind an import's path, highlighting the path", () => {
		expect(goTo(app, '"./SettingsPage"', 4)).toEqual({
			path: "src/SettingsPage.tsx",
			text: '"./SettingsPage"',
		});
		expect(goTo(app, '"./styles.css"', 3)).toEqual({
			path: "src/styles.css",
			text: '"./styles.css"',
		});
	});

	it("opens the file a name is imported from, renamed or not", () => {
		expect(goTo(app, "<SettingsPage", 3)).toEqual({
			path: "src/SettingsPage.tsx",
			text: "SettingsPage",
		});
		expect(goTo(app, "TabBar", 1)).toEqual({
			path: "src/components/Tabs.tsx",
			text: "TabBar",
		});
		const tabs = 'import { Section } from "../SettingsPage";\nlet s: Section;';
		expect(goTo(tabs, "Section;", 2, "src/components/Tabs.tsx")).toEqual({
			path: "src/SettingsPage.tsx",
			text: "Section",
		});
	});

	it("does nothing for a name that isn't imported", () => {
		expect(goTo(app, "App()", 1)).toBeNull();
		expect(goTo(app, "return", 1)).toBeNull();
	});
});

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { lessonFor } from "./discuss";
import { guideFile } from "./guides";
import { guideFor } from "./learn";
import { parseQuestions } from "./questions-md";

const bank = parseQuestions(readFileSync("questions/questions.md", "utf8"));

describe("the written lessons and guides", () => {
	// Fails until scripts/write-guides.ts has written a new question's files.
	it("cover every question and level in the bank", async () => {
		const missing: string[] = [];
		for (const q of bank) {
			const file = await guideFile(q.id);
			if (!file?.lesson) missing.push(`${q.id} lesson`);
			else if (!file.lesson.tldr) missing.push(`${q.id} lesson short version`);
			for (const l of q.levels) {
				if (!file?.levels[l.n]) missing.push(`${q.id} level ${l.n}`);
			}
		}
		expect(missing).toEqual([]);
	});

	it("are what the site uses", async () => {
		const file = await guideFile("WRD");
		expect(await lessonFor({ id: "WRD" })).toEqual(file?.lesson);
		expect(await guideFor({ id: "WRD" }, 1)).toEqual(file?.levels[1]);
	});

	it("say what to run when one is missing", async () => {
		await expect(guideFor({ id: "WRD" }, 99)).rejects.toThrow(/write-guides/);
		await expect(lessonFor({ id: "NOPE" })).rejects.toThrow(/write-guides/);
	});
});

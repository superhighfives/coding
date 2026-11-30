import { describe, expect, it } from "vitest";
import { helpLevel, skillCounts, tierFor } from "./fading";

describe("fading", () => {
	it("counts only solid scores earned without heavy help", () => {
		const counts = skillCounts([
			{ skills: ["maps", "strings"], score: 4, help: "light" },
			{ skills: ["maps"], score: 5, help: "none" },
			{ skills: ["maps"], score: 5, help: "heavy" },
			{ skills: ["maps"], score: 3, help: "none" },
		]);
		expect(counts.get("maps")).toBe(2);
		expect(counts.get("strings")).toBe(1);
	});

	it("follows the least-practised skill", () => {
		const counts = new Map([
			["maps", 5],
			["strings", 2],
		] as const);
		expect(tierFor(["maps"], new Map(counts))).toBe("off");
		expect(tierFor(["maps", "strings"], new Map(counts))).toBe("light");
		expect(tierFor(["maps", "graphs"], new Map(counts))).toBe("full");
	});

	it("classifies help", () => {
		expect(helpLevel(undefined, 0)).toBe("none");
		expect(helpLevel({ starter: true }, 0)).toBe("light");
		expect(helpLevel(undefined, 1)).toBe("light");
		expect(helpLevel({ primer: true, steps: 1 }, 0)).toBe("heavy");
		expect(helpLevel({ chat: 2 }, 0)).toBe("heavy");
	});
});

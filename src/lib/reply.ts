/**
 * Turns the body of a reply email into either a command or an answer.
 * Strips the quoted original and signatures, so only what you wrote is graded.
 */

export type Reply =
	| { kind: "hint" }
	| { kind: "answer" } // show the model answer
	| { kind: "next" } // send a new question now
	| { kind: "next-level" } // move on without passing
	| { kind: "step" } // the next walkthrough step
	| { kind: "primer" }
	| { kind: "starter" }
	| { kind: "tutor"; text: string } // "stuck: …", talk it through
	| { kind: "submit"; text: string }
	| { kind: "empty" };

const COMMANDS: Record<string, Reply["kind"]> = {
	hint: "hint",
	answer: "answer",
	next: "next",
	"next level": "next-level",
	skip: "next-level",
	step: "step",
	"next step": "step",
	primer: "primer",
	lesson: "primer",
	starter: "starter",
	"starter code": "starter",
};

/** "stuck", "help" or "?" at the start means you want to talk it through. */
const TUTOR = /^(?:stuck|help|\?)(?=$|[\s:,.!?-])[\s:,.!?-]*/i;

export function parseReply(body: string): Reply {
	const text = stripQuoted(body);
	if (!text) return { kind: "empty" };
	const word = text
		.toLowerCase()
		.replace(/[.!?`'"*_]/g, "")
		.replace(/\s+/g, " ")
		.trim();
	const command = COMMANDS[word];
	if (command) return { kind: command } as Reply;
	const tutor = text.match(TUTOR);
	if (tutor) {
		const rest = text.slice(tutor[0].length).trim();
		return {
			kind: "tutor",
			text: rest || "I'm stuck and don't know where to start.",
		};
	}
	return { kind: "submit", text };
}

/** Everything you typed, minus the quoted original and your signature. */
export function stripQuoted(body: string): string {
	const lines = body.replace(/\r\n/g, "\n").split("\n");
	const out: string[] = [];
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		const next = lines[i + 1] ?? "";
		// Gmail/Apple Mail: "On Mon, 1 Dec 2026 at 07:00, coding <…> wrote:",
		// sometimes wrapped onto a second line.
		if (/^On .+wrote:\s*$/.test(line)) break;
		if (/^On .+/.test(line) && /^(.*\s)?wrote:\s*$/.test(next)) break;
		if (/^-{2,}\s*Original Message\s*-{2,}/i.test(line)) break;
		if (/^_{10,}$/.test(line.trim())) break; // Outlook separator
		if (/^From: .+/.test(line) && /^(Sent|Date): .+/.test(next)) break;
		if (line === "-- ") break; // signature
		if (/^\s*>/.test(line)) continue;
		out.push(line);
	}
	return trimBlankLines(out).join("\n");
}

function trimBlankLines(lines: string[]): string[] {
	let start = 0;
	let end = lines.length;
	while (start < end && !lines[start].trim()) start++;
	while (end > start && !lines[end - 1].trim()) end--;
	return lines.slice(start, end).map((l) => l.replace(/\s+$/, ""));
}

/** The run token in a subject, e.g. "KVS · Key-value store [#k3x9q2]". */
export function tokenFromSubject(subject: string): string | null {
	return subject.match(/\[#([a-z0-9]{6})\]/i)?.[1].toLowerCase() ?? null;
}

/** The question ID in a subject, e.g. "KVS" in "Re: KVS · Key-value store". */
export function questionIdFromSubject(subject: string): string | null {
	return subject.match(/\b([A-Z]{3}) · /)?.[1] ?? null;
}

/** Message ids from In-Reply-To and References, newest first, without <>. */
export function referencedIds(headers: {
	inReplyTo?: string | null;
	references?: string | null;
}): string[] {
	const ids = [headers.inReplyTo ?? "", headers.references ?? ""]
		.join(" ")
		.match(/<[^>]+>/g);
	if (!ids) return [];
	const clean = ids.map(normalizeMessageId);
	// In-Reply-To first, then References from the end (most recent).
	const [first, ...rest] = clean;
	return [...new Set([first, ...rest.reverse()])];
}

export function normalizeMessageId(id: string): string {
	return id.trim().replace(/^<|>$/g, "").toLowerCase();
}

/** Rough HTML-to-text for replies that arrive with no text/plain part. */
export function htmlToText(html: string): string {
	return html
		.replace(/<blockquote[\s\S]*?<\/blockquote>/gi, "")
		.replace(/<(br|\/p|\/div|\/li|\/pre)\s*\/?>/gi, "\n")
		.replace(/<[^>]+>/g, "")
		.replace(/&nbsp;/g, " ")
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">")
		.replace(/&quot;/g, '"')
		.replace(/&#39;/g, "'")
		.replace(/&amp;/g, "&");
}

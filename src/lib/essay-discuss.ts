import { asc, eq } from "drizzle-orm";
import { essayMessages } from "#/db/schema";
import { type ClaudeOptions, createClient, MODEL } from "./claude";
import { type Essay, type EssayLinks, essayLinks } from "./essays";
import { READER } from "./lesson";
import type { Store } from "./runs";

/**
 * Talking an essay through by email. Replies to an essay get a conversation
 * back about its ideas, kept per essay, so it carries on when the essay comes
 * round again.
 */

export interface EssayDiscussInput {
	essay: Essay;
	links: EssayLinks;
	conversation: { role: "you" | "tutor"; content: string }[]; // ends with yours
}

export type EssayDiscussant = (input: EssayDiscussInput) => Promise<string>;

export interface EssayDiscussDeps extends Store {
	discussEssay: EssayDiscussant;
}

/** Adds your reply to the essay's conversation, and stores and returns Claude's. */
export async function discussEssayReply(
	d: EssayDiscussDeps,
	essay: Essay,
	text: string,
): Promise<string> {
	const at = () => new Date(d.now?.() ?? Date.now());
	await d.db.insert(essayMessages).values({
		essaySlug: essay.slug,
		role: "you",
		content: text,
		createdAt: at(),
	});
	const conversation = await d.db
		.select({ role: essayMessages.role, content: essayMessages.content })
		.from(essayMessages)
		.where(eq(essayMessages.essaySlug, essay.slug))
		.orderBy(asc(essayMessages.id));
	const reply = await d.discussEssay({
		essay,
		links: essayLinks(essay),
		conversation,
	});
	await d.db.insert(essayMessages).values({
		essaySlug: essay.slug,
		role: "tutor",
		content: reply,
		createdAt: at(),
	});
	return reply;
}

const SYSTEM = `You wrote this morning's essay email, and you reply by email to the person who read it. They might ask about something that didn't land, push back, share where it took them, or connect it to something else. They wrote prose, away from a code editor. This is a conversation between two people who like the subject, not a lesson with a grade.

${READER}

How to reply:
- If they asked something or said they're unsure, answer that first, fully: plain words, a tiny example or a trace by hand, and every term explained. Don't assume they remember the essay's wording.
- Engage with what they think. Say where they're right, specifically, without flattery. If something is off, say so kindly and why. Add the one idea that takes it further, if there is one.
- When it helps, point to one place on the site to explore or practice: a reading piece or a question from the lists below, as a markdown link. Don't list them all.
- You may end with one open question, if it's a real one. Don't quiz.

Never write a complete solution to any of the questions, or more than a few lines of code. Length: what the answer needs, usually 150 to 400 words. Plain, warm language. Markdown, with \`backticks\` for identifiers. Use American English. Don't mention interviews or hiring.`;

/** `appUrl` makes the links in its replies full addresses. */
export function createEssayDiscussant(
	opts: ClaudeOptions & { appUrl: string },
): EssayDiscussant {
	const client = createClient(opts);
	if (!client) return placeholder;
	const site = opts.appUrl;
	return async ({ essay, links, conversation }) => {
		const reading = links.reading
			.map((r) => `- [${r.title}](${site}/read/${r.slug}): ${r.summary}`)
			.join("\n");
		const practice = links.practice
			.map(
				(q) => `- [${q.id} · ${q.title}](${site}/q/${q.id}) (${q.difficulty})`,
			)
			.join("\n");
		const convo = conversation
			.map((m) => `${m.role === "you" ? "Them" : "You"}: ${m.content}`)
			.join("\n\n");
		const response = await client.beta.messages.create({
			model: MODEL,
			max_tokens: 16000,
			betas: ["server-side-fallback-2026-07-01"],
			fallbacks: "default",
			thinking: { type: "adaptive" },
			output_config: { effort: "medium" },
			system: SYSTEM,
			messages: [
				{
					role: "user",
					content: `# The essay: ${essay.title}\n\n${essay.dek}\n\n## The short version\n\n${essay.tldr}\n\n${essay.body}\n\n# Reading on the site\n\n${reading}\n\n# Questions to practice on the site\n\n${practice}\n\n# The conversation so far\n\n${convo}\n\nWrite your reply to them.`,
				},
			],
		});
		if (response.stop_reason === "refusal") {
			throw new Error("Claude declined to reply to that.");
		}
		const text = response.content
			.map((b) => (b.type === "text" ? b.text : ""))
			.join("")
			.trim();
		if (!text) throw new Error(`The reply was empty (${response.stop_reason})`);
		return text;
	};
}

const placeholder: EssayDiscussant = async ({ essay, conversation }) =>
	`Placeholder reply: set \`ANTHROPIC_API_KEY\` for a real discussion of "${essay.title}". You said: "${conversation.at(-1)?.content.slice(0, 80) ?? ""}".`;

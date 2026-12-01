import { markdownToHtml } from "#/lib/highlight";

/** Markdown from the question bank and Claude, rendered with highlighted code. */
export function Markdown({ children }: { children: string }) {
	return (
		<div
			className="md"
			// biome-ignore lint/security/noDangerouslySetInnerHtml: bank content from the repo, and Claude's guides
			dangerouslySetInnerHTML={{ __html: markdownToHtml(children) }}
		/>
	);
}

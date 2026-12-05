import { markdownToHtml } from "#/lib/highlight";

/** Markdown from the question bank and Claude, rendered with highlighted code. */
export function Markdown({
	children,
	compact,
}: {
	children: string;
	/** Small headings, for Markdown inside a panel. */
	compact?: boolean;
}) {
	return (
		<div
			className={compact ? "md md-compact" : "md"}
			// biome-ignore lint/security/noDangerouslySetInnerHtml: bank content from the repo, and Claude's guides
			dangerouslySetInnerHTML={{ __html: markdownToHtml(children) }}
		/>
	);
}

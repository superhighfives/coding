import { createFileRoute, Link } from "@tanstack/react-router";
import { InlineText } from "#/components/ui";
import { getEssayIndex } from "#/lib/api";

export const Route = createFileRoute("/essays/")({
	loader: () => getEssayIndex(),
	head: () => ({ meta: [{ title: "Essays · coding" }] }),
	component: EssayIndex,
});

function EssayIndex() {
	const essays = Route.useLoaderData();
	return (
		<main className="space-y-10">
			<header>
				<h1 className="sr-only">Essays</h1>
				<p className="max-w-prose text-sm text-zinc-500">
					The daily email, one essay at a time, in the order they're sent. Each
					one takes a single question, builds the ideas up from the start, and
					ends with reading to go deeper and questions to push yourself.
				</p>
			</header>
			<ol className="space-y-3">
				{essays.map((e, i) => (
					<li key={e.slug}>
						<Link
							to="/essays/$slug"
							params={{ slug: e.slug }}
							className="flex flex-col rounded-lg border border-zinc-200 p-4 transition-colors hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600"
						>
							<span className="font-mono text-sm font-medium">
								<span className="text-zinc-400">{i + 1}.</span> {e.title}
							</span>
							<span className="mt-1.5 text-sm text-zinc-500">
								<InlineText>{e.dek}</InlineText>
							</span>
							<span className="mt-2 font-mono text-xs text-zinc-400">
								{e.minutes} minute read
							</span>
						</Link>
					</li>
				))}
			</ol>
		</main>
	);
}

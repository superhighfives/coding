import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { InlineText, Label, Score } from "#/components/ui";
import { getEssay } from "#/lib/api";

export const Route = createFileRoute("/essays/$slug")({
	loader: async ({ params }) => {
		const essay = await getEssay({ data: params.slug });
		if (!essay) throw notFound();
		return essay;
	},
	head: ({ loaderData }) => ({
		meta: [
			{
				title: loaderData ? `${loaderData.title} · Essays · coding` : "coding",
			},
		],
	}),
	component: EssayPage,
});

function EssayPage() {
	const e = Route.useLoaderData();
	return (
		<main className="space-y-10">
			<header>
				<p className="font-mono text-xs text-zinc-400">
					<Link to="/essays" className="hover:underline">
						Essays
					</Link>{" "}
					· {e.minutes} minute read
				</p>
				<h1 className="mt-1 font-mono text-2xl font-medium tracking-tight">
					{e.title}
				</h1>
				<p className="mt-2 text-lg text-zinc-500">
					<InlineText>{e.dek}</InlineText>
				</p>
			</header>

			<section className="rounded-lg border border-zinc-200 p-5 dark:border-zinc-800">
				<Label>The short version</Label>
				<div
					className="md"
					// biome-ignore lint/security/noDangerouslySetInnerHtml: rendered on the server from essays/ in the repo
					dangerouslySetInnerHTML={{ __html: e.short }}
				/>
			</section>

			<div
				className="md"
				// biome-ignore lint/security/noDangerouslySetInnerHtml: rendered on the server from essays/ in the repo
				dangerouslySetInnerHTML={{ __html: e.html }}
			/>

			{e.reading.length > 0 && (
				<section>
					<Label>Go deeper</Label>
					<ul className="space-y-2">
						{e.reading.map((r) => (
							<li key={r.slug} className="text-sm">
								<Link
									to="/read/$slug"
									params={{ slug: r.slug }}
									className="font-medium hover:underline"
								>
									{r.title}
								</Link>
								<span className="text-zinc-500">
									{" "}
									· <InlineText>{r.summary}</InlineText>
								</span>
							</li>
						))}
					</ul>
				</section>
			)}

			{e.practice.length > 0 && (
				<section>
					<Label>Push yourself</Label>
					<ul className="space-y-1.5">
						{e.practice.map((q) => (
							<li
								key={q.id}
								className="flex items-baseline justify-between gap-4 text-sm"
							>
								<Link
									to="/q/$id"
									params={{ id: q.id }}
									className="hover:underline"
								>
									<span className="font-mono text-xs text-zinc-400">
										{q.id}
									</span>{" "}
									{q.title}{" "}
									<span className="text-xs text-zinc-400">{q.difficulty}</span>
								</Link>
								<Score value={q.best} />
							</li>
						))}
					</ul>
				</section>
			)}

			{e.next && (
				<p className="border-t border-zinc-200 pt-6 font-mono text-sm dark:border-zinc-800">
					<span className="text-zinc-400">Next:</span>{" "}
					<Link
						to="/essays/$slug"
						params={{ slug: e.next.slug }}
						className="underline decoration-zinc-300 underline-offset-4 hover:decoration-zinc-900 dark:decoration-zinc-700 dark:hover:decoration-zinc-100"
					>
						{e.next.title}
					</Link>
				</p>
			)}
		</main>
	);
}

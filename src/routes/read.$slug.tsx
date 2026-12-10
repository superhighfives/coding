import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { InlineText, Label, Pill, Score } from "#/components/ui";
import { getReading } from "#/lib/api";

export const Route = createFileRoute("/read/$slug")({
	loader: async ({ params }) => {
		const piece = await getReading({ data: params.slug });
		if (!piece) throw notFound();
		return piece;
	},
	head: ({ loaderData }) => ({
		meta: [
			{
				title: loaderData
					? `${loaderData.title} · Concepts · coding`
					: "coding",
			},
		],
	}),
	component: ReadingPage,
});

function ReadingPage() {
	const r = Route.useLoaderData();
	return (
		<main className="space-y-10">
			<header>
				<p className="font-mono text-xs text-zinc-400">
					<Link to="/read" className="hover:underline">
						Concepts
					</Link>{" "}
					· {r.trackName}
				</p>
				<h1 className="mt-1 font-mono text-2xl font-medium tracking-tight">
					{r.title}
				</h1>
				<p className="mt-2 text-zinc-500">
					<InlineText>{r.summary}</InlineText>
				</p>
				{r.skills.length > 0 && (
					<p className="mt-3 flex flex-wrap gap-1.5">
						{r.skills.map((s) => (
							<Pill key={s}>{s}</Pill>
						))}
					</p>
				)}
			</header>

			<div
				className="md"
				// biome-ignore lint/security/noDangerouslySetInnerHtml: rendered on the server from reading/ in the repo
				dangerouslySetInnerHTML={{ __html: r.html }}
			/>

			{r.questions.length > 0 && (
				<section>
					<Label>Practice it · {r.questions.length}</Label>
					<ul className="space-y-1.5">
						{r.questions.map((q) => (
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

			{r.next && (
				<p className="border-t border-zinc-200 pt-6 font-mono text-sm dark:border-zinc-800">
					<span className="text-zinc-400">Next:</span>{" "}
					<Link
						to="/read/$slug"
						params={{ slug: r.next.slug }}
						className="underline decoration-zinc-300 underline-offset-4 hover:decoration-zinc-900 dark:decoration-zinc-700 dark:hover:decoration-zinc-100"
					>
						{r.next.title}
					</Link>
				</p>
			)}
		</main>
	);
}

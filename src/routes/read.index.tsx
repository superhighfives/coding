import { createFileRoute, Link } from "@tanstack/react-router";
import { IndexControls, matches } from "#/components/index-controls";
import { InlineText, Label, Pill } from "#/components/ui";
import { getReadingIndex } from "#/lib/api";

// The search and track live in the URL, so the back button and links keep them.
interface ReadingSearch {
	q?: string;
	track?: string;
}

export const Route = createFileRoute("/read/")({
	validateSearch: (search: Record<string, unknown>): ReadingSearch => ({
		q: typeof search.q === "string" && search.q ? search.q : undefined,
		track: typeof search.track === "string" ? search.track : undefined,
	}),
	loader: () => getReadingIndex(),
	head: () => ({ meta: [{ title: "Concepts · coding" }] }),
	component: ReadingIndex,
});

function ReadingIndex() {
	const tracks = Route.useLoaderData();
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const query = search.q ?? "";
	// An unknown track in the URL shows everything.
	const track = tracks.some((t) => t.id === search.track)
		? (search.track ?? null)
		: null;

	function update(next: ReadingSearch) {
		navigate({ search: (prev) => ({ ...prev, ...next }), replace: true });
	}

	const shown = tracks
		.filter((t) => track === null || t.id === track)
		.map((t) => ({
			...t,
			pieces: t.pieces.filter((p) =>
				matches(
					query,
					`${p.title} ${p.summary} ${p.skills.join(" ")} ${t.name}`,
				),
			),
		}))
		.filter((t) => t.pieces.length > 0);
	const total = shown.reduce((n, t) => n + t.pieces.length, 0);

	return (
		<main className="space-y-10">
			<header>
				<h1 className="sr-only">Concepts</h1>
				<p className="max-w-prose text-sm text-zinc-500">
					One idea per page, about 3 minutes each. Look one up when a question
					or an essay needs it. Each page explains the idea, shows a small
					example, says when to use it and what goes wrong, then lists the
					questions that use it.
				</p>
			</header>

			<IndexControls
				query={query}
				onQuery={(q) => update({ q: q || undefined })}
				placeholder="Search: map, recursion, useEffect…"
				label="Search the concepts"
				filters={tracks.map((t) => ({ value: t.id, label: t.name }))}
				filter={track}
				onFilter={(id) => update({ track: id ?? undefined })}
				count={`${total} ${total === 1 ? "concept" : "concepts"}`}
			/>

			{shown.length === 0 && (
				<p className="text-sm text-zinc-500">Nothing matches that.</p>
			)}

			{shown.map((t) => (
				<section key={t.id}>
					<Label>{t.name}</Label>
					<ul className="grid gap-3 sm:grid-cols-2">
						{t.pieces.map((p) => (
							<li key={p.slug}>
								<Link
									to="/read/$slug"
									params={{ slug: p.slug }}
									className="flex h-full flex-col rounded-lg border border-zinc-200 p-4 transition-colors hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600"
								>
									<span className="font-mono text-sm font-medium">
										{p.title}
									</span>
									<span className="mt-1.5 flex-1 text-sm text-zinc-500">
										<InlineText>{p.summary}</InlineText>
									</span>
									<span className="mt-3 flex flex-wrap gap-1.5">
										<Pill>{p.minutes} min</Pill>
										{p.skills.map((s) => (
											<Pill key={s}>{s}</Pill>
										))}
									</span>
								</Link>
							</li>
						))}
					</ul>
				</section>
			))}
		</main>
	);
}

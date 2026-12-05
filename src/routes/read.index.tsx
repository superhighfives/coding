import { createFileRoute, Link } from "@tanstack/react-router";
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
	head: () => ({ meta: [{ title: "Reading · coding" }] }),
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

	const words = query.toLowerCase().split(/\s+/).filter(Boolean);
	const shown = tracks
		.filter((t) => track === null || t.id === track)
		.map((t) => ({
			...t,
			pieces: t.pieces.filter((p) => {
				const text =
					`${p.title} ${p.summary} ${p.skills.join(" ")} ${t.name}`.toLowerCase();
				return words.every((w) => text.includes(w));
			}),
		}))
		.filter((t) => t.pieces.length > 0);
	const total = shown.reduce((n, t) => n + t.pieces.length, 0);

	return (
		<main className="space-y-10">
			<header>
				<h1 className="sr-only">Reading</h1>
				<p className="max-w-prose text-sm text-zinc-500">
					The ideas behind the questions, one at a time. Each piece explains the
					idea, shows a small example, says when to reach for it and what trips
					people up, then lists the questions that use it.
				</p>
			</header>

			<div className="space-y-3">
				<input
					type="search"
					value={query}
					onChange={(e) => update({ q: e.target.value || undefined })}
					placeholder="Search: map, recursion, useEffect…"
					aria-label="Search the reading"
					className="w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 font-mono text-sm placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-amber-500/50 dark:border-zinc-700 dark:focus:ring-amber-400/40"
				/>
				<div className="flex flex-wrap items-center gap-2 font-mono text-xs">
					{[{ id: null, name: "All" }, ...tracks].map((t) => (
						<button
							key={t.id ?? "all"}
							type="button"
							aria-pressed={track === t.id}
							onClick={() => update({ track: t.id ?? undefined })}
							className="rounded-full border border-zinc-300 px-3 py-1 text-zinc-500 transition-colors hover:border-zinc-500 hover:text-zinc-900 aria-pressed:border-zinc-900 aria-pressed:bg-zinc-900 aria-pressed:text-white dark:border-zinc-700 dark:hover:text-zinc-100 dark:aria-pressed:border-zinc-100 dark:aria-pressed:bg-zinc-100 dark:aria-pressed:text-zinc-900"
						>
							{t.name}
						</button>
					))}
					<span className="ml-auto text-zinc-400">
						{total} {total === 1 ? "piece" : "pieces"}
					</span>
				</div>
			</div>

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
									{p.skills.length > 0 && (
										<span className="mt-3 flex flex-wrap gap-1.5">
											{p.skills.map((s) => (
												<Pill key={s}>{s}</Pill>
											))}
										</span>
									)}
								</Link>
							</li>
						))}
					</ul>
				</section>
			))}
		</main>
	);
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { IndexControls, matches } from "#/components/index-controls";
import { InlineText, Pill } from "#/components/ui";
import { getEssayIndex } from "#/lib/api";
import type { Kind } from "#/lib/questions-md";

// The search and kind live in the URL, so the back button and links keep them.
interface EssaySearch {
	q?: string;
	kind?: Kind;
}

const isKind = (v: unknown): v is Kind =>
	v === "UI" || v === "Build" || v === "Classic";

export const Route = createFileRoute("/essays/")({
	validateSearch: (search: Record<string, unknown>): EssaySearch => ({
		q: typeof search.q === "string" && search.q ? search.q : undefined,
		kind: isKind(search.kind) ? search.kind : undefined,
	}),
	loader: () => getEssayIndex(),
	head: () => ({ meta: [{ title: "Essays · coding" }] }),
	component: EssayIndex,
});

const KINDS: { value: Kind; label: string }[] = [
	{ value: "Classic", label: "Classic" },
	{ value: "Build", label: "Build" },
	{ value: "UI", label: "UI" },
];

// UTC, so the server and the browser show the same date.
const sentOn = (ms: number) =>
	new Date(ms).toLocaleDateString("en-US", {
		month: "short",
		day: "numeric",
		timeZone: "UTC",
	});

/** An essay's mark: amber for next, gray for sent, faint for still to come. */
const markColor = (e: { next: boolean; sentAt: number | null }) =>
	e.next
		? "bg-amber-500 dark:bg-amber-400"
		: e.sentAt !== null
			? "bg-zinc-500"
			: "bg-zinc-200 dark:bg-zinc-800";

function EssayIndex() {
	const essays = Route.useLoaderData();
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const query = search.q ?? "";
	const kind = search.kind ?? null;

	function update(next: EssaySearch) {
		navigate({ search: (prev) => ({ ...prev, ...next }), replace: true });
	}

	const sent = essays.filter((e) => e.sentAt !== null).length;
	const shown = essays
		.map((e, i) => ({ ...e, number: String(i + 1).padStart(2, "0") }))
		.filter((e) => kind === null || e.kind === kind)
		.filter((e) => matches(query, `${e.title} ${e.dek} ${e.kind}`));

	return (
		<main className="space-y-10">
			<header>
				<h1 className="sr-only">Essays</h1>
				<p className="max-w-prose text-sm text-zinc-500">
					Long reads, about 9 minutes each, sent one a day in this order. Each
					essay takes one question and builds the ideas up from the start, then
					links the concepts to go deeper and questions to try. Choose what you
					get on the{" "}
					<Link to="/email" className="underline underline-offset-4">
						email page
					</Link>
					.
				</p>
			</header>

			<IndexControls
				query={query}
				onQuery={(q) => update({ q: q || undefined })}
				placeholder="Search: state, heap, closure…"
				label="Search the essays"
				filters={KINDS}
				filter={kind}
				onFilter={(k) => update({ kind: k ?? undefined })}
				count={`${shown.length} of ${essays.length} · ${sent} sent`}
			/>

			{/* One mark per essay, in order: sent, next, or still to come. */}
			<ol className="-mt-6 flex gap-0.5" aria-hidden>
				{essays.map((e) => (
					<li
						key={e.slug}
						title={e.title}
						className={`h-1.5 flex-1 rounded-full ${markColor(e)}`}
					/>
				))}
			</ol>

			{shown.length === 0 && (
				<p className="text-sm text-zinc-500">Nothing matches that.</p>
			)}

			<ol className="grid gap-3 sm:grid-cols-2">
				{shown.map((e) => (
					<li key={e.slug}>
						<Link
							to="/essays/$slug"
							params={{ slug: e.slug }}
							className={`flex h-full flex-col rounded-lg border border-zinc-200 p-4 transition hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600 ${
								// A sent essay fades, so what's still to come stands out.
								e.sentAt !== null && !e.next ? "opacity-60 hover:opacity-80" : ""
							}`}
						>
							<span className="flex items-start justify-between gap-3 font-mono text-sm font-medium">
								<span
									className={e.next ? "text-amber-700 dark:text-amber-400" : ""}
								>
									<span
										className={
											e.next
												? "text-amber-700/60 dark:text-amber-400/60"
												: "text-zinc-400"
										}
									>
										{e.number}
									</span>{" "}
									{e.title}
								</span>
								{/* Amber for the next one, like its bar above. */}
								<span
									aria-hidden
									className={`mt-1.5 size-2 shrink-0 rounded-full ${
										e.next ? markColor(e) : "bg-zinc-200 dark:bg-zinc-800"
									}`}
								/>
							</span>
							<span className="mt-1.5 flex-1 text-sm text-zinc-500">
								{/* The card is one link, so a link in the dek shows as its text. */}
								<InlineText>
									{e.dek.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")}
								</InlineText>
							</span>
							<span className="mt-3 flex flex-wrap gap-1.5">
								<Pill>{e.kind}</Pill>
								<Pill>{e.minutes} min</Pill>
								{e.next ? (
									<span className="rounded border border-amber-500/50 px-1.5 py-0.5 font-mono text-[11px] text-amber-700 dark:border-amber-400/40 dark:text-amber-400">
										next up
									</span>
								) : (
									e.sentAt !== null && <Pill>sent {sentOn(e.sentAt)}</Pill>
								)}
							</span>
						</Link>
					</li>
				))}
			</ol>
		</main>
	);
}

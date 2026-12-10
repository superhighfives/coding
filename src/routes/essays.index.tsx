import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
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

/** An essay's mark: sky for next, faint for sent (like its card), gray for still to come. */
const markColor = (e: { next: boolean; sentAt: number | null }) =>
	e.next
		? "bg-sky-500 dark:bg-sky-400"
		: e.sentAt !== null
			? "bg-zinc-200 dark:bg-zinc-800"
			: "bg-zinc-400 dark:bg-zinc-600";

function EssayIndex() {
	const essays = Route.useLoaderData();
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	// The bar tooltips open on the side away from the mouse, so it never covers them.
	const [tipAbove, setTipAbove] = useState(false);
	const query = search.q ?? "";
	const kind = search.kind ?? null;

	function update(next: EssaySearch) {
		navigate({ search: (prev) => ({ ...prev, ...next }), replace: true });
	}

	// Scrolls to an essay's card. Clears the search and filter first if they hide it.
	async function jumpTo(slug: string) {
		if (!shown.some((e) => e.slug === slug))
			await navigate({ search: {}, replace: true });
		const reduce = window.matchMedia(
			"(prefers-reduced-motion: reduce)",
		).matches;
		document.getElementById(`essay-${slug}`)?.scrollIntoView({
			behavior: reduce ? "auto" : "smooth",
			block: "start",
		});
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

			{/* One mark per essay, in order: sent, next, or still to come. Each one jumps to its card. */}
			<ol aria-label="Essays in order" className="flex gap-0.5">
				{essays.map((e, i) => (
					<li key={e.slug} className="flex-1">
						{/* The negative margin stretches the hit area over the whole gap above and below. */}
						<button
							type="button"
							onMouseMove={(ev) => {
								const r = ev.currentTarget.getBoundingClientRect();
								setTipAbove(ev.clientY > r.top + r.height / 2);
							}}
							onClick={(ev) => {
								// A mouse click shouldn't leave a focus tooltip behind.
								if (ev.detail > 0) ev.currentTarget.blur();
								jumpTo(e.slug);
							}}
							aria-label={`${String(i + 1).padStart(2, "0")} ${e.title}`}
							className="group -my-10 block w-full py-12 focus-visible:outline-none"
						>
							<span className="relative block">
								<span
									className={`block h-1.5 rounded-full transition-transform group-hover:scale-y-150 group-focus-visible:scale-y-150 ${markColor(e)}`}
								/>
								<span
									aria-hidden
									className={`pointer-events-none absolute z-10 hidden whitespace-nowrap rounded-md border bg-white px-2 py-1 font-mono text-[11px] shadow-sm group-hover:block group-focus-visible:block dark:bg-zinc-900 ${
										tipAbove ? "bottom-full mb-2" : "top-full mt-2"
									} ${
										e.next
											? "border-sky-500/50 text-sky-700 dark:border-sky-400/40 dark:text-sky-400"
											: "border-zinc-200 text-zinc-700 dark:border-zinc-800 dark:text-zinc-300"
									} ${
										// Keep the tooltip on screen at the ends of the row.
										i < 4
											? "left-0"
											: i >= essays.length - 4
												? "right-0"
												: "left-1/2 -translate-x-1/2"
									}`}
								>
									<span
										className={
											e.next
												? "text-sky-700 dark:text-sky-400"
												: "text-zinc-400"
										}
									>
										{String(i + 1).padStart(2, "0")}
									</span>{" "}
									{e.title}
									{e.sentAt !== null && !e.next && (
										<span className="ml-2 rounded border border-zinc-200 px-1 text-[10px] text-zinc-500 dark:border-zinc-700">
											sent
										</span>
									)}
								</span>
							</span>
						</button>
					</li>
				))}
			</ol>

			{shown.length === 0 && (
				<p className="text-sm text-zinc-500">Nothing matches that.</p>
			)}

			<ol className="grid gap-3 sm:grid-cols-2">
				{shown.map((e) => (
					<li key={e.slug} id={`essay-${e.slug}`} className="scroll-mt-6">
						<Link
							to="/essays/$slug"
							params={{ slug: e.slug }}
							className={`flex h-full flex-col rounded-lg border border-zinc-200 p-4 transition hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600 ${
								// A sent essay fades, so what's still to come stands out.
								e.sentAt !== null && !e.next
									? "opacity-60 hover:opacity-80"
									: ""
							}`}
						>
							<span className="font-mono text-sm font-medium">
								<span
									className={
										e.next ? "text-sky-700 dark:text-sky-400" : "text-zinc-400"
									}
								>
									{e.number}
								</span>{" "}
								{e.title}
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
									<span className="rounded border border-sky-500/50 px-1.5 py-0.5 font-mono text-[11px] text-sky-700 dark:border-sky-400/40 dark:text-sky-400">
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

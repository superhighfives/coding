import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { InlineText } from "#/components/ui";
import { getEssayIndex } from "#/lib/api";
import type { Kind } from "#/lib/questions-md";

export const Route = createFileRoute("/essays/")({
	loader: () => getEssayIndex(),
	head: () => ({ meta: [{ title: "Essays · coding" }] }),
	component: EssayIndex,
});

const KINDS: { value: Kind | null; label: string }[] = [
	{ value: null, label: "All" },
	{ value: "Classic", label: "Classic" },
	{ value: "Build", label: "Build" },
	{ value: "UI", label: "UI" },
];

const KIND_COLOR: Record<Kind, string> = {
	UI: "text-sky-600 dark:text-sky-400",
	Build: "text-emerald-600 dark:text-emerald-400",
	Classic: "text-amber-600 dark:text-amber-400",
};

// UTC, so the server and the browser show the same date.
const sentOn = (ms: number) =>
	new Date(ms).toLocaleDateString("en-US", {
		month: "short",
		day: "numeric",
		timeZone: "UTC",
	});

function EssayIndex() {
	const essays = Route.useLoaderData();
	const [kind, setKind] = useState<Kind | null>(null);
	const sent = essays.filter((e) => e.sentAt !== null).length;
	const shown = essays
		.map((e, i) => ({ ...e, number: i + 1 }))
		.filter((e) => kind === null || e.kind === kind);

	return (
		<main className="space-y-8">
			<header className="space-y-5">
				<h1 className="sr-only">Essays</h1>
				<p className="max-w-prose text-sm text-zinc-500">
					The daily email, one essay at a time, in the order they're sent. Each
					one takes a single question, builds the ideas up from the start, and
					ends with reading to go deeper and questions to push yourself. Pick a
					group on the home page to get only those.
				</p>
				<div className="space-y-2">
					<p className="font-mono text-xs text-zinc-500">
						{sent} of {essays.length} sent
					</p>
					{/* One mark per essay: sent, next, or still to come. */}
					<ol className="flex gap-0.5" aria-hidden>
						{essays.map((e) => (
							<li
								key={e.slug}
								title={e.title}
								className={`h-1.5 flex-1 rounded-full ${
									e.next
										? "bg-amber-500"
										: e.sentAt !== null
											? "bg-zinc-500"
											: "bg-zinc-200 dark:bg-zinc-800"
								}`}
							/>
						))}
					</ol>
				</div>
				<fieldset className="flex flex-wrap gap-1 font-mono text-xs">
					<legend className="sr-only">Show</legend>
					{KINDS.map((k) => (
						<button
							key={k.label}
							type="button"
							aria-pressed={kind === k.value}
							onClick={() => setKind(k.value)}
							className={`rounded-md px-2.5 py-1 transition-colors ${
								kind === k.value
									? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
									: "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
							}`}
						>
							{k.label}
							<span className="ml-1.5 opacity-50">
								{k.value
									? essays.filter((e) => e.kind === k.value).length
									: essays.length}
							</span>
						</button>
					))}
				</fieldset>
			</header>

			<ol className="space-y-3">
				{shown.map((e) => (
					<li key={e.slug}>
						<Link
							to="/essays/$slug"
							params={{ slug: e.slug }}
							className={`group grid grid-cols-[2.5rem_1fr] gap-x-3 rounded-xl border p-4 transition-colors sm:grid-cols-[3.5rem_1fr] sm:p-5 ${
								e.next
									? "border-amber-400/70 bg-amber-50/50 hover:border-amber-500 dark:border-amber-400/40 dark:bg-amber-400/5 dark:hover:border-amber-400/70"
									: "border-zinc-200 hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600"
							}`}
						>
							<span
								className={`font-mono text-2xl leading-none tabular-nums sm:text-3xl ${
									e.next
										? "text-amber-500"
										: "text-zinc-300 group-hover:text-zinc-400 dark:text-zinc-700 dark:group-hover:text-zinc-500"
								}`}
							>
								{String(e.number).padStart(2, "0")}
							</span>
							<span className="flex min-w-0 flex-col">
								<span className="font-mono text-sm font-medium">{e.title}</span>
								<span className="mt-1.5 text-sm text-zinc-500">
									{/* The card is one link, so a link in the dek shows as its text. */}
									<InlineText>
										{e.dek.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")}
									</InlineText>
								</span>
								<span className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-zinc-400">
									<span className={KIND_COLOR[e.kind]}>{e.kind}</span>
									<span>{e.minutes} min</span>
									{e.next ? (
										<span className="rounded bg-amber-500 px-1.5 py-0.5 text-[11px] text-white dark:text-zinc-950">
											Next up
										</span>
									) : (
										e.sentAt !== null && <span>Sent {sentOn(e.sentAt)}</span>
									)}
								</span>
							</span>
						</Link>
					</li>
				))}
			</ol>
		</main>
	);
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { InlineText, Pill } from "#/components/ui";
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
		.map((e, i) => ({ ...e, number: String(i + 1).padStart(2, "0") }))
		.filter((e) => kind === null || e.kind === kind);

	return (
		<main className="space-y-10">
			<header>
				<h1 className="sr-only">Essays</h1>
				<p className="max-w-prose text-sm text-zinc-500">
					The daily email, one essay at a time, in the order they're sent. Each
					one takes a single question, builds the ideas up from the start, and
					ends with reading to go deeper and questions to push yourself. Choose
					what you get on the{" "}
					<Link to="/email" className="underline underline-offset-4">
						email page
					</Link>
					.
				</p>
			</header>

			<div className="flex flex-wrap items-center gap-2 font-mono text-xs">
				{KINDS.map((k) => (
					<button
						key={k.label}
						type="button"
						aria-pressed={kind === k.value}
						onClick={() => setKind(k.value)}
						className="rounded-full border border-zinc-300 px-3 py-1 text-zinc-500 transition-colors hover:border-zinc-500 hover:text-zinc-900 aria-pressed:border-zinc-900 aria-pressed:bg-zinc-900 aria-pressed:text-white dark:border-zinc-700 dark:hover:text-zinc-100 dark:aria-pressed:border-zinc-100 dark:aria-pressed:bg-zinc-100 dark:aria-pressed:text-zinc-900"
					>
						{k.label}
					</button>
				))}
				<span className="ml-auto text-zinc-400">
					{sent} of {essays.length} sent
				</span>
			</div>

			<ol className="grid gap-3 sm:grid-cols-2">
				{shown.map((e) => (
					<li key={e.slug}>
						<Link
							to="/essays/$slug"
							params={{ slug: e.slug }}
							className={`flex h-full flex-col rounded-lg border p-4 transition-colors ${
								e.next
									? "border-amber-500 ring-1 ring-amber-500 dark:border-amber-400 dark:ring-amber-400"
									: "border-zinc-200 hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600"
							}`}
						>
							<span className="font-mono text-sm font-medium">
								<span className="text-zinc-400">{e.number}</span> {e.title}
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
									<Pill>next up</Pill>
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

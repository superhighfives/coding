import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { X } from "lucide-react";
import { useState } from "react";
import { Label, Score } from "#/components/ui";
import { type BankRow, clearProgress, getOverview } from "#/lib/api";

export const Route = createFileRoute("/")({
	loader: () => getOverview(),
	component: Home,
});

function Home() {
	const { today, bank, skills } = Route.useLoaderData();
	const order = { Intro: 0, Easy: 1, Medium: 2, Hard: 3 } as Record<
		string,
		number
	>;
	const sorted = [...bank].sort(
		(a, b) =>
			order[a.difficulty] - order[b.difficulty] ||
			a.id.localeCompare(b.id, undefined, { numeric: true }),
	);
	// The question started most recently comes first.
	const inProgress = bank
		.filter((q) => q.active)
		.sort((a, b) => Number(b.id === today?.id) - Number(a.id === today?.id));

	return (
		<main className="space-y-12">
			<h1 className="sr-only">Practice</h1>
			{inProgress.length > 0 && (
				<section>
					<Label>In progress · {inProgress.length}</Label>
					<ul className="flex flex-wrap items-center gap-x-6 gap-y-2">
						{inProgress.map((q) => (
							<li key={q.id} className="group flex items-center">
								<Link
									to="/q/$id"
									params={{ id: q.id }}
									className={`font-mono text-sm underline underline-offset-4 ${
										q.id === today?.id
											? "decoration-zinc-900 dark:decoration-zinc-100"
											: "decoration-zinc-300 hover:decoration-zinc-900 dark:decoration-zinc-700 dark:hover:decoration-zinc-100"
									}`}
								>
									{q.id} {q.title}{" "}
									<span className="text-zinc-400">L{q.active?.level}</span>
								</Link>
								{q.id === today?.id && (
									<span className="ml-2 rounded bg-zinc-200 px-1.5 py-0.5 font-mono text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
										latest
									</span>
								)}
								<ClearButton id={q.id} title={q.title} />
							</li>
						))}
					</ul>
				</section>
			)}

			<section>
				<Label>Training wheels</Label>
				<p className="mb-3 max-w-prose text-sm text-zinc-500">
					Help fades per skill. Two scores of 4+ (without the walkthrough or
					tutor) and the primer stops coming; four and the starter code stops
					too. Everything stays available on request. Each skill links to{" "}
					<Link to="/read" className="underline underline-offset-4">
						its concept
					</Link>
					.
				</p>
				<ul className="grid grid-cols-2 gap-x-6 gap-y-1.5 font-mono text-xs sm:grid-cols-4">
					{skills.map((s) => (
						<li
							key={s.skill}
							className="flex items-center justify-between gap-2"
						>
							{s.read ? (
								<Link
									to="/read/$slug"
									params={{ slug: s.read }}
									className="underline decoration-zinc-300 underline-offset-4 hover:decoration-zinc-900 dark:decoration-zinc-700 dark:hover:decoration-zinc-100"
								>
									{s.skill}
								</Link>
							) : (
								<span>{s.skill}</span>
							)}
							<span
								className={
									s.tier === "full"
										? "text-amber-600 dark:text-amber-400"
										: s.tier === "light"
											? "text-sky-600 dark:text-sky-400"
											: "text-emerald-600 dark:text-emerald-400"
								}
								title={`${s.solid} solid score${s.solid === 1 ? "" : "s"}`}
							>
								{s.tier === "full" ? "●●" : s.tier === "light" ? "●○" : "○○"}{" "}
								{s.solid}
							</span>
						</li>
					))}
				</ul>
			</section>

			{GROUPS.map((g) => {
				const rows = sorted.filter((q) => q.kind === g.kind);
				if (!rows.length) return null;
				return (
					<section key={g.kind}>
						<Label>
							{g.title} · {attempted(rows)}/{rows.length} attempted
						</Label>
						<p className="mb-3 max-w-prose text-sm text-zinc-500">{g.blurb}</p>
						<BankTable rows={rows} />
					</section>
				);
			})}
		</main>
	);
}

/** The bank, one section per kind of question. */
const GROUPS = [
	{
		kind: "UI",
		title: "React",
		blurb:
			"A small React codebase, a mockup and a feature to build, like a front-end screen. Try one in interview mode.",
	},
	{
		kind: "Classic",
		title: "Classic",
		blurb:
			"Algorithm problems, with worked examples and a time and space complexity to aim for.",
	},
	{
		kind: "Build",
		title: "Build",
		blurb:
			"Build a small system, such as a key-value store or a rate limiter, a level at a time. Each level extends the last.",
	},
] as const;

function attempted(rows: BankRow[]) {
	return rows.filter((q) => q.best !== null).length;
}

function BankTable({ rows }: { rows: BankRow[] }) {
	return (
		<table className="w-full text-sm">
			<thead>
				<tr className="border-b border-zinc-200 text-left font-mono text-[11px] uppercase tracking-wider text-zinc-400 dark:border-zinc-800">
					<th className="py-2 pr-3 font-normal">Id</th>
					<th className="py-2 pr-3 font-normal">Question</th>
					<th className="hidden py-2 pr-3 font-normal sm:table-cell">Topic</th>
					<th className="hidden py-2 pr-3 font-normal sm:table-cell">Levels</th>
					<th
						className="py-2 text-right font-normal"
						title="Your best run: the average of your best score on each level. Levels you haven't reached count as 0."
					>
						Average
					</th>
				</tr>
			</thead>
			<tbody>
				{rows.map((q) => (
					<tr
						key={q.id}
						className="border-b border-zinc-100 dark:border-zinc-900"
					>
						<td className="py-2 pr-3 font-mono text-xs text-zinc-400">
							{q.id}
						</td>
						<td className="py-2 pr-3">
							<Link
								to="/q/$id"
								params={{ id: q.id }}
								className="hover:underline"
							>
								{q.title}
							</Link>
							{q.active && (
								<span className="ml-2 font-mono text-[11px] text-amber-600 dark:text-amber-400">
									L{q.active.level}
								</span>
							)}
						</td>
						<td className="hidden py-2 pr-3 text-zinc-500 sm:table-cell">
							{q.topic}{" "}
							<span className="text-zinc-300 dark:text-zinc-700">·</span>{" "}
							<span className="text-xs">{q.difficulty}</span>
						</td>
						<td className="hidden py-2 pr-3 font-mono text-xs text-zinc-500 sm:table-cell">
							{q.levels}
						</td>
						<td className="py-2 text-right">
							<Score value={q.best} />
						</td>
					</tr>
				))}
			</tbody>
		</table>
	);
}

/**
 * The X beside a question in progress. It shows on hover or focus, and keeps
 * its space so the row doesn't move. It deletes the run after a confirm.
 */
function ClearButton({ id, title }: { id: string; title: string }) {
	const router = useRouter();
	const [clearing, setClearing] = useState(false);

	async function clear() {
		const ok = window.confirm(
			`Clear your progress on ${id} ${title}? This deletes this go at it: its attempts, feedback and tutor chat. Earlier finished goes stay.`,
		);
		if (!ok) return;
		setClearing(true);
		try {
			await clearProgress({ data: id });
			await router.invalidate();
		} finally {
			setClearing(false);
		}
	}

	return (
		<span className="relative ml-1">
			<button
				type="button"
				onClick={clear}
				disabled={clearing}
				aria-label={`Clear progress on ${id} ${title}`}
				className="peer grid size-5 place-items-center rounded text-zinc-400 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-zinc-200 hover:text-zinc-900 focus-visible:opacity-100 disabled:cursor-wait dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
			>
				<X className="size-3.5" aria-hidden />
			</button>
			<span
				aria-hidden
				className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md border border-zinc-200 bg-white px-2 py-1 font-mono text-[11px] text-zinc-700 shadow-sm peer-hover:block peer-focus-visible:block dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
			>
				Clear progress
			</span>
		</span>
	);
}

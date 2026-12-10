import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { X } from "lucide-react";
import { useRef, useState } from "react";
import { Button, Label, Pill, Score } from "#/components/ui";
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
					<ul className="grid gap-2 sm:grid-cols-3">
						{inProgress.map((q) => (
							<li key={q.id} className="group relative">
								<Link
									to="/q/$id"
									params={{ id: q.id }}
									className={`flex h-full flex-col gap-2 rounded-lg border p-3 pr-9 transition-colors ${
										q.id === today?.id
											? "border-zinc-900 dark:border-zinc-100"
											: "border-zinc-200 hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600"
									}`}
								>
									<span className="font-mono text-sm font-medium">
										<span className="text-zinc-400">{q.id}</span> {q.title}
									</span>
									<span className="mt-auto flex flex-wrap gap-1.5">
										<Pill>
											level {q.active?.level}/{q.levels}
										</Pill>
										<Pill>{q.difficulty}</Pill>
										{q.id === today?.id && (
											<span className="rounded border border-zinc-900 px-1.5 py-0.5 font-mono text-[11px] text-zinc-900 dark:border-zinc-100 dark:text-zinc-100">
												latest
											</span>
										)}
									</span>
								</Link>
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
 * The X in the corner of a question in progress. It shows on hover or focus,
 * and opens a dialog that confirms before it deletes the run.
 */
function ClearButton({ id, title }: { id: string; title: string }) {
	const router = useRouter();
	const dialog = useRef<HTMLDialogElement>(null);
	const [clearing, setClearing] = useState(false);

	async function clear() {
		setClearing(true);
		try {
			await clearProgress({ data: id });
			dialog.current?.close();
			await router.invalidate();
		} finally {
			setClearing(false);
		}
	}

	return (
		<>
			<span className="absolute top-2 right-2">
				<button
					type="button"
					onClick={() => dialog.current?.showModal()}
					aria-label={`Clear progress on ${id} ${title}`}
					className="peer grid size-6 place-items-center rounded text-zinc-400 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-zinc-200 hover:text-zinc-900 focus-visible:opacity-100 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
				>
					<X className="size-3.5" aria-hidden />
				</button>
				<span
					aria-hidden
					className="pointer-events-none absolute right-0 bottom-full z-10 mb-1 hidden whitespace-nowrap rounded-md border border-zinc-200 bg-white px-2 py-1 font-mono text-[11px] text-zinc-700 shadow-sm peer-hover:block peer-focus-visible:block dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
				>
					Clear progress
				</span>
			</span>
			{/* A native modal: it traps focus, and Escape closes it. */}
			<dialog
				ref={dialog}
				aria-labelledby={`clear-${id}`}
				className="m-auto w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-5 text-zinc-900 shadow-xl backdrop:bg-black/50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
			>
				<h2 id={`clear-${id}`} className="font-mono text-sm font-medium">
					Clear progress on <span className="text-zinc-400">{id}</span> {title}?
				</h2>
				<p className="mt-2 text-sm text-zinc-500">
					This deletes this go at the question: its attempts, feedback and tutor
					chat. Earlier finished goes stay, with their scores.
				</p>
				<div className="mt-5 flex justify-end gap-2">
					<Button onClick={() => dialog.current?.close()} disabled={clearing}>
						Cancel
					</Button>
					<Button variant="primary" onClick={clear} disabled={clearing}>
						{clearing ? "Clearing…" : "Clear progress"}
					</Button>
				</div>
			</dialog>
		</>
	);
}

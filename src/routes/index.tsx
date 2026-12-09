import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { Button, Label, Pill, Score } from "#/components/ui";
import { type BankRow, chooseFocus, emailMeOne, getOverview } from "#/lib/api";
import type { Kind } from "#/lib/questions-md";

export const Route = createFileRoute("/")({
	loader: () => getOverview(),
	component: Home,
});

function Home() {
	const { today, bank, skills, daily, focus } = Route.useLoaderData();
	const router = useRouter();
	const [savingFocus, setSavingFocus] = useState(false);
	const [sending, setSending] = useState<"idle" | "sending" | "sent" | "empty">(
		"idle",
	);

	async function send() {
		setSending("sending");
		const result = await emailMeOne();
		setSending(result.sent ? "sent" : "empty");
		router.invalidate();
	}

	const order = { Intro: 0, Easy: 1, Medium: 2, Hard: 3 } as Record<
		string,
		number
	>;
	const sorted = [...bank].sort(
		(a, b) =>
			order[a.difficulty] - order[b.difficulty] ||
			a.id.localeCompare(b.id, undefined, { numeric: true }),
	);
	const inProgress = bank.filter((q) => q.active);

	return (
		<main className="space-y-12">
			<section>
				<Label>Latest</Label>
				{today ? (
					<Link
						to="/q/$id"
						params={{ id: today.id }}
						className="group block rounded-lg border border-zinc-200 p-5 transition-colors hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600"
					>
						<div className="flex items-baseline justify-between gap-4">
							<h1 className="font-mono text-lg font-medium tracking-tight">
								<span className="text-zinc-400">{today.id}</span> {today.title}
							</h1>
							<span
								className="shrink-0 font-mono text-xs text-zinc-400"
								title="Your best run: the average of your best score on each level. Levels you haven't reached count as 0."
							>
								Average <Score value={today.best} />
							</span>
						</div>
						<p className="mt-2 flex flex-wrap gap-1.5">
							<Pill>{today.topic}</Pill>
							<Pill>{today.difficulty}</Pill>
							<Pill>
								{today.active
									? `level ${today.active.level}/${today.levels}`
									: "finished"}
							</Pill>
						</p>
					</Link>
				) : (
					<p className="text-sm text-zinc-500">Nothing sent yet.</p>
				)}
				<FocusPicker
					choice={daily === "essays" ? "essays" : focus}
					onSaving={setSavingFocus}
				/>
				<div className="mt-4 flex items-center gap-3">
					<Button
						variant="primary"
						onClick={send}
						disabled={sending === "sending" || savingFocus}
					>
						{sending === "sending" ? "Sending…" : "Email me one now"}
					</Button>
					<span className="font-mono text-xs text-zinc-500">
						{sending === "sent" && "Sent. Check your inbox."}
						{sending === "empty" && "Nothing left to send."}
					</span>
				</div>
			</section>

			{inProgress.length > 1 && (
				<section>
					<Label>In progress · {inProgress.length}</Label>
					<ul className="flex flex-wrap gap-x-6 gap-y-2">
						{inProgress.map((q) => (
							<li key={q.id}>
								<Link
									to="/q/$id"
									params={{ id: q.id }}
									className="font-mono text-sm underline decoration-zinc-300 underline-offset-4 hover:decoration-zinc-900 dark:decoration-zinc-700 dark:hover:decoration-zinc-100"
								>
									{q.id} {q.title}{" "}
									<span className="text-zinc-400">L{q.active?.level}</span>
								</Link>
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
						its reading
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

/** An essay, or a question of one kind (null for any kind). */
type Choice = "essays" | Kind | null;

const FOCUSES: { value: Choice; label: string }[] = [
	{ value: "essays", label: "Essays" },
	{ value: "UI", label: "UI tickets" },
	{ value: "Build", label: "Build" },
	{ value: "Classic", label: "Classic" },
	{ value: null, label: "Any question" },
];

/** What the daily email, `next` and "Email me one now" send. */
function FocusPicker({
	choice,
	onSaving,
}: {
	choice: Choice;
	onSaving: (saving: boolean) => void;
}) {
	const router = useRouter();
	// The choice being saved, shown as selected before the save finishes.
	const [pending, setPending] = useState<{ value: Choice } | null>(null);
	const shown = pending ? pending.value : choice;

	async function choose(value: Choice) {
		setPending({ value });
		onSaving(true);
		try {
			await Promise.all([
				// sync waits for the new choice to load, so the old one doesn't flash back.
				chooseFocus({ data: value }).then(() =>
					router.invalidate({ sync: true }),
				),
				// A fast save would flash "Saving…" for a moment; hold it for a second.
				new Promise((resolve) => setTimeout(resolve, 1000)),
			]);
		} finally {
			setPending(null);
			onSaving(false);
		}
	}

	return (
		<fieldset
			aria-busy={pending !== null}
			className="mt-4 flex flex-wrap items-center gap-1 font-mono text-xs"
		>
			<legend className="sr-only">What to send</legend>
			<span className="mr-2 text-zinc-500">Send me</span>
			{FOCUSES.map((f) => (
				<button
					key={f.label}
					type="button"
					aria-pressed={shown === f.value}
					disabled={pending !== null}
					onClick={() => choose(f.value)}
					className={`rounded px-2 py-1 transition-opacity disabled:cursor-wait disabled:opacity-40 ${
						shown === f.value
							? "bg-zinc-200 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
							: "text-zinc-500 enabled:hover:text-zinc-900 dark:enabled:hover:text-zinc-100"
					}`}
				>
					{f.label}
				</button>
			))}
			{pending && <span className="ml-2 text-zinc-500">Saving…</span>}
		</fieldset>
	);
}

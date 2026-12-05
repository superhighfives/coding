import {
	createFileRoute,
	Link,
	notFound,
	redirect,
	useRouter,
} from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { clearDraft, Editor, useAutocomplete } from "#/components/editor";
import { LearnPanel } from "#/components/learn";
import { Markdown } from "#/components/markdown";
import { Shortcuts } from "#/components/shortcuts";
import {
	loadOrStartFiles,
	resetFiles,
	saveFiles,
	TicketEditor,
} from "#/components/ticket";
import {
	Button,
	DisclosureIcon,
	InlineText,
	Label,
	Pill,
	Score,
	Shortcut,
	SUMMARY,
} from "#/components/ui";
import {
	type AttemptRow,
	getQuestion,
	type QuestionView,
	showAnswer,
	showHint,
	skipLevel,
	startQuestion,
	submitAnswer,
	type VisibleLevel,
} from "#/lib/api";
import { levelTimes } from "#/lib/picker";
import { parseFiles, stageFiles } from "#/lib/ticket-files";

/**
 * Interview mode's clock. UI tickets practise a 55-minute UI mock-up
 * interview, less about 10 minutes of talking. The rest use the length of a
 * CodeSignal progressive assessment, all levels.
 */
const interviewMinutes = (kind: string) => (kind === "UI" ? 45 : 90);
const interviewKey = (runId: number) => `coding:interview:${runId}`;

export const Route = createFileRoute("/q/$id")({
	loader: async ({ params }) => {
		const q = await getQuestion({ data: params.id });
		if (!q) throw notFound();
		// An old id ("Q19") or a lowercase one: go to the page's real address.
		if (q.id !== params.id) {
			throw redirect({ to: "/q/$id", params: { id: q.id }, replace: true });
		}
		return q;
	},
	head: ({ loaderData }) => ({
		meta: [
			{
				title: loaderData
					? `${loaderData.id} · ${loaderData.title} · coding`
					: "coding",
			},
		],
	}),
	component: QuestionPage,
});

function QuestionPage() {
	const q = Route.useLoaderData();
	const router = useRouter();
	const run = q.run;
	const active = run?.status === "active";
	const runId = run?.id;
	const [interviewStartedAt, setInterviewStartedAt] = useState<number | null>(
		null,
	);

	// localStorage only exists in the browser, so read it after hydration.
	useEffect(() => {
		const saved = runId ? localStorage.getItem(interviewKey(runId)) : null;
		setInterviewStartedAt(saved ? Number(saved) : null);
	}, [runId]);

	async function start() {
		await startQuestion({ data: q.id });
		router.invalidate();
	}

	function startInterview(id: number) {
		const now = Date.now();
		localStorage.setItem(interviewKey(id), String(now));
		setInterviewStartedAt(now);
	}

	function endInterview(id: number) {
		localStorage.removeItem(interviewKey(id));
		setInterviewStartedAt(null);
	}

	// On a wide screen a ticket's workspace fills the window. When nothing comes
	// after it, drop the layout's bottom padding so the page ends with it.
	const currentLevel = q.levels.find((l) => l.n === run?.level);
	const endsWithWorkspace =
		active &&
		q.kind === "UI" &&
		!currentLevel?.answer &&
		q.attempts.length === 0;

	return (
		<main className={`space-y-10 ${endsWithWorkspace ? "lg:-mb-24" : ""}`}>
			<header>
				<p className="font-mono text-xs text-zinc-400">{q.id}</p>
				<h1 className="mt-1 font-mono text-2xl font-medium tracking-tight">
					{q.title}
				</h1>
				<p className="mt-3 flex flex-wrap items-center gap-1.5">
					<Pill>{q.topic}</Pill>
					<Pill>{q.difficulty}</Pill>
					<Pill>
						{q.totalLevels > 1 ? `${q.totalLevels} levels` : "1 level"}
					</Pill>
					{q.attempts.length > 0 && (
						<span className="ml-2 font-mono text-xs text-zinc-400">
							Latest <Score value={q.attempts[0].score} />
						</span>
					)}
					<span
						className="ml-2 font-mono text-xs text-zinc-400"
						title="Your best run: the average of your best score on each level. Levels you haven't reached count as 0."
					>
						Average <Score value={q.best} />
					</span>
				</p>
				{q.reading.length > 0 && (
					<p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs">
						<span className="text-zinc-400">Read up:</span>
						{q.reading.map((r) => (
							<Link
								key={r.slug}
								to="/read/$slug"
								params={{ slug: r.slug }}
								className="underline decoration-zinc-300 underline-offset-4 hover:decoration-zinc-900 dark:decoration-zinc-700 dark:hover:decoration-zinc-100"
							>
								{r.title}
							</Link>
						))}
					</p>
				)}
			</header>

			{q.intro && <Markdown>{q.intro}</Markdown>}

			{!run && (
				<section className="rounded-lg border border-dashed border-zinc-300 p-6 dark:border-zinc-700">
					<p className="text-sm text-zinc-500">
						Not started. Levels are revealed one at a time; each unlocks at 3/5.
					</p>
					<ol className="mt-3 space-y-1 font-mono text-xs text-zinc-400">
						{q.levelNames.map((name, i) => (
							<li key={name}>
								L{i + 1} {i === 0 ? name : "· · ·"}
							</li>
						))}
					</ol>
					<Button variant="primary" className="mt-4" onClick={start}>
						Start
					</Button>
				</section>
			)}

			{run && !active && (
				<section className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
					<span className="font-mono text-sm">
						Finished · <Score value={run.score} />
						{interviewStartedAt !== null && (
							<LevelTimes startedAt={interviewStartedAt} q={q} runId={run.id} />
						)}
					</span>
					<Button onClick={start}>Go again from level 1</Button>
				</section>
			)}

			{active && run && (
				<InterviewBar
					minutes={interviewMinutes(q.kind)}
					times={
						interviewStartedAt !== null && (
							<LevelTimes startedAt={interviewStartedAt} q={q} runId={run.id} />
						)
					}
					startedAt={interviewStartedAt}
					onStart={() => startInterview(run.id)}
					onEnd={() => endInterview(run.id)}
				/>
			)}

			{q.levels.map((l) => (
				<LevelSection
					key={l.n}
					level={l}
					q={q}
					interview={active && interviewStartedAt !== null}
					current={active && run?.level === l.n}
					attempts={q.attempts.filter(
						(a) => a.runId === run?.id && a.level === l.n,
					)}
				/>
			))}

			<History attempts={q.attempts} q={q} />
		</main>
	);
}

function InterviewBar(props: {
	minutes: number;
	/** How long each level took so far. */
	times: ReactNode;
	startedAt: number | null;
	onStart: () => void;
	onEnd: () => void;
}) {
	if (props.startedAt === null) {
		return (
			<section className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-zinc-300 p-4 dark:border-zinc-700">
				<p className="text-sm text-zinc-500">
					Practise it like the screen: {props.minutes} minutes on the clock,
					with no hints, primer, starter, walkthrough or tutor.
				</p>
				<Button onClick={props.onStart}>Start interview mode</Button>
			</section>
		);
	}
	return (
		<section className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
			<span className="font-mono text-sm">
				<Countdown startedAt={props.startedAt} minutes={props.minutes} />
				{props.times}
			</span>
			<Button onClick={props.onEnd}>End interview mode</Button>
		</section>
	);
}

/** Per-level times, such as " · L1 9:40 · L2 8:35 · L3 –". */
function LevelTimes(props: {
	startedAt: number;
	q: QuestionView;
	runId: number;
}) {
	const times = levelTimes(
		props.startedAt,
		props.q.totalLevels,
		props.q.attempts.filter((a) => a.runId === props.runId),
	);
	if (times.every((t) => t === null)) return null;
	return (
		<span
			className="text-zinc-500"
			title="Time from the level before to your first pass. Skipped or unfinished levels show –."
		>
			{times.map((t, i) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: one slot per level, in order.
				<span key={i}>
					{" · "}L{i + 1} {t === null ? "–" : clock(t)}
				</span>
			))}
		</span>
	);
}

const clock = (ms: number) => {
	const seconds = Math.floor(Math.abs(ms) / 1000);
	return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

function Countdown({
	startedAt,
	minutes,
}: {
	startedAt: number;
	minutes: number;
}) {
	const [now, setNow] = useState(() => Date.now());

	useEffect(() => {
		const timer = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(timer);
	}, []);

	const left = startedAt + minutes * 60_000 - now;
	return left >= 0 ? (
		<span>Interview mode · {clock(left)} left</span>
	) : (
		<span className="text-amber-600">Time's up · {clock(left)} over</span>
	);
}

function LevelSection(props: {
	level: VisibleLevel;
	q: QuestionView;
	interview: boolean;
	current: boolean;
	attempts: AttemptRow[];
}) {
	const { level: l, q, current } = props;
	const latest = props.attempts[0];
	return (
		<section className={current ? "" : "opacity-80"}>
			<div className="mb-4 flex items-baseline gap-3 border-t border-zinc-200 pt-6 dark:border-zinc-800">
				<h2 className="font-mono text-sm font-medium">
					Level {l.n}
					{q.totalLevels > 1 && (
						<span className="text-zinc-400">/{q.totalLevels}</span>
					)}{" "}
					· {l.name}
				</h2>
				{latest && (
					<Score value={Math.max(...props.attempts.map((a) => a.score))} />
				)}
			</div>
			<Markdown>{l.prompt}</Markdown>

			{l.hints.length > 0 && (
				<ol className="mt-4 space-y-1.5 border-l-2 border-amber-300 pl-4 text-sm text-zinc-600 dark:border-amber-700 dark:text-zinc-400">
					{l.hints.map((h, i) => (
						<li key={h}>
							<span className="mr-2 font-mono text-xs text-zinc-400">
								hint {i + 1}
							</span>
							<InlineText>{h}</InlineText>
						</li>
					))}
				</ol>
			)}

			{current && latest && <FeedbackCard attempt={latest} kind={q.kind} />}
			{current && q.run && (
				<Workspace
					runId={q.run.id}
					level={l}
					q={q}
					interview={props.interview}
					key={`${q.run.id}-${l.n}`}
				/>
			)}

			{l.answer && (
				<details
					className="group mt-6 rounded-md border border-zinc-200 dark:border-zinc-800"
					open={!current}
				>
					<summary
						className={`flex cursor-pointer select-none items-center gap-1 px-4 py-2 font-mono text-xs text-zinc-500 ${SUMMARY}`}
					>
						<DisclosureIcon />
						Model answer
					</summary>
					<div className="border-t border-zinc-200 px-4 py-2 dark:border-zinc-800">
						<Markdown>{l.answer}</Markdown>
					</div>
				</details>
			)}
		</section>
	);
}

function Workspace({
	runId,
	level,
	q,
	interview,
}: {
	runId: number;
	level: VisibleLevel;
	q: QuestionView;
	interview: boolean;
}) {
	const router = useRouter();
	const [text, setText] = useState("");
	const [editorVersion, setEditorVersion] = useState(0);
	// Set with the switch in a ticket's workspace; kept per browser.
	const [autocomplete] = useAutocomplete();
	const [busy, setBusy] = useState<null | "grading" | "other">(null);
	const [error, setError] = useState<string | null>(null);
	const key = `coding:${runId}:${level.n}`;
	const hintsLeft = level.totalHints - level.hints.length;

	async function act(kind: "grading" | "other", fn: () => Promise<unknown>) {
		setBusy(kind);
		setError(null);
		try {
			await fn();
			await router.invalidate();
		} catch (e) {
			setError(e instanceof Error ? e.message : String(e));
		} finally {
			setBusy(null);
		}
	}

	const submit = () => {
		if (!text.trim() || busy) return;
		act("grading", async () => {
			const r = await submitAnswer({ data: { runId, answer: text } });
			// A ticket's files carry on to the next level, so only clear text drafts.
			if (r.outcome.kind !== "retry" && !ticket) clearDraft(key);
		});
	};

	// A front-end ticket edits the codebase's files in place. They start from
	// the codebase plus the model answers you can already see for earlier levels.
	const ticket = q.kind === "UI";
	const start = ticket
		? stageFiles(
				q.intro,
				q.levels.flatMap((l) => (l.n < level.n && l.answer ? [l.answer] : [])),
			)
		: {};
	// Model answers to reset to: each level whose answer, and every earlier one, is visible.
	const resets = q.levels
		.filter((_, i) => q.levels.slice(0, i + 1).every((l) => l.answer))
		.map((l) => l.n);

	function resetTo(throughLevel: number) {
		const label =
			throughLevel === 0
				? "the codebase"
				: `the level ${throughLevel} model answer`;
		if (!window.confirm(`Replace all your files with ${label}?`)) return;
		const answers = q.levels.flatMap((l) =>
			l.n <= throughLevel && l.answer ? [l.answer] : [],
		);
		resetFiles(runId, level.n, stageFiles(q.intro, answers));
		setEditorVersion((v) => v + 1);
	}

	function applyStarter(code: string) {
		if (ticket) {
			const files = loadOrStartFiles(runId, start);
			const parsed = parseFiles(code, files);
			const named = Object.keys(parsed).some((p) => parsed[p] !== files[p]);
			// The starter should name its files. Keep it anyway if it doesn't.
			saveFiles(runId, named ? parsed : { ...files, "src/Starter.tsx": code });
		} else {
			localStorage.setItem(key, code);
		}
		revealEditor.current = true;
		setEditorVersion((v) => v + 1);
	}

	// After the starter goes in, bring the editor into view with the cursor in it.
	const editorBox = useRef<HTMLDivElement>(null);
	const revealEditor = useRef(false);
	useEffect(() => {
		if (!revealEditor.current || editorVersion === 0) return;
		// Next frame: the new editor is in place by then, even when React runs
		// effects twice in development and makes the editor again.
		const frame = requestAnimationFrame(() => {
			revealEditor.current = false;
			const box = editorBox.current;
			const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
			box?.scrollIntoView({
				behavior: still ? "auto" : "smooth",
				block: "start",
			});
			box
				?.querySelector<HTMLElement>(".cm-content")
				?.focus({ preventScroll: true });
		});
		return () => cancelAnimationFrame(frame);
	}, [editorVersion]);

	const actions = (
		<div className="flex flex-wrap items-center gap-2">
			<Button
				variant="primary"
				onClick={submit}
				disabled={!text.trim() || !!busy}
				className="inline-flex items-center gap-2"
			>
				{busy === "grading" ? (
					"Reviewing…"
				) : (
					<>
						Submit
						<span className="opacity-60">
							<Shortcut keyName="Enter" />
						</span>
					</>
				)}
			</Button>
			{!interview && (
				<>
					<Button
						onClick={() => act("other", () => showHint({ data: { runId } }))}
						disabled={!!busy || hintsLeft <= 0}
					>
						Hint{hintsLeft > 0 ? ` (${hintsLeft} left)` : "s used"}
					</Button>
					<Button
						onClick={() => act("other", () => showAnswer({ data: { runId } }))}
						disabled={!!busy || !!level.answer}
					>
						Show answer
					</Button>
					<Button
						onClick={() => act("other", () => skipLevel({ data: { runId } }))}
						disabled={!!busy}
					>
						Skip level
					</Button>
				</>
			)}
			{error && <span className="font-mono text-xs text-red-600">{error}</span>}
			{ticket && (
				<span className="relative inline-flex">
					<select
						value=""
						onChange={(e) => resetTo(Number(e.target.value))}
						disabled={!!busy}
						aria-label="Reset files"
						className="appearance-none rounded-md border border-zinc-300 bg-transparent py-1.5 pr-8 pl-3 font-mono text-xs text-zinc-500 hover:border-zinc-500 disabled:opacity-40 dark:border-zinc-700 dark:hover:border-zinc-500"
					>
						<option value="" disabled>
							Reset files to…
						</option>
						<option value="0">The codebase</option>
						{resets.map((n) => (
							<option key={n} value={n}>
								Level {n} model answer
							</option>
						))}
					</select>
					<ChevronDown
						className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-zinc-500"
						aria-hidden
					/>
				</span>
			)}
			<span className="ml-auto inline-flex items-center gap-2 font-mono text-xs text-zinc-400">
				{ticket && !text && "Change a file to submit ·"}
				<Shortcuts ticket={ticket} autocomplete={autocomplete} />
			</span>
		</div>
	);

	return (
		<div className="mt-6 space-y-3">
			{q.learning && !interview && (
				<LearnPanel
					runId={runId}
					tier={q.tier}
					learning={q.learning}
					draft={text}
					onUseStarter={applyStarter}
				/>
			)}
			<div ref={editorBox} className="scroll-mt-4">
				{ticket ? (
					<TicketEditor
						key={editorVersion}
						runId={runId}
						level={level.n}
						start={start}
						codebase={parseFiles(q.intro)}
						onAnswer={setText}
						onSubmit={submit}
						disabled={!!busy}
						title={`Level ${level.n} · ${level.name}`}
					>
						{actions}
					</TicketEditor>
				) : (
					<>
						<Editor
							key={editorVersion}
							storageKey={key}
							onChange={setText}
							onSubmit={submit}
							disabled={!!busy}
							autocomplete={autocomplete}
						/>
						{actions}
					</>
				)}
			</div>
		</div>
	);
}

function FeedbackCard({
	attempt: a,
	kind,
}: {
	attempt: AttemptRow;
	kind: string;
}) {
	const f = a.feedback;
	return (
		<div className="mt-6 rounded-lg border border-zinc-200 p-5 text-sm dark:border-zinc-800">
			<div className="flex items-center justify-between">
				<Score value={a.score} size="lg" />
				<span className="font-mono text-xs text-zinc-400">
					{new Date(a.createdAt).toLocaleString()} · {a.source}
				</span>
			</div>
			<p className="mt-3">
				<InlineText>{f.summary}</InlineText>
			</p>
			<FeedbackList title="What works" items={f.works} />
			<FeedbackList title="Bugs, edge cases, design" items={f.issues} />
			<FeedbackBlock
				title={kind === "UI" ? "State and rendering" : "Complexity"}
				text={f.complexity}
			/>
			<FeedbackBlock title="Going further" text={f.goingFurther} />
			{a.score < 3 && (
				<p className="mt-4 font-mono text-xs text-zinc-500">
					The next level unlocks at 3/5. Revise and submit again, or skip.
				</p>
			)}
		</div>
	);
}

function FeedbackList({ title, items }: { title: string; items: string[] }) {
	if (!items.length) return null;
	return (
		<div className="mt-4">
			<h3 className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
				{title}
			</h3>
			<ul className="mt-1.5 list-disc space-y-1 pl-5">
				{items.map((i) => (
					<li key={i}>
						<InlineText>{i}</InlineText>
					</li>
				))}
			</ul>
		</div>
	);
}

function FeedbackBlock({ title, text }: { title: string; text: string }) {
	return (
		<div className="mt-4">
			<h3 className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
				{title}
			</h3>
			<p className="mt-1.5">
				<InlineText>{text}</InlineText>
			</p>
		</div>
	);
}

function History({ attempts, q }: { attempts: AttemptRow[]; q: QuestionView }) {
	if (!attempts.length) return null;
	const runIds = [...new Set(attempts.map((a) => a.runId))];
	return (
		<section className="border-t border-zinc-200 pt-6 dark:border-zinc-800">
			<Label>Every attempt · {attempts.length}</Label>
			<ul className="space-y-2">
				{attempts.map((a) => (
					<li key={a.id}>
						<details className="group rounded-md border border-zinc-200 dark:border-zinc-800">
							<summary
								className={`flex cursor-pointer select-none items-center gap-3 px-4 py-2 font-mono text-xs ${SUMMARY}`}
							>
								<DisclosureIcon />
								<Score value={a.score} />
								<span>
									L{a.level} · {q.levelNames[a.level - 1]}
								</span>
								{runIds.length > 1 && (
									<span className="text-zinc-400">
										run {runIds.length - runIds.indexOf(a.runId)}
									</span>
								)}
								<span className="ml-auto text-zinc-400">
									{new Date(a.createdAt).toLocaleDateString()} · {a.source}
								</span>
							</summary>
							<div className="border-t border-zinc-200 px-4 py-3 dark:border-zinc-800">
								<pre className="overflow-x-auto rounded bg-zinc-50 p-3 font-mono text-[13px] leading-6 dark:bg-zinc-900">
									{a.answer}
								</pre>
								<FeedbackCard attempt={a} kind={q.kind} />
							</div>
						</details>
					</li>
				))}
			</ul>
		</section>
	);
}

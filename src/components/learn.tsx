import { useRouter } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
	type LearningState,
	openHelp,
	openStep,
	type Tier,
	talkToTutor,
} from "#/lib/api";
import { highlight } from "#/lib/highlight";
import { Markdown } from "./markdown";
import { Button, InlineText } from "./ui";

/**
 * Training wheels on the web view: the primer, starter code, the step-by-step
 * walkthrough and the tutor. What comes open by default depends on the tier;
 * everything else is a click away. Opening anything is recorded as help used.
 */
export function LearnPanel(props: {
	runId: number;
	tier: Tier;
	learning: LearningState;
	draft: string;
	onUseStarter: (code: string) => void;
}) {
	const { runId, tier, learning: l } = props;
	const router = useRouter();
	// What's opening, shown on its own button: the panel's foot is off screen.
	const [busy, setBusy] = useState<{ parts: Part[]; label: string } | null>(
		null,
	);
	const [error, setError] = useState<string | null>(null);
	const label = (part: Part, idle: string) =>
		busy?.parts.includes(part) ? busy.label : idle;

	async function act(parts: Part[], label: string, fn: () => Promise<unknown>) {
		setBusy({ parts, label });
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

	// Up-front help for this tier opens itself the first time you land here.
	const autoOpened = useRef(false);
	useEffect(() => {
		if (autoOpened.current || tier === "off") return;
		const wantPrimer = tier === "full" && !l.help.primer;
		const wantStarter = !l.help.starter;
		if (!wantPrimer && !wantStarter) return;
		autoOpened.current = true;
		act(
			[...(wantPrimer ? ["primer" as const] : []), "starter"],
			l.written ? "Opening…" : "Writing your guide (first time only)…",
			async () => {
				if (wantPrimer) await openHelp({ data: { runId, part: "primer" } });
				if (wantStarter) await openHelp({ data: { runId, part: "starter" } });
			},
		);
	});

	const writing = l.written
		? "Opening…"
		: "Writing your guide (first time only)…";
	const stepsOpened = l.stepsOpened;
	const stepsDone = l.totalSteps !== null && stepsOpened > l.totalSteps;

	return (
		<div className="mt-6 space-y-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
			<div className="flex items-center justify-between">
				<h3 className="font-mono text-xs uppercase tracking-wider text-zinc-400">
					Training wheels
				</h3>
				<span className="font-mono text-[11px] text-zinc-400">
					{tierLabel(tier)}
				</span>
			</div>

			<Section title="The idea behind it" open={tier === "full"}>
				{l.primer ? (
					<Markdown>{l.primer}</Markdown>
				) : (
					<Button
						disabled={!!busy}
						onClick={() =>
							act(["primer"], writing, () =>
								openHelp({ data: { runId, part: "primer" } }),
							)
						}
					>
						{label("primer", "Show the primer")}
					</Button>
				)}
			</Section>

			<Section title="Starter code" open={tier !== "off"}>
				{l.starter ? (
					<div className="space-y-2">
						<div className="md">
							<pre>
								<code
									// biome-ignore lint/security/noDangerouslySetInnerHtml: highlight() escapes the code
									dangerouslySetInnerHTML={{
										__html: highlight(l.starter, "ts") ?? "",
									}}
								/>
							</pre>
						</div>
						<Button onClick={() => l.starter && props.onUseStarter(l.starter)}>
							{props.draft.trim()
								? "Replace the editor with this"
								: "Put it in the editor"}
						</Button>
					</div>
				) : (
					<Button
						disabled={!!busy}
						onClick={() =>
							act(["starter"], writing, () =>
								openHelp({ data: { runId, part: "starter" } }),
							)
						}
					>
						{label("starter", "Show starter code")}
					</Button>
				)}
			</Section>

			<Section title="Walk me through it" open={stepsOpened > 0}>
				<ol className="space-y-4">
					{l.steps.map((s, i) => (
						<li key={s.title} className="text-sm">
							<p className="font-mono text-xs text-zinc-400">
								Step {i + 1}
								{l.totalSteps ? ` of ${l.totalSteps}` : ""}
							</p>
							<p className="mt-0.5 font-medium">{s.title}</p>
							<div className="mt-1">
								<Markdown>{s.task}</Markdown>
							</div>
							{s.revealed && (
								<div className="mt-2 border-l-2 border-emerald-300 pl-3 dark:border-emerald-800">
									<Markdown>{s.reveal}</Markdown>
								</div>
							)}
						</li>
					))}
				</ol>
				{!stepsDone && (
					<Button
						className="mt-3"
						disabled={!!busy}
						onClick={() =>
							act(["step"], writing, () => openStep({ data: { runId } }))
						}
					>
						{label(
							"step",
							stepsOpened === 0
								? "Start the walkthrough"
								: stepsOpened === l.totalSteps
									? "Show how to think about it"
									: "I've had a go: show me, then the next step",
						)}
					</Button>
				)}
				{stepsDone && (
					<p className="mt-3 font-mono text-xs text-zinc-500">
						That's the whole walkthrough. Write it up in the editor.
					</p>
				)}
			</Section>

			<Tutor runId={runId} messages={l.messages} draft={props.draft} />

			{error && <p className="font-mono text-xs text-red-600">{error}</p>}
		</div>
	);
}

type Part = "primer" | "starter" | "step";

function tierLabel(tier: Tier) {
	if (tier === "full") return "full help: primer and starter come open";
	if (tier === "light") return "lighter: starter code only";
	return "off: everything's on request";
}

function Section(props: {
	title: string;
	open: boolean;
	children: React.ReactNode;
}) {
	return (
		<details
			open={props.open}
			className="group border-t border-zinc-100 pt-3 dark:border-zinc-900"
		>
			<summary className="cursor-pointer select-none font-mono text-xs text-zinc-600 dark:text-zinc-400">
				{props.title}
			</summary>
			<div className="mt-3">{props.children}</div>
		</details>
	);
}

function Tutor(props: {
	runId: number;
	messages: LearningState["messages"];
	draft: string;
}) {
	const router = useRouter();
	const [text, setText] = useState("");
	const [pending, setPending] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);

	async function send() {
		const message = text.trim();
		if (!message || pending) return;
		setPending(message);
		setText("");
		setError(null);
		try {
			await talkToTutor({
				data: { runId: props.runId, text: message, draft: props.draft },
			});
			await router.invalidate();
		} catch (e) {
			setText(message);
			setError(e instanceof Error ? e.message : String(e));
		} finally {
			setPending(null);
		}
	}

	return (
		<Section title="Talk it through" open={props.messages.length > 0}>
			<ul className="space-y-3 text-sm">
				{props.messages.map((m) => (
					<li
						key={m.createdAt + m.role}
						className={m.role === "you" ? "text-zinc-500" : ""}
					>
						<span className="mr-2 font-mono text-[11px] uppercase text-zinc-400">
							{m.role}
						</span>
						{m.role === "tutor" ? (
							<Markdown>{m.content}</Markdown>
						) : (
							<InlineText>{m.content}</InlineText>
						)}
					</li>
				))}
				{pending && (
					<li className="text-zinc-500">
						<span className="mr-2 font-mono text-[11px] uppercase text-zinc-400">
							you
						</span>
						{pending}
						<p className="mt-2 font-mono text-xs text-zinc-400">Thinking…</p>
					</li>
				)}
			</ul>
			<div className="mt-3 flex gap-2">
				<textarea
					value={text}
					onChange={(e) => setText(e.target.value)}
					onKeyDown={(e) => {
						if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send();
					}}
					rows={2}
					placeholder="Where are you stuck? The tutor sees your editor too."
					className="min-w-0 flex-1 rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"
				/>
				<Button
					variant="primary"
					onClick={send}
					disabled={!text.trim() || !!pending}
				>
					Ask
				</Button>
			</div>
			{error && <p className="mt-2 font-mono text-xs text-red-600">{error}</p>}
		</Section>
	);
}

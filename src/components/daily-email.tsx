import { Link, useRouter } from "@tanstack/react-router";
import { Mail } from "lucide-react";
import { useId, useState } from "react";
import { chooseDaily, emailMeOne } from "#/lib/api";
import type { Kind } from "#/lib/questions-md";
import type { Daily } from "#/lib/runs";
import { Button } from "./ui";

type Choice = { daily: Daily; focus: Kind | null };

const FORMATS: { value: Daily; label: string; blurb: string }[] = [
	{
		value: "essays",
		label: "Essays",
		blurb:
			"A long read on one idea, built up from a small example. It ends with reading to go deeper and questions to try.",
	},
	{
		value: "questions",
		label: "Lessons",
		blurb:
			"One question to solve on the site, with a short lesson on the ideas it uses. Each level gets a score, and help fades as you improve.",
	},
];

const GROUPS: { value: Kind | null; label: string; blurb: string }[] = [
	{
		value: "UI",
		label: "UI",
		blurb: "React: state, effects and forms, and screens built from a mockup.",
	},
	{
		value: "Build",
		label: "Build",
		blurb:
			"Small systems, such as a key-value store, that grow a level at a time.",
	},
	{
		value: "Classic",
		label: "Classic",
		blurb:
			"Algorithms and data structures, with a time and space cost to aim for.",
	},
	{ value: null, label: "Surprise me", blurb: "All three, mixed." },
];

/** What the daily email, `next` and "Email me one now" send, and a way to send one. */
export function DailyEmail({
	choice,
	nextEssay,
	now,
}: {
	choice: Choice;
	nextEssay: { slug: string; title: string; minutes: number } | null;
	now: number;
}) {
	const router = useRouter();
	// The choice being saved, shown as selected before the save finishes.
	const [pending, setPending] = useState<Choice | null>(null);
	const [sending, setSending] = useState<"idle" | "sending" | "sent" | "empty">(
		"idle",
	);
	const shown = pending ?? choice;
	const format = FORMATS.find((f) => f.value === shown.daily) ?? FORMATS[0];
	const group = GROUPS.find((g) => g.value === shown.focus) ?? GROUPS[3];

	async function choose(next: Choice) {
		setPending(next);
		try {
			await Promise.all([
				// sync waits for the new choice to load, so the old one doesn't flash back.
				chooseDaily({ data: next }).then(() =>
					router.invalidate({ sync: true }),
				),
				// A fast save would flash "Saving…" for a moment; hold it for a second.
				new Promise((resolve) => setTimeout(resolve, 1000)),
			]);
		} finally {
			setPending(null);
		}
	}

	async function send() {
		setSending("sending");
		const result = await emailMeOne();
		setSending(result.sent ? "sent" : "empty");
		router.invalidate();
	}

	return (
		<section
			aria-labelledby="daily-email"
			className="relative overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/40"
		>
			{/* An airmail edge along the top. */}
			<div
				aria-hidden
				className="h-1.5 bg-[repeating-linear-gradient(135deg,var(--color-amber-500)_0_12px,transparent_12px_20px,var(--color-sky-500)_20px_32px,transparent_32px_40px)] opacity-70"
			/>
			<Postmark
				now={now}
				className="pointer-events-none absolute top-4 -right-10 w-52 -rotate-6 text-amber-600/70 sm:-right-12 sm:w-64 dark:text-amber-400/60"
			/>

			<div className="relative space-y-5 p-5 sm:p-6">
				<header className="flex items-start gap-3 pr-36 sm:pr-52">
					<span className="grid size-9 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-400/10 dark:text-amber-400">
						<Mail className="size-4.5" aria-hidden />
					</span>
					<div>
						<h2
							id="daily-email"
							className="font-mono text-sm font-medium tracking-tight"
						>
							The daily email
						</h2>
						<p className="mt-0.5 text-sm text-zinc-500">
							Arrives every day at 15:00 UTC. Reply to talk it through.
						</p>
					</div>
				</header>

				<fieldset
					aria-busy={pending !== null}
					disabled={pending !== null}
					className="grid grid-cols-[4.5rem_1fr] items-center gap-x-3 gap-y-2 font-mono text-xs"
				>
					<legend className="sr-only">What to send</legend>
					<span className="text-zinc-500">Send me</span>
					<Segments
						label="Format"
						options={FORMATS}
						value={shown.daily}
						onChange={(daily) => choose({ ...shown, daily })}
					/>
					<span className="text-zinc-500">About</span>
					<Segments
						label="Group"
						options={GROUPS}
						value={shown.focus}
						onChange={(focus) => choose({ ...shown, focus })}
					/>
				</fieldset>

				<dl className="max-w-prose space-y-1.5 text-sm">
					<div>
						<dt className="inline font-medium">{format.label}. </dt>
						<dd className="inline text-zinc-500">{format.blurb}</dd>
					</div>
					<div>
						<dt className="inline font-medium">{group.label}. </dt>
						<dd className="inline text-zinc-500">{group.blurb}</dd>
					</div>
				</dl>

				<footer className="flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-zinc-300 pt-4 dark:border-zinc-700">
					<p className="font-mono text-xs text-zinc-500">
						{pending ? (
							"Saving…"
						) : shown.daily === "essays" && nextEssay ? (
							<>
								Next:{" "}
								<Link
									to="/essays/$slug"
									params={{ slug: nextEssay.slug }}
									className="text-zinc-900 underline decoration-zinc-300 underline-offset-4 hover:decoration-zinc-900 dark:text-zinc-100 dark:decoration-zinc-700 dark:hover:decoration-zinc-100"
								>
									{nextEssay.title}
								</Link>{" "}
								· {nextEssay.minutes} min
							</>
						) : shown.daily === "questions" ? (
							`Next: a new ${shown.focus ?? ""}${shown.focus ? " " : ""}question.`
						) : null}
					</p>
					<div className="flex items-center gap-3">
						<span className="font-mono text-xs text-zinc-500" role="status">
							{sending === "sent" && "Sent. Check your inbox."}
							{sending === "empty" && "Nothing left to send."}
						</span>
						<Button
							variant="primary"
							onClick={send}
							disabled={sending === "sending" || pending !== null}
						>
							{sending === "sending" ? "Sending…" : "Email me one now"}
						</Button>
					</div>
				</footer>
			</div>
		</section>
	);
}

function Segments<T>({
	label,
	options,
	value,
	onChange,
}: {
	label: string;
	options: { value: T; label: string }[];
	value: T;
	onChange: (value: T) => void;
}) {
	return (
		<fieldset className="flex w-fit flex-wrap gap-0.5 rounded-lg border border-zinc-200 bg-white p-0.5 dark:border-zinc-800 dark:bg-zinc-950">
			<legend className="sr-only">{label}</legend>
			{options.map((o) => (
				<button
					key={o.label}
					type="button"
					aria-pressed={value === o.value}
					onClick={() => onChange(o.value)}
					className={`rounded-md px-2.5 py-1 transition-colors disabled:cursor-wait ${
						value === o.value
							? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
							: "text-zinc-500 enabled:hover:text-zinc-900 dark:enabled:hover:text-zinc-100"
					}`}
				>
					{o.label}
				</button>
			))}
		</fieldset>
	);
}

/** A round postmark with today's date and wavy cancel lines, inked a little unevenly. */
function Postmark({ now, className }: { now: number; className?: string }) {
	// SVG ids must be unique on the page and safe inside url(#…).
	const id = useId().replace(/[^a-zA-Z0-9-]/g, "");
	// UTC, so the server and the browser draw the same date.
	const date = new Date(now);
	const month = date
		.toLocaleString("en-US", { month: "short", timeZone: "UTC" })
		.toUpperCase();
	const day = date.toLocaleString("en-US", { day: "2-digit", timeZone: "UTC" });
	const year = date.getUTCFullYear();
	const waves = [34, 46, 58, 70, 82].map((y) => {
		let d = `M114 ${y}`;
		for (let x = 114; x < 220; x += 16) d += ` q4 -5 8 0 t8 0`;
		return d;
	});

	return (
		<svg viewBox="0 0 220 120" className={className} aria-hidden>
			<defs>
				<filter id={`${id}-ink`}>
					<feTurbulence
						type="fractalNoise"
						baseFrequency="0.9"
						numOctaves="2"
						seed="4"
					/>
					<feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.6" />
					<feComposite in="SourceGraphic" operator="in" />
				</filter>
				<path id={`${id}-top`} d="M22 58 A38 38 0 0 1 98 58" />
				<path id={`${id}-bottom`} d="M18 58 A42 42 0 0 0 102 58" />
			</defs>
			<g
				filter={`url(#${id}-ink)`}
				fill="none"
				stroke="currentColor"
				strokeWidth="2"
			>
				<circle cx="60" cy="58" r="50" />
				<circle cx="60" cy="58" r="32" strokeWidth="1.2" />
				{waves.map((d) => (
					<path key={d} d={d} strokeLinecap="round" />
				))}
				<g
					fill="currentColor"
					stroke="none"
					fontFamily="ui-monospace, monospace"
					textAnchor="middle"
				>
					<text fontSize="8.5" letterSpacing="1.2">
						<textPath href={`#${id}-top`} startOffset="50%">
							CODING · DAILY
						</textPath>
					</text>
					<text fontSize="8" letterSpacing="1.5">
						<textPath href={`#${id}-bottom`} startOffset="50%">
							15:00 UTC
						</textPath>
					</text>
					<text x="60" y="52" fontSize="9" letterSpacing="1">
						{month}
					</text>
					<text x="60" y="66" fontSize="14" fontWeight="700">
						{day}
					</text>
					<text x="60" y="77" fontSize="7" letterSpacing="1">
						{year}
					</text>
				</g>
			</g>
		</svg>
	);
}

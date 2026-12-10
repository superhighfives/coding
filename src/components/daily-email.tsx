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

type Accent = {
	picked: string;
	/** A quieter "picked", for the second row. */
	soft: string;
	dot: string;
	icon: string;
	postmark: string;
};

/** Essays are amber and lessons are sky, so the format shows at a glance. */
const ACCENTS: Record<Daily, Accent> = {
	essays: {
		picked:
			"border-amber-500 ring-amber-500 dark:border-amber-400 dark:ring-amber-400",
		soft: "border-amber-500/40 bg-amber-500/5 dark:border-amber-400/30 dark:bg-amber-400/5",
		dot: "bg-amber-500 dark:bg-amber-400",
		icon: "bg-amber-100 text-amber-700 dark:bg-amber-400/10 dark:text-amber-400",
		postmark: "text-amber-600/70 dark:text-amber-400/60",
	},
	questions: {
		picked: "border-sky-500 ring-sky-500 dark:border-sky-400 dark:ring-sky-400",
		soft: "border-sky-500/40 bg-sky-500/5 dark:border-sky-400/30 dark:bg-sky-400/5",
		dot: "bg-sky-500 dark:bg-sky-400",
		icon: "bg-sky-100 text-sky-700 dark:bg-sky-400/10 dark:text-sky-400",
		postmark: "text-sky-600/70 dark:text-sky-400/60",
	},
};

const GROUPS: { value: Kind | null; label: string; blurb: string }[] = [
	{
		value: "UI",
		label: "UI",
		blurb: "React state, effects and forms, and screens built from a mockup.",
	},
	{
		value: "Build",
		label: "Build",
		blurb: "Small systems, such as a key-value store, grown a level at a time.",
	},
	{
		value: "Classic",
		label: "Classic",
		blurb: "Algorithms and data structures, with a cost to aim for.",
	},
	{ value: null, label: "Surprise me", blurb: "Any of the three, mixed." },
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
	const accent = ACCENTS[shown.daily];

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
			// The padding shows an airmail stripe around the edge.
			className="rounded-xl bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,var(--color-amber-500)_65%,transparent)_0_12px,transparent_12px_20px,color-mix(in_oklab,var(--color-sky-500)_65%,transparent)_20px_32px,transparent_32px_40px)] p-0.5"
		>
			<div className="relative overflow-hidden rounded-[10px] bg-zinc-50 dark:bg-zinc-950">
				<Postmark
					now={now}
					className={`pointer-events-none absolute top-3 -right-8 w-44 -rotate-6 transition-colors sm:-right-10 sm:w-56 ${accent.postmark}`}
				/>

				<div className="relative space-y-5 p-5 sm:p-6">
					<header className="flex min-h-24 items-end gap-3 pr-36 sm:min-h-28 sm:pr-56">
						<span
							className={`grid size-9 shrink-0 place-items-center rounded-lg transition-colors ${accent.icon}`}
						>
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
						className="space-y-4"
					>
						<legend className="sr-only">What to send</legend>
						<Options
							label="Send me"
							options={FORMATS}
							value={shown.daily}
							onChange={(daily) => choose({ ...shown, daily })}
							className="sm:grid-cols-2"
							accent={(daily) => ACCENTS[daily]}
						/>
						<Options
							label="About"
							options={GROUPS}
							value={shown.focus}
							onChange={(focus) => choose({ ...shown, focus })}
							className="grid-cols-2 sm:grid-cols-4"
							accent={() => accent}
							quiet
						/>
					</fieldset>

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
			</div>
		</section>
	);
}

/** A choice as a row of cards, each with a title and what it means. */
function Options<T>({
	label,
	options,
	value,
	onChange,
	className,
	accent,
	quiet = false,
}: {
	label: string;
	options: { value: T; label: string; blurb: string }[];
	value: T;
	onChange: (value: T) => void;
	className: string;
	/** The colors for an option when it's picked. */
	accent: (value: T) => Accent;
	/** Smaller and softer, for a choice that matters less. */
	quiet?: boolean;
}) {
	return (
		<fieldset>
			<legend className="mb-2 font-mono text-xs text-zinc-500">{label}</legend>
			<div className={`grid gap-2 ${className}`}>
				{options.map((o) => {
					const on = value === o.value;
					const color = accent(o.value);
					return (
						<button
							key={o.label}
							type="button"
							aria-pressed={on}
							onClick={() => onChange(o.value)}
							className={`flex flex-col gap-1 rounded-lg border text-left transition-colors disabled:cursor-wait ${
								quiet ? "px-3 py-2.5" : "p-3"
							} ${
								on
									? quiet
										? color.soft
										: `bg-white ring-1 dark:bg-zinc-900/60 ${color.picked}`
									: quiet
										? "border-transparent bg-zinc-100/70 enabled:hover:bg-zinc-100 dark:bg-zinc-900/50 dark:enabled:hover:bg-zinc-900"
										: "border-zinc-200 bg-white/60 enabled:hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950/40 dark:enabled:hover:border-zinc-600"
							}`}
						>
							<span
								className={`flex items-center justify-between gap-2 font-mono font-medium ${
									quiet ? `text-xs ${on ? "" : "text-zinc-500"}` : "text-sm"
								}`}
							>
								{o.label}
								<span
									aria-hidden
									className={`rounded-full ${quiet ? "size-1.5" : "size-2"} ${
										on
											? color.dot
											: quiet
												? "hidden"
												: "bg-zinc-200 dark:bg-zinc-800"
									}`}
								/>
							</span>
							<span
								className={`leading-relaxed text-zinc-500 ${quiet ? "text-[11px]" : "text-xs"}`}
							>
								{o.blurb}
							</span>
						</button>
					);
				})}
			</div>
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
						baseFrequency="1.4"
						numOctaves="2"
						seed="4"
					/>
					<feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.1 1.45" />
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

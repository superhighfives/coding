import { ChevronRight, Command, CornerDownLeft } from "lucide-react";
import type { ReactNode } from "react";

/** Model-written text: escaped, with `code` spans kept. */
export function InlineText({ children }: { children: string }) {
	let offset = 0;
	const parts = children.split(/(`[^`]+`)/g).map((text) => {
		const key = offset;
		offset += text.length;
		return { text, key };
	});
	return (
		<>
			{parts.map(({ text, key }) =>
				text.length > 2 && text.startsWith("`") && text.endsWith("`") ? (
					<code
						key={key}
						className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-[13px] dark:bg-zinc-800"
					>
						{text.slice(1, -1)}
					</code>
				) : (
					text
				),
			)}
		</>
	);
}

export function Score({
	value,
	size = "sm",
}: {
	value: number | null;
	size?: "sm" | "lg";
}) {
	if (value === null)
		return (
			<span className="font-mono text-zinc-300 dark:text-zinc-700">·····</span>
		);
	const full = Math.round(value);
	return (
		<span
			className={`font-mono ${size === "lg" ? "text-base" : "text-xs"}`}
			title={`${value}/5`}
		>
			<span className={scoreColor(value)}>{"■".repeat(full)}</span>
			<span className="text-zinc-300 dark:text-zinc-700">
				{"■".repeat(5 - full)}
			</span>
			<span className="ml-1.5 text-zinc-500">{value}</span>
		</span>
	);
}

export function scoreColor(v: number) {
	if (v >= 4) return "text-emerald-600 dark:text-emerald-400";
	if (v >= 3) return "text-amber-500 dark:text-amber-400";
	return "text-red-500 dark:text-red-400";
}

export function Pill({ children }: { children: ReactNode }) {
	return (
		<span className="rounded border border-zinc-200 px-1.5 py-0.5 font-mono text-[11px] text-zinc-500 dark:border-zinc-800">
			{children}
		</span>
	);
}

export function Button(
	props: React.ButtonHTMLAttributes<HTMLButtonElement> & {
		variant?: "primary" | "ghost";
	},
) {
	const { variant = "ghost", className = "", ...rest } = props;
	const styles =
		variant === "primary"
			? "bg-zinc-900 text-white enabled:hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:enabled:hover:bg-white"
			: "border border-zinc-300 text-zinc-700 enabled:hover:border-zinc-500 enabled:hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-300 dark:enabled:hover:border-zinc-500 dark:enabled:hover:text-white";
	return (
		<button
			type="button"
			{...rest}
			className={`rounded-md px-3 py-1.5 font-mono text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${styles} ${className}`}
		/>
	);
}

/**
 * The open/closed arrow for a <summary>, in place of the browser's triangle.
 * Its <details> needs the "group" class, and the <summary> needs SUMMARY.
 */
export function DisclosureIcon() {
	return (
		<ChevronRight
			className="size-3.5 shrink-0 transition-transform group-open:rotate-90"
			aria-hidden
		/>
	);
}

/** Hides the browser's own triangle on a <summary>. */
export const SUMMARY = "list-none [&::-webkit-details-marker]:hidden";

/** A ⌘ keyboard shortcut, drawn with icons. */
export function Shortcut({ keyName }: { keyName: string }) {
	return (
		<kbd
			className="inline-flex items-center gap-0.5 font-mono"
			aria-label={`Command ${keyName}`}
		>
			<Command className="size-3" aria-hidden />
			{keyName === "Enter" ? (
				<CornerDownLeft className="size-3" aria-hidden />
			) : (
				keyName
			)}
		</kbd>
	);
}

export function Label({ children }: { children: ReactNode }) {
	return (
		<h2 className="mb-3 font-mono text-xs uppercase tracking-wider text-zinc-400">
			{children}
		</h2>
	);
}

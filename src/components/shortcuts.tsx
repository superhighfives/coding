import {
	ArrowBigUp,
	ArrowDown,
	ArrowUp,
	ChevronUp,
	Command,
	CornerDownLeft,
	Keyboard,
	type LucideIcon,
	Option,
} from "lucide-react";
import { useId } from "react";

/**
 * The editor's keyboard shortcuts, in a popover under the editor. One list
 * for both editors; a ticket adds quick open, and suggestions show only when
 * autocomplete is on. The keys match the keymaps in editor.tsx and
 * ticket.tsx, and CodeMirror's defaults.
 */
const SHORTCUTS: {
	keys: string;
	does: string;
	when?: "ticket" | "complete";
}[] = [
	{ keys: "⌘ ↵", does: "Submit" },
	{ keys: "⌘ P", does: "Go to a file", when: "ticket" },
	{ keys: "⌘ S", does: "Fix indenting" },
	{ keys: "⇧ ⌥ F", does: "Fix indenting, as in VS Code" },
	{ keys: "⌘ F", does: "Find and replace" },
	{ keys: "⌘ D", does: "Select the next match" },
	{ keys: "⌘ /", does: "Comment or uncomment" },
	{ keys: "⌘ L", does: "Select the line" },
	{ keys: "⌃ G", does: "Go to a line" },
	{ keys: "⌥ ↑ ↓", does: "Move the line" },
	{ keys: "⇧ ⌥ ↑ ↓", does: "Copy the line" },
	{ keys: "⇧ ⌘ K", does: "Delete the line" },
	{ keys: "⌘ [ ]", does: "Indent less or more" },
	{ keys: "⌃ Space", does: "Show suggestions", when: "complete" },
];

// Each glyph in `keys`, drawn as an icon, with a name for screen readers.
const GLYPHS: Record<string, { icon: LucideIcon; name: string }> = {
	"⌘": { icon: Command, name: "Command" },
	"⇧": { icon: ArrowBigUp, name: "Shift" },
	"⌥": { icon: Option, name: "Option" },
	"⌃": { icon: ChevronUp, name: "Control" },
	"↵": { icon: CornerDownLeft, name: "Return" },
	"↑": { icon: ArrowUp, name: "Up" },
	"↓": { icon: ArrowDown, name: "Down" },
};

function Keys({ keys }: { keys: string }) {
	const parts = keys.split(" ");
	return (
		<kbd
			className="inline-flex items-center gap-1 whitespace-nowrap text-zinc-900 dark:text-zinc-100"
			aria-label={parts.map((k) => GLYPHS[k]?.name ?? k).join(" ")}
		>
			{parts.map((k) => {
				const glyph = GLYPHS[k];
				return glyph ? (
					<glyph.icon key={k} className="size-3.5" aria-hidden />
				) : (
					<span
						key={k}
						className="inline-flex h-3.5 min-w-3.5 items-center justify-center leading-none"
						aria-hidden
					>
						{k}
					</span>
				);
			})}
		</kbd>
	);
}

export function Shortcuts(props: { ticket: boolean; autocomplete: boolean }) {
	const id = useId();
	// For CSS anchor positioning; useId's characters aren't valid in a name.
	const anchor = `--shortcuts-${id.replace(/[^\w-]/g, "")}`;
	const shown = SHORTCUTS.filter(
		(s) =>
			!s.when ||
			(s.when === "ticket" && props.ticket) ||
			(s.when === "complete" && props.autocomplete),
	);
	return (
		<>
			<button
				type="button"
				popoverTarget={id}
				className="inline-flex items-center gap-1 rounded px-1 font-mono text-xs text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
				style={{ anchorName: anchor }}
			>
				<Keyboard className="size-3.5" aria-hidden />
				Shortcuts
			</button>
			<div
				id={id}
				popover="auto"
				className="m-0 rounded-md border border-zinc-300 bg-white p-3 font-mono text-xs text-zinc-700 shadow-lg dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
				style={{
					positionAnchor: anchor,
					inset: "auto",
					bottom: "anchor(top)",
					right: "anchor(right)",
					marginBottom: "0.5rem",
				}}
			>
				<dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
					{shown.map((s) => (
						<div key={s.keys} className="contents">
							<dt>
								<Keys keys={s.keys} />
							</dt>
							<dd className="text-zinc-500">{s.does}</dd>
						</div>
					))}
				</dl>
			</div>
		</>
	);
}

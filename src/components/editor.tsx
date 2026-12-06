import { autocompletion } from "@codemirror/autocomplete";
import { indentWithTab, selectLine } from "@codemirror/commands";
import { css } from "@codemirror/lang-css";
import { javascript } from "@codemirror/lang-javascript";
import { indentRange, syntaxHighlighting } from "@codemirror/language";
import { gotoLine } from "@codemirror/search";
import { EditorState, StateEffect, StateField } from "@codemirror/state";
import {
	Decoration,
	type DecorationSet,
	EditorView,
	keymap,
} from "@codemirror/view";
import { classHighlighter } from "@lezer/highlight";
import { basicSetup } from "codemirror";
import { useEffect, useRef, useState } from "react";
import { tsx } from "#/lib/tsx";

/**
 * A TypeScript editor (or TSX or CSS, with `language`). Uncontrolled: it reports changes, and the draft is kept
 * in localStorage under `storageKey` so a reload doesn't lose your work.
 * ⌘/Ctrl+Enter calls onSubmit. Pasted code is re-indented to fit, and
 * ⌘/Ctrl+S re-indents the whole draft.
 *
 * Most of VS Code's shortcuts work as they come (⌘D, ⌥↑/↓, ⌘/, ⇧⌘K). The
 * keymap adds the ones CodeMirror binds to other keys: ⌘L selects the line,
 * Ctrl+G goes to a line and ⇧⌥F formats (re-indents).
 */
export function Editor(props: {
	storageKey: string;
	onChange: (value: string) => void;
	onSubmit: () => void;
	disabled?: boolean;
	language?: "ts" | "tsx" | "css";
	className?: string;
	/** False turns off completion suggestions, as in an IDE without them. */
	autocomplete?: boolean;
	/**
	 * Go to definition: what ⌘-click (Ctrl-click off a Mac) at `pos` opens,
	 * with the span to highlight while ⌘ is held over it, or null for
	 * nothing. (⌥-click adds a cursor.)
	 */
	definition?: (
		doc: string,
		pos: number,
	) => { from: number; to: number; open: () => void } | null;
}) {
	const host = useRef<HTMLDivElement>(null);
	const view = useRef<EditorView | null>(null);
	const latest = useRef(props);
	latest.current = props;

	useEffect(() => {
		if (!host.current) return;
		const initial = localStorage.getItem(props.storageKey) ?? "";

		// Go to definition: what's under the pointer while ⌘ (or Ctrl) is held.
		let pointer: { x: number; y: number } | null = null;
		const definitionAt = (
			view: EditorView,
			event: { metaKey: boolean; ctrlKey: boolean } | null,
		) => {
			const find = latest.current.definition;
			if (!find || !pointer || !event || !(event.metaKey || event.ctrlKey))
				return null;
			const pos = view.posAtCoords(pointer);
			return pos === null ? null : find(view.state.doc.toString(), pos);
		};
		const highlight = (
			view: EditorView,
			event: { metaKey: boolean; ctrlKey: boolean } | null,
		) => {
			const target = definitionAt(view, event);
			const next = target && { from: target.from, to: target.to };
			const now = view.state.field(goToHighlight).iter();
			const same = next
				? now.value !== null && now.from === next.from && now.to === next.to
				: now.value === null;
			if (!same) view.dispatch({ effects: setGoTo.of(next) });
		};
		latest.current.onChange(initial);
		const v = new EditorView({
			parent: host.current,
			state: EditorState.create({
				doc: initial,
				extensions: [
					keymap.of([
						{
							key: "Mod-Enter",
							run: () => {
								latest.current.onSubmit();
								return true;
							},
						},
						indentWithTab,
						{ key: "Mod-s", run: reindentAll },
						{ key: "Shift-Alt-f", run: reindentAll },
						{ key: "Mod-l", run: selectLine },
						{ key: "Ctrl-g", run: gotoLine },
					]),
					basicSetup,
					// No sources means no suggestions, even on Ctrl+Space.
					props.autocomplete === false ? autocompletion({ override: [] }) : [],
					props.language === "css"
						? css()
						: props.language === "tsx"
							? tsx()
							: javascript({ typescript: true }),
					// The same tok-* classes as code in the Markdown, so they share colors.
					// basicSetup's own style is only a fallback, so this replaces it.
					syntaxHighlighting(classHighlighter),
					reindentPaste,
					EditorState.tabSize.of(2),
					// Lets styles.css hide the active line highlight under a selection.
					EditorView.editorAttributes.compute(["selection"], (state) => ({
						class: state.selection.main.empty ? "" : "cm-has-selection",
					})),
					EditorView.theme({
						".cm-scroller": {
							fontFamily: "var(--font-mono)",
							lineHeight: "1.6",
						},
					}),
					// ⌥-click adds a cursor, as in VS Code, so ⌘-click is free for go to definition.
					EditorView.clickAddsSelectionRange.of((event) => event.altKey),
					goToHighlight,
					EditorView.domEventHandlers({
						mousedown(event, view) {
							const target = definitionAt(view, event);
							if (!target) return false;
							event.preventDefault();
							target.open();
							return true;
						},
						mousemove(event, view) {
							pointer = { x: event.clientX, y: event.clientY };
							highlight(view, event);
						},
						mouseleave(_event, view) {
							pointer = null;
							highlight(view, null);
						},
					}),
					EditorView.updateListener.of((u) => {
						if (!u.docChanged) return;
						const text = u.state.doc.toString();
						localStorage.setItem(latest.current.storageKey, text);
						latest.current.onChange(text);
					}),
				],
			}),
		});
		view.current = v;

		// ⌘ pressed or let go while the pointer rests on the editor.
		const onKey = (event: KeyboardEvent) => {
			if (event.key === "Meta" || event.key === "Control") highlight(v, event);
		};
		window.addEventListener("keydown", onKey);
		window.addEventListener("keyup", onKey);
		return () => {
			window.removeEventListener("keydown", onKey);
			window.removeEventListener("keyup", onKey);
			v.destroy();
		};
	}, [props.storageKey, props.language, props.autocomplete]);

	useEffect(() => {
		view.current?.dom.toggleAttribute("inert", !!props.disabled);
	}, [props.disabled]);

	return <div ref={host} className={props.className} />;
}

// The span ⌘-click would open, highlighted while ⌘ is held over it.
const setGoTo = StateEffect.define<{ from: number; to: number } | null>();
const goToMark = Decoration.mark({ class: "cm-goto" });
const goToHighlight = StateField.define<DecorationSet>({
	create: () => Decoration.none,
	update(marks, tr) {
		for (const effect of tr.effects) {
			if (effect.is(setGoTo)) {
				const span = effect.value;
				return span
					? Decoration.set([goToMark.range(span.from, span.to)])
					: Decoration.none;
			}
		}
		return tr.docChanged ? Decoration.none : marks;
	},
	provide: (field) => EditorView.decorations.from(field),
});

export function clearDraft(key: string) {
	localStorage.removeItem(key);
}

/** Re-indents pasted code by its syntax, so a flat paste lands nested. */
const reindentPaste = EditorState.transactionFilter.of((tr) => {
	if (!tr.isUserEvent("input.paste")) return tr;
	let from = -1;
	let to = -1;
	tr.changes.iterChangedRanges((_fromA, _toA, fromB, toB) => {
		from = from === -1 ? fromB : Math.min(from, fromB);
		to = Math.max(to, toB);
	});
	if (from === -1) return tr;
	const changes = indentRange(tr.state, from, to);
	return changes.empty ? tr : [tr, { changes, sequential: true }];
});

function reindentAll(view: EditorView): boolean {
	const changes = indentRange(view.state, 0, view.state.doc.length);
	if (!changes.empty) view.dispatch({ changes, userEvent: "indent" });
	return true;
}

const AUTOCOMPLETE_KEY = "coding:autocomplete";

/** Whether completion suggestions are on, kept in this browser. On by default. */
export function useAutocomplete(): [boolean, (on: boolean) => void] {
	const [on, setOn] = useState(true);
	// localStorage only exists in the browser, so read it after hydration.
	useEffect(() => {
		setOn(localStorage.getItem(AUTOCOMPLETE_KEY) !== "off");
	}, []);
	return [
		on,
		(next: boolean) => {
			localStorage.setItem(AUTOCOMPLETE_KEY, next ? "on" : "off");
			setOn(next);
		},
	];
}

import { indentWithTab } from "@codemirror/commands";
import { css } from "@codemirror/lang-css";
import { javascript } from "@codemirror/lang-javascript";
import { indentRange, syntaxHighlighting } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { classHighlighter } from "@lezer/highlight";
import { basicSetup } from "codemirror";
import { useEffect, useRef } from "react";

/**
 * A TypeScript editor (or TSX or CSS, with `language`). Uncontrolled: it reports changes, and the draft is kept
 * in localStorage under `storageKey` so a reload doesn't lose your work.
 * ⌘/Ctrl+Enter calls onSubmit. Pasted code is re-indented to fit, and
 * ⌘/Ctrl+S re-indents the whole draft.
 */
export function Editor(props: {
	storageKey: string;
	onChange: (value: string) => void;
	onSubmit: () => void;
	disabled?: boolean;
	language?: "ts" | "tsx" | "css";
	className?: string;
}) {
	const host = useRef<HTMLDivElement>(null);
	const view = useRef<EditorView | null>(null);
	const latest = useRef(props);
	latest.current = props;

	useEffect(() => {
		if (!host.current) return;
		const initial = localStorage.getItem(props.storageKey) ?? "";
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
					]),
					basicSetup,
					props.language === "css"
						? css()
						: javascript({ typescript: true, jsx: props.language === "tsx" }),
					// The same tok-* classes as code in the Markdown, so they share colors.
					// basicSetup's own style is only a fallback, so this replaces it.
					syntaxHighlighting(classHighlighter),
					reindentPaste,
					EditorState.tabSize.of(2),
					EditorView.theme({
						".cm-scroller": {
							fontFamily: "var(--font-mono)",
							lineHeight: "1.6",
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
		return () => v.destroy();
	}, [props.storageKey, props.language]);

	useEffect(() => {
		view.current?.dom.toggleAttribute("inert", !!props.disabled);
	}, [props.disabled]);

	return <div ref={host} className={props.className} />;
}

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

import { indentWithTab } from "@codemirror/commands";
import { javascript } from "@codemirror/lang-javascript";
import { EditorState } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { basicSetup } from "codemirror";
import { useEffect, useRef } from "react";

/**
 * A TypeScript editor. Uncontrolled: it reports changes, and the draft is kept
 * in localStorage under `storageKey` so a reload doesn't lose your work.
 * ⌘/Ctrl+Enter calls onSubmit.
 */
export function Editor(props: {
	storageKey: string;
	onChange: (value: string) => void;
	onSubmit: () => void;
	disabled?: boolean;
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
					]),
					basicSetup,
					javascript({ typescript: true }),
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
	}, [props.storageKey]);

	useEffect(() => {
		view.current?.dom.toggleAttribute("inert", !!props.disabled);
	}, [props.disabled]);

	return <div ref={host} />;
}

export function clearDraft(key: string) {
	localStorage.removeItem(key);
}

import { javascript, tsxLanguage } from "@codemirror/lang-javascript";
import {
	delimitedIndent,
	indentNodeProp,
	LanguageSupport,
	type TreeIndentContext,
} from "@codemirror/language";

/**
 * TSX for the editor, with a fix to how code inside a JSX `{…}` indents.
 *
 * CodeMirror indents a bracket's contents from the line the bracket opens on,
 * but first skips back over lines whose start is covered by a sibling node.
 * In JSX, the text between tags starts at the end of the line before, so
 * `{items.map((i) => (` counts as covered, and its contents indent from some
 * line above instead: a level or more too shallow. Inside `{…}`, this indents
 * `( … )` and `{ … }` from the line they open on. Elsewhere, the stock rules
 * apply, so `if (a &&` still aligns its condition.
 */
export function tsx(): LanguageSupport {
	return new LanguageSupport(
		language,
		javascript({ typescript: true, jsx: true }).support,
	);
}

type Rule = (cx: TreeIndentContext) => number | null;

function fromOpeningLine(closing: string, stock: Rule): Rule {
	return (cx) => {
		if (!inJsxEscape(cx.node)) return stock(cx);
		const closed = cx.textAfter.trimStart().startsWith(closing);
		return cx.lineIndent(cx.node.from) + (closed ? 0 : cx.unit);
	};
}

function inJsxEscape(node: TreeIndentContext["node"]): boolean {
	for (let n = node.parent; n; n = n.parent) {
		if (n.name === "JSXEscape") return true;
	}
	return false;
}

const language = tsxLanguage.configure({
	props: [
		indentNodeProp.add({
			Block: fromOpeningLine("}", delimitedIndent({ closing: "}" })),
			ParenthesizedExpression: fromOpeningLine(
				")",
				delimitedIndent({ closing: ")" }),
			),
		}),
	],
});

import { indentRange, indentUnit } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { tsx } from "./tsx";

// What ⌘S does in the editor: re-indent the whole draft.
function reindent(doc: string): string {
	const state = EditorState.create({
		doc,
		extensions: [tsx(), indentUnit.of("  ")],
	});
	return state
		.update({ changes: indentRange(state, 0, doc.length) })
		.state.doc.toString();
}

describe("re-indenting TSX", () => {
	it("leaves code inside JSX {…} where it is", () => {
		const doc = `export function SettingsPage() {
  return (
    <main className="page">
      <h1 className="title">Settings</h1>
      {SECTIONS.map((section) => (
        <section key={section.id}>
          <h2>{section.label}</h2>
          {section.content}
        </section>
      ))}
      {items.map((i) => {
        const n = i * 2;
        return <li key={i}>{n}</li>;
      })}
      {open && (
        <p>hi</p>
      )}
    </main>
  );
}`;
		expect(reindent(doc)).toBe(doc);
	});

	it("still indents flat code, and aligns conditions outside JSX", () => {
		const flat = `function f() {
if (a &&
b) {
return (
<ul>
{xs.map((x) => (
<li>{x}</li>
))}
</ul>
);
}
}`;
		expect(reindent(flat)).toBe(`function f() {
  if (a &&
      b) {
    return (
      <ul>
        {xs.map((x) => (
          <li>{x}</li>
        ))}
      </ul>
    );
  }
}`);
	});
});

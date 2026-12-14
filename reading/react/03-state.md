# State
**Skills:** react-state
**In short:** State is what a component remembers between renders. Keep as little as you can, put it in the lowest component that needs it, and work everything else out while rendering.

Props come from outside. State is a component's own memory: what's typed in a box, whether a menu is open, which tab is picked. When state changes, React renders the component again with the new value.

## useState

```tsx
function Counter() {
  const [count, setCount] = useState(0);
  return (
    <button onClick={() => setCount(count + 1)}>
      Clicked {count} times
    </button>
  );
}
```

`setCount` doesn't change `count` straight away. It asks React to render again, and on that render `count` has the new value. Inside the current handler, `count` is still the old one.

That is fine for one update per click, as above. It goes wrong when one handler updates twice:

```tsx
setCount(count + 1);
setCount(count + 1); // count is still 0, so this adds 1, not 2
```

Pass a function instead. React calls it with the latest value, including updates queued before it:

```tsx
setCount((c) => c + 1);
setCount((c) => c + 1); // adds 2
```

When the new value depends on the old one, the function form is always right. The plain form is right only when nothing else updates the same state first.

## Never change state in place

React notices changes by checking whether you gave it a new value. Changing an array or object in place keeps the same reference, so React may not re-render.

```tsx
// Wrong: same array
items.push(newItem);
setItems(items);

// Right: new array
setItems([...items, newItem]);
setItems(items.filter((i) => i.id !== id));
setUser({ ...user, name: "Ada" });
```

This is the copying from the Objects and Arrays pieces, put to work.

## Keep less state

Before adding state, ask: can I work this out from props or other state? If so, compute it while rendering:

```tsx
const [todos, setTodos] = useState<Todo[]>([]);
const remaining = todos.filter((t) => !t.done).length; // not state
```

Two pieces of state that must agree will, sooner or later, disagree. One source of truth avoids that.

## Lifting state up

When two siblings need the same state, move it to their closest common parent and pass it down:

```tsx
function Filters() {
  const [query, setQuery] = useState("");
  return (
    <>
      <SearchBox value={query} onChange={setQuery} />
      <Results query={query} />
    </>
  );
}
```

`SearchBox` is now **controlled**: its value comes from props, and it reports changes with a callback. The parent owns the truth.

The opposite matters too: keep state as low as possible. State at the top of the app re-renders everything below it on each change.

## Resetting state with key

A component keeps its state as long as it stays in the same place in the tree. To start fresh, give it a different `key`. React treats it as a new component.

This app does this on the question page (`src/routes/q.$id.tsx`):

```tsx
<Workspace runId={q.run.id} level={l} q={q} key={`${q.run.id}-${l.n}`} />
```

When you move to the next level, the key changes, so the workspace's state (the editor text, busy flags, errors) resets without any code to clear it.

## In this app

The tutor in `src/components/learn.tsx` keeps a `pending` message in state while the request is in flight, and shows it straight away with "Thinking…" below. That's a small **optimistic update**: show the result you expect, then replace it with the real data when it arrives.

## Watch out for

- Reading state right after setting it and expecting the new value.
- Copying props into state (`useState(props.value)`). It only reads the prop once, so later changes are ignored. Use the prop directly, or reset with a `key`.
- An object in state where only one field changes often. Split it into separate `useState` calls.

## Try it

A list of tags has an input and an "Add" button. Write the component: adding a tag that's already there (ignoring case) should do nothing, and an empty input shouldn't add anything.

<details>
<summary>One way to do it</summary>

```tsx
function Tags() {
  const [tags, setTags] = useState<string[]>([]);
  const [draft, setDraft] = useState("");

  function add() {
    const tag = draft.trim();
    if (!tag) return;
    if (tags.some((t) => t.toLowerCase() === tag.toLowerCase())) return;
    setTags([...tags, tag]);
    setDraft("");
  }

  return (
    <div>
      <input value={draft} onChange={(e) => setDraft(e.target.value)} />
      <button type="button" onClick={add}>Add</button>
      <ul>{tags.map((t) => <li key={t}>{t}</li>)}</ul>
    </div>
  );
}
```

Two pieces of state: the list and the draft. Whether the button is useful (`draft.trim() !== ""`) could be worked out while rendering, so it isn't stored.

</details>

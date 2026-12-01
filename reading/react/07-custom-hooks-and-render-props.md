# Custom hooks and render props
**In short:** Two ways to share behavior between components. Custom hooks share logic and leave the UI to the caller; render props let a component hand data to UI the caller supplies.

Composition with `children` shares *structure*. Sometimes you want to share *behavior* instead: "track whether this is hovered", "load this and keep the loading state", "count down from 10". That's what these two patterns are for.

## Custom hooks

A custom hook is a function whose name starts with `use`, which calls other hooks. It lets you pull stateful logic out of a component and use it again:

```tsx
function useToggle(initial = false) {
  const [on, setOn] = useState(initial);
  const toggle = useCallback(() => setOn((v) => !v), []);
  return [on, toggle] as const;
}

function Spoiler({ children }: { children: React.ReactNode }) {
  const [shown, toggle] = useToggle();
  return (
    <div>
      <button type="button" onClick={toggle}>{shown ? "Hide" : "Show"}</button>
      {shown && children}
    </div>
  );
}
```

Each component that calls `useToggle` gets its own state. Hooks share logic, not state. To share state, lift it up or use context.

The `as const` makes the return type a fixed pair `[boolean, () => void]`, rather than an array of either.

## A pattern from this app

`LearnPanel` in `src/components/learn.tsx` has an `act` helper that sets a busy label, clears the error, runs an async call, refreshes the router, and records any error. The `Workspace` on the question page has its own `act` with the same shape. If a third copy turned up, that would be the time to pull it into a hook:

```tsx
function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(label: string, fn: () => Promise<unknown>) {
    setBusy(label);
    setError(null);
    try {
      await fn();
      await router.invalidate();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  return { busy, error, run };
}
```

Two copies are fine. Wait until the shape is clear before you abstract it.

## The rules of hooks

- Call hooks at the top level of a component or another hook. Not inside `if`, loops or callbacks. React matches hooks up by the order they're called in, so the order must be the same every render.
- Only call them from components and other hooks.

(`use` is the exception: it can go inside an `if`.)

## Render props

A render prop is a prop that's a function returning JSX. The component calls it with some data, and the caller decides what to draw:

```tsx
function Countdown({ from, children }: {
  from: number;
  children: (secondsLeft: number) => React.ReactNode;
}) {
  const [left, setLeft] = useState(from);
  useEffect(() => {
    if (left === 0) return;
    const id = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);
  return <>{children(left)}</>;
}

<Countdown from={10}>
  {(s) => (s > 0 ? <p>Starting in {s}…</p> : <p>Go!</p>)}
</Countdown>
```

## Which one?

Prefer a custom hook. It's simpler, has no extra nesting, and works with any UI. Render props are still handy when:

- The behavior needs to render something itself, around the caller's part (a virtualized list rendering only visible rows, and calling your function for each one).
- You want to pass a renderer into a component that's shared (`renderItem` on a list, `renderOption` on a select).

## Watch out for

- A custom hook that returns a new object or function every render can cause effects downstream to rerun. Wrap functions in `useCallback` if callers put them in dependency lists.
- Starting a hook's name with `use` isn't decoration: it's how the linter knows to check the rules of hooks.

## Try it

Write `usePrevious<T>(value: T): T | undefined`, which returns the value it had before it last changed (or `undefined` if it never has).

<details>
<summary>One way to do it</summary>

```tsx
function usePrevious<T>(value: T): T | undefined {
  const [current, setCurrent] = useState(value);
  const [previous, setPrevious] = useState<T | undefined>(undefined);
  if (value !== current) {
    setPrevious(current);
    setCurrent(value);
  }
  return previous;
}
```

Setting state during render, guarded by a check, is the pattern React recommends for "adjust state when a prop changes". React re-renders straight away with the new values, before anything is drawn. A version that writes to a ref in an effect is also common, but reading a ref during render is discouraged.

</details>

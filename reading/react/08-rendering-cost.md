# Rendering cost
**In short:** A re-render is React calling your component again. Usually it's cheap. When it isn't, move state down, keep values stable, and memoize the slow part.

React performance has a reputation for being complicated. Most of it comes down to one question: when this state changes, how much of the tree runs again, and is any of that slow?

## What causes a re-render

A component renders again when:

1. Its own state changes.
2. Its parent renders again (whether or not its props changed).
3. A context it reads changes.

The second one surprises people. By default, when a parent renders, every child renders too. That's usually fine, because rendering is just calling functions. React then compares the result with what's on screen, and only touches the DOM where something actually differs.

So a re-render isn't a problem in itself. A *slow* re-render, or one that happens on every keystroke over a big tree, is.

## Measure first

Open the React DevTools Profiler, record the slow interaction, and look at what rendered and how long it took. Guessing usually optimizes the wrong thing.

## Fix 1: move state down

If typing in a search box re-renders a whole page, the search state is probably too high. Move it into the component that uses it:

```tsx
// Before: every keystroke re-renders <BigChart />
function Page() {
  const [query, setQuery] = useState("");
  return (
    <>
      <input value={query} onChange={(e) => setQuery(e.target.value)} />
      <BigChart />
    </>
  );
}

// After: only <Search /> re-renders
function Page() {
  return (
    <>
      <Search />
      <BigChart />
    </>
  );
}
```

This is free, and it's the first thing to try.

## Fix 2: pass children

A component that owns state and takes `children` doesn't re-render those children when its state changes, because they were created by *its* parent:

```tsx
function Hoverable({ children }: { children: React.ReactNode }) {
  const [hover, setHover] = useState(false);
  return (
    <div onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      {children /* doesn't re-render on hover */}
    </div>
  );
}
```

## Fix 3: memoize

When a child is slow and its props rarely change, wrap it in `memo`. It skips rendering if every prop is the same (`===`) as last time:

```tsx
const BigChart = memo(function BigChart({ data }: { data: Point[] }) { /* ... */ });
```

`memo` only helps if the props really are the same. A new array, object or function each render defeats it:

```tsx
<BigChart data={points.filter((p) => p.visible)} />        // new array every time
const visible = useMemo(() => points.filter((p) => p.visible), [points]);
<BigChart data={visible} />                                // same array until points changes
```

- `useMemo(fn, deps)` keeps a computed value until its dependencies change. Use it for slow calculations, and for values passed to memoized children.
- `useCallback(fn, deps)` does the same for a function.

The React Compiler can add this memoization automatically. This project doesn't use it (check `vite.config.ts`), so here it's done by hand where it matters.

## Lists and keys

Stable keys let React move existing items instead of rebuilding them. For very long lists (thousands of rows), render only what's visible, called virtualization.

## Watch out for

- Wrapping everything in `memo` and `useMemo`. It adds work and noise, and does nothing if props change anyway.
- Creating components inside components. It forces a full remount every render, which is far worse than a re-render.
- Slow work in render that doesn't need to be there, like sorting a big list on every keystroke. Memoize it or move it.

## Try it

A `<ProductList>` re-renders slowly every time a timer in the same parent ticks, once a second. Name two ways to stop that, without changing `ProductList` itself.

<details>
<summary>Answer</summary>

1. **Move the timer state down** into its own small `<Clock>` component, so ticking only re-renders the clock.
2. **Memoize it from the parent:** `const StableProductList = memo(ProductList)`, outside the parent component. Then make sure its props are stable (wrap any arrays or callbacks passed to it in `useMemo` and `useCallback`), so the parent's ticks skip it.

The first is better: it removes the cause instead of guarding against it.

</details>

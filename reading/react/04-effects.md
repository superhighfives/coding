# Effects, and when you don't need one
**Skills:** react-effects
**In short:** `useEffect` is for keeping a component in step with something outside React. For most other things, you don't need it.

Effects are the most overused part of React. The rule of thumb: an effect is for **synchronizing with an external system**, like a non-React widget, a subscription, a timer or the browser. If there's no external system, there's probably a simpler way.

## The shape

```tsx
useEffect(() => {
  // set up: runs after React has updated the screen
  const id = setInterval(tick, 1000);
  return () => clearInterval(id); // clean up: runs before the next run, and on unmount
}, [tick]); // dependencies: run again when these change
```

- **No dependency array:** runs after every render.
- **`[]`:** runs once after the first render (twice in development with Strict Mode, to help you find missing cleanups).
- **`[a, b]`:** runs again whenever `a` or `b` changes.

The dependency list isn't a choice. It must include every value from the component that the effect uses. If that causes too many runs, change the code, not the list.

## A good effect, from this app

`src/components/editor.tsx` wraps CodeMirror, which is not a React component. An effect creates the editor in a `<div>`, and the cleanup destroys it:

```tsx
useEffect(() => {
  if (!host.current) return;
  const v = new EditorView({ parent: host.current, /* ... */ });
  view.current = v;
  return () => v.destroy();
}, [props.storageKey]);
```

That's exactly what effects are for: React owns the `<div>`, CodeMirror owns what's inside it, and the effect keeps them in step. When `storageKey` changes, the old editor is destroyed and a new one is made.

The same file keeps the latest props in a ref (`latest.current = props`), so CodeMirror's callbacks always call the current `onChange` without recreating the editor every render.

## When you don't need one

**Working out a value from props or state.** Compute it while rendering:

```tsx
// Not this
const [fullName, setFullName] = useState("");
useEffect(() => setFullName(`${first} ${last}`), [first, last]);

// This
const fullName = `${first} ${last}`;
```

The effect version renders twice and is briefly wrong in between. If the calculation is slow, wrap it in `useMemo`.

**Responding to a user action.** Put the code in the event handler:

```tsx
// Not this: an effect that watches `submitted` and then posts
// This:
async function handleSubmit() {
  await save(form);
  showToast("Saved");
}
```

You know exactly what happened in the handler. In an effect you're guessing from state.

**Resetting state when a prop changes.** Use a `key` (see the State piece).

**Fetching data for a page.** Use the router's loader, or a data library. Effects that fetch run only after the first render, so the page shows empty first, and child components that also fetch in effects wait for their parents: a waterfall. This app loads each page's data in a route `loader` (for example `src/routes/index.tsx`), so it's ready before the page renders.

## Watch out for

- Missing cleanup: listeners, intervals and subscriptions that pile up.
- Setting state in an effect that depends on that same state: an infinite loop.
- Objects or functions in the dependency list that are new every render, so the effect runs every time. Move them inside the effect, or out of the component.

## Try it

Write `useWindowWidth()`, a hook that returns the window's current width and updates when it resizes.

<details>
<summary>One way to do it</summary>

```tsx
function useWindowWidth(): number {
  const [width, setWidth] = useState(() => window.innerWidth);
  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return width;
}
```

The window is an external system, so an effect is right. The cleanup removes the same function it added. (With server rendering, `window` doesn't exist on the server; React's `useSyncExternalStore` is built for exactly this kind of subscription and handles that case.)

</details>

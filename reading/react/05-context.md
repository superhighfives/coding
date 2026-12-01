# Context
**In short:** Context hands a value to every component below a point in the tree without passing it through each layer. Use it for things many components need, not to avoid a couple of props.

Passing a prop through three components that don't use it, only so the fourth can, is called prop drilling. Context is React's answer: put the value at the top, and read it anywhere below.

## The three parts

```tsx
// 1. Create it, with a default for when there's no provider above.
const ThemeContext = createContext<"light" | "dark">("light");

// 2. Provide a value for everything inside.
function App() {
  const [theme, setTheme] = useState<"light" | "dark">("dark");
  return (
    <ThemeContext value={theme}>
      <Page />
    </ThemeContext>
  );
}

// 3. Read it, anywhere below.
function Button() {
  const theme = use(ThemeContext); // or useContext(ThemeContext)
  return <button className={theme === "dark" ? "bg-zinc-900" : "bg-white"}>OK</button>;
}
```

In React 19 you render the context itself as the provider (`<ThemeContext value={...}>`). Older code writes `<ThemeContext.Provider value={...}>`, which still works. `use(Context)` and `useContext(Context)` read the nearest value above. Unlike other hooks, `use` can be called inside an `if`.

## A custom hook makes it nicer

Wrap the reading in a hook, and fail clearly if someone forgets the provider:

```tsx
const CartContext = createContext<Cart | null>(null);

export function useCart(): Cart {
  const cart = use(CartContext);
  if (!cart) throw new Error("useCart must be used inside <CartProvider>");
  return cart;
}
```

Callers write `const cart = useCart()`, and never see the context directly.

## In this app

You use context already, through the router. `useRouter()` in `src/components/learn.tsx` and `useLoaderData()` in the routes both read values the router provides near the top of the tree. Neither component receives the router as a prop.

## Good uses

- The current theme, locale or signed-in user.
- A router, a data client, a toast manager.
- Shared state inside a group of components that work together (see the compound components piece).

## When not to use it

- To avoid passing a prop through one or two layers. Plain props are easier to follow.
- When `children` would do. Often, moving JSX up (composition) removes the drilling entirely.
- For state that changes very often, like the mouse position or every keystroke of a big form.

## How it re-renders

When a provider's value changes, every component reading that context re-renders. Two consequences:

- Don't create a new object on every render unless something changed: `value={{ user, setUser }}` is a new object each time. Wrap it in `useMemo`, or split into two contexts (one for the value, one for the setter, which never changes).
- Split unrelated values into separate contexts, so changing one doesn't re-render readers of the other.

## Watch out for

- Forgetting the provider. You silently get the default value. The custom hook with a `null` default and a thrown error catches this.
- Putting everything in one giant "app context". It turns every change into a re-render of the whole app.

## Try it

Make a `Units` context for `"metric" | "imperial"`, and a `Distance` component that shows a number of kilometers in the right unit.

<details>
<summary>One way to do it</summary>

```tsx
type Units = "metric" | "imperial";
const UnitsContext = createContext<Units>("metric");

function Distance({ km }: { km: number }) {
  const units = use(UnitsContext);
  return units === "metric" ? <>{km.toFixed(1)} km</> : <>{(km * 0.621371).toFixed(1)} mi</>;
}

<UnitsContext value="imperial">
  <Distance km={5} /> {/* 3.1 mi */}
</UnitsContext>
```

`Distance` might be deep in a list inside a card inside a page, and none of those need to know about units. A default of `"metric"` is a fine fallback here, so we don't need the `null` check.

</details>

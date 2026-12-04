# Components and props
**Skills:** react-components
**In short:** A component is a function from props to UI. Keep components small, keep props few and clear, and let the parent decide.

React has very few ideas, and this is the first one. A component is a plain function. It takes one object, its props, and returns what should be on screen. React calls it whenever it needs to know what the screen should look like.

## A component

```tsx
function Badge({ label, tone = "neutral" }: { label: string; tone?: "neutral" | "warn" }) {
  return <span className={tone === "warn" ? "text-amber-600" : "text-zinc-500"}>{label}</span>;
}

const draft = <Badge label="Draft" />;
const overdue = <Badge label="Overdue" tone="warn" />;
```

The rules:

- **Names start with a capital letter.** `<badge>` would be treated as an HTML tag.
- **Props flow down.** A parent passes props to a child. The child never changes them.
- **Same props, same output.** A component should render the same thing for the same props and state. Side effects (fetching, timers, logging) don't belong in the body; they go in event handlers or effects.

## Typing props

Write the props as a type. For a few props, inline is fine. For more, name it:

```tsx
interface CardProps {
  title: string;
  subtitle?: string;
  onOpen: () => void;
}

function Card({ title, subtitle, onOpen }: CardProps) { /* ... */ }
```

Callbacks are props too. A parent passes `onOpen`, and the child calls it when something happens. That's how children talk back up.

## Passing through native props

A component that wraps an HTML element should usually accept everything that element accepts. This app's `Button` (in `src/components/ui.tsx`) does exactly that:

```tsx
export function Button(
  props: React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: "primary" | "ghost";
  },
) {
  const { variant = "ghost", className = "", ...rest } = props;
  // ...
  return <button type="button" {...rest} className={`... ${styles} ${className}`} />;
}
```

It takes the one prop it cares about (`variant`), merges `className`, and spreads the rest (`onClick`, `disabled`, `aria-*`) onto the real `<button>`. Callers use it like a normal button, with no list of props to keep up to date.

> [!WARNING]
> **Spread props, not data.** `{...rest}` is safe here because the keys come from code that calls `Button`, and TypeScript checks them. Don't spread an object from an API response, the URL or `localStorage` onto an element. One unexpected key, such as `dangerouslySetInnerHTML` or an unchecked `href`, is an injection point (XSS). Pick the fields you need and pass them one by one.
>
> Order matters too: a prop after the spread wins. `className` comes after `{...rest}`, so it is always merged. `type="button"` comes before, so a caller can still choose `type="submit"`.

## Keep props boring

- Prefer a few clear props over many flags. If you find yourself adding `isCompact`, `isInline`, `hideIcon`, `showBorder`, the component is trying to be several components. The composition pieces that follow show better ways.
- Pass data, not whole parent objects, when the child needs only one field.
- Name callbacks `onSomething`, and the handlers that implement them `handleSomething`.

## Rendering lists

Map over data, and give each item a stable `key`:

```tsx
<ul>
  {books.map((b) => <li key={b.id}>{b.title}</li>)}
</ul>
```

The key tells React which item is which between renders. Use an id from the data. The array index only works if the list never reorders, inserts or deletes.

## Watch out for

- Changing a prop or an object you received. Make a new one instead.
- `{count && <Badge />}` renders `0` when `count` is 0. Use `{count > 0 && ...}`.
- Defining a component inside another component. It's a new component on every render, so its state resets each time.

## Try it

Write an `Avatar` component that takes `name` and an optional `size` (`"sm"` or `"lg"`, default `"sm"`), and shows the first letter of the name in a circle.

<details>
<summary>One way to do it</summary>

```tsx
function Avatar({ name, size = "sm" }: { name: string; size?: "sm" | "lg" }) {
  const box = size === "lg" ? "size-12 text-lg" : "size-7 text-xs";
  return (
    <span
      className={`inline-grid place-items-center rounded-full bg-zinc-200 ${box}`}
      aria-label={name}
    >
      {name.trim()[0]?.toUpperCase() ?? "?"}
    </span>
  );
}
```

A literal union for `size` means a typo like `size="large"` is a type error. `?.` and `??` handle an empty name.

</details>

# Compound components
**In short:** A group of components that work together and share state through context, like `<Tabs>`, `<Tabs.List>` and `<Tabs.Panel>`. The caller arranges the parts; the parent owns the logic.

Think of HTML's `<select>` and `<option>`. Neither is much use alone, but together they make a control, and you decide what options go in and in what order. Compound components bring that shape to your own components.

## The problem they solve

A tabs component written with props gets stuck quickly:

```tsx
<Tabs
  tabs={[
    { label: "Code", content: <Editor /> },
    { label: "Notes", content: <Notes />, badge: 3, disabled: !signedIn },
  ]}
/>
```

Every new need (an icon in one label, a tab that's a link, extra content between the list and the panels) means another option in that array, and more branches inside `Tabs`.

## The compound version

```tsx
<Tabs defaultValue="code">
  <Tabs.List>
    <Tabs.Trigger value="code">Code</Tabs.Trigger>
    <Tabs.Trigger value="notes">Notes <Badge>3</Badge></Tabs.Trigger>
  </Tabs.List>
  <Tabs.Panel value="code"><Editor /></Tabs.Panel>
  <Tabs.Panel value="notes"><Notes /></Tabs.Panel>
</Tabs>
```

The caller writes normal JSX. Each part is small and does one thing. Adding a badge is just putting a badge there.

## How it works

The parent holds the state and shares it through context. The parts read it.

```tsx
const TabsContext = createContext<{
  value: string;
  setValue: (v: string) => void;
} | null>(null);

function useTabs() {
  const ctx = use(TabsContext);
  if (!ctx) throw new Error("Tabs parts must be inside <Tabs>");
  return ctx;
}

function Tabs({ defaultValue, children }: { defaultValue: string; children: React.ReactNode }) {
  const [value, setValue] = useState(defaultValue);
  return <TabsContext value={{ value, setValue }}>{children}</TabsContext>;
}

function Trigger({ value, children }: { value: string; children: React.ReactNode }) {
  const tabs = useTabs();
  return (
    <button
      type="button"
      role="tab"
      aria-selected={tabs.value === value}
      onClick={() => tabs.setValue(value)}
    >
      {children}
    </button>
  );
}

function Panel({ value, children }: { value: string; children: React.ReactNode }) {
  const tabs = useTabs();
  return tabs.value === value ? <div role="tabpanel">{children}</div> : null;
}

function List({ children }: { children: React.ReactNode }) {
  return <div role="tablist">{children}</div>;
}

Tabs.List = List;
Tabs.Trigger = Trigger;
Tabs.Panel = Panel;
```

`Tabs.Trigger = Trigger` attaches the parts to the parent, so one import gives you all of them. Exporting them separately (`TabsTrigger`) works just as well.

## Controlled or not

Let callers control it when they need to, by accepting `value` and `onValueChange` as an option to `defaultValue`. Then a parent can switch tabs from outside, for example from the URL.

## Where this shows up

Most headless UI libraries (Radix, React Aria, Base UI) are built this way: dialogs, menus, accordions, selects. Once you've written one, their APIs become easy to read.

In this app, the training-wheels panel in `src/components/learn.tsx` is a single component with sections inside it, which is fine at its size. If it grew more variations (a version with no tutor, a different order on mobile), splitting it into compound parts would be the natural next step.

## Watch out for

- Don't rely on reading or cloning `children` to wire parts together. Context works however the caller nests things.
- Accessibility: tabs, menus and dialogs have keyboard rules (arrow keys, focus, `aria-*`). For production, a headless library has already done that work.
- One context value object that's new each render re-renders every part. With a handful of parts that's fine. With hundreds, memoize it.

## Try it

Sketch an `Accordion` with `Accordion.Item`, where only one item is open at a time. What does the context hold, and what does each item need?

<details>
<summary>One way to design it</summary>

- `Accordion` holds `openId: string | null` and `setOpenId` in state, and provides both through context.
- `Accordion.Item` takes an `id`, a `title` and `children`. It reads the context: it's open if `openId === id`. Clicking the title calls `setOpenId(open ? null : id)`, so clicking an open item closes it.

To allow several open at once, change the state to a `Set<string>`, and items toggle their own id in and out of it. The items don't change at all, which is the point.

</details>

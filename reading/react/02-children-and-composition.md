# Children and composition
**Skills:** react-components
**In short:** Instead of configuring a component with more and more props, let callers pass the content in. `children` is the simplest and most useful way.

When a component needs to show something different in different places, the first instinct is a new prop: `title`, then `icon`, then `showFooter`, then `footerText`. Composition flips it around: the component provides the frame, and the caller fills it.

## children

Whatever you put between a component's tags arrives as `props.children`:

```tsx
function Panel({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border p-4">{children}</div>;
}

<Panel>
  <h2>Settings</h2>
  <p>Anything at all can go here.</p>
</Panel>
```

`Panel` doesn't know or care what's inside. It's a frame.

## In this app

`src/components/learn.tsx` has a small `Section` component:

```tsx
function Section(props: { title: string; open: boolean; children: React.ReactNode }) {
  return (
    <details open={props.open} className="...">
      <summary className="...">{props.title}</summary>
      <div className="mt-3">{props.children}</div>
    </details>
  );
}
```

The training-wheels panel uses it for the primer, the starter code, the walkthrough and the tutor. Each one passes totally different content: Markdown, a code block with a button, a numbered list, a chat. `Section` only owns the part they share: a collapsible heading. Without `children`, it would need a prop for each kind of content.

`Label` and `Pill` in `src/components/ui.tsx` are the same idea at a smaller size.

## Slots: more than one hole

When a frame has several places to fill, pass elements as named props:

```tsx
function Layout({ sidebar, children }: { sidebar: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[200px_1fr]">
      <aside>{sidebar}</aside>
      <main>{children}</main>
    </div>
  );
}

<Layout sidebar={<Nav />}>
  <Article />
</Layout>
```

Any prop can hold JSX. `children` is just the one with special syntax.

## Why it's better than flags

Compare:

```tsx
// Configuration: every new need is a new prop
<Card title="Plan" icon="star" showFooter footerText="Upgrade" footerAction={upgrade} />

// Composition: the caller says what they want
<Card>
  <CardTitle icon={<Star />}>Plan</CardTitle>
  <CardFooter><Button onClick={upgrade}>Upgrade</Button></CardFooter>
</Card>
```

The second version never needs a new prop when someone wants two buttons, or a link instead of a button. The caller has full control, and the component stays small.

## It helps state, too

Composition can fix "prop drilling" (passing a prop through layers that don't use it). If a page has `user` and a deep child needs it, the middle layers can take `children` instead of `user`:

```tsx
<Page>
  <Header>
    <UserMenu user={user} />
  </Header>
</Page>
```

`Page` and `Header` never touch `user`. Try this before reaching for context.

## Watch out for

- Don't inspect or rearrange `children` (with `React.Children` or `cloneElement`). It's fragile. If a component needs to know about its parts, use the compound-component pattern instead.
- Type `children` as `React.ReactNode`, which accepts text, elements, arrays, `null` and more.

## Try it

Write a `Callout` component with a `tone` (`"info"` or `"warn"`), an optional `title`, and `children` for the body.

<details>
<summary>One way to do it</summary>

```tsx
function Callout(props: {
  tone: "info" | "warn";
  title?: string;
  children: React.ReactNode;
}) {
  const border = props.tone === "warn" ? "border-amber-400" : "border-sky-400";
  return (
    <aside className={`border-l-4 ${border} pl-4`}>
      {props.title && <p className="font-medium">{props.title}</p>}
      <div>{props.children}</div>
    </aside>
  );
}
```

`Callout` owns the look. The caller owns the words, and can put links, code or lists in the body without `Callout` changing.

</details>

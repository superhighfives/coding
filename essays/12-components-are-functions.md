# Components are functions of props

**In short:** A component is a function from props to UI, so design it like a function: few inputs, one job, and no state it doesn't own. When a component grows a pile of boolean props, let the caller pass the content in.
**Minutes:** 10
**Reading:** components-and-props, children-and-composition, compound-components
**Practice:** TAB, FAQ, GAL, THR
**Kind:** UI

## The short version

This essay is about designing React components like functions: few inputs, one job, and no state they don't own. What you need to know:

- Data goes down as props. News goes up as callbacks. The parent owns the state and decides what a click does.
- Each boolean prop doubles the cases a component must handle. Four flags give 16 cases, and most are never tested.
- Prefer **composition**: the component gives a frame, and the caller fills it with `children` or with slot props, which are props that take JSX.
- **Compound components** are parts that share state through context, such as a menu, its trigger and its items.
- A **controlled** component shows the value the parent passes. An **uncontrolled** one keeps its own. Pick one mode for its whole life.

```tsx
// Configuration: the Button must predict every use
<Button label="Save" icon="save" showIcon iconRight isLoading isCompact />;

// Composition: the caller says what goes inside
<Button variant="primary" disabled={saving} onClick={save}>
  {saving ? <Spinner /> : <SaveIcon />}
  Save
</Button>;
```

---

You rarely build a screen from an empty file. You get a small codebase with a `Button`, a `Card` and some styles, and a mockup of the screen to build. Half the work is the new screen. The other half is how you use what is already there.

The worst move is to open the shared `Button` and add a prop for each thing the mockup needs. It works for ten minutes. Then the component has six flags, and nobody can say what it renders. This essay is about the habits that prevent that.

## A component is a function

A component takes one object, its props, and returns what should be on screen. React calls it whenever it needs to know what the screen looks like. So the rules for a good function apply:

- **Same inputs, same output.** For the same props and state, it renders the same thing. Side effects go in event handlers or effects, never in the body.
- **Few, clear inputs.** Each prop is a question the caller must answer. Fewer questions, fewer mistakes.
- **One job.** If you can't name the component in two or three words, it does too much.

Data goes down as props. News goes up as callbacks:

```tsx
function PlanCard({
  plan,
  onChoose,
}: {
  plan: Plan;
  onChoose: (id: string) => void;
}) {
  return (
    <div className="card">
      <h3>{plan.name}</h3>
      <p>${plan.price} a month</p>
      <Button onClick={() => onChoose(plan.id)}>Choose</Button>
    </div>
  );
}
```

`PlanCard` doesn't know what "choose" does. It might go to checkout or open a dialog. The parent decides, because the parent owns that state. A child that reaches out to change things it doesn't own is the component version of a function with a hidden global. [The essay on where state lives](/essays/where-state-lives) is about the other half of this: which component should own each piece of state.

## The Button that grew

Here is how a shared component goes wrong. It starts as a button with a label. Then one screen needs an icon, another needs it on the right, a third needs a spinner, and a fourth needs a smaller size:

```tsx
<Button label="Save" icon="save" showIcon iconRight isLoading isCompact />;
```

Each flag looked small when it was added. Together they are a problem. Count the cases the component must handle:

| Boolean flags | Combinations | Example question nobody answered      |
| ------------- | ------------ | ------------------------------------- |
| 1             | 2            | (none yet)                            |
| 2             | 4            | `iconRight` without `showIcon`?       |
| 3             | 8            | `isLoading` and an icon: which shows? |
| 4             | 16           | A compact button with a spinner?      |

Each new flag doubles the cases. Most of the cases were never tested, and some make no sense. The component is now several components that share one name.

The fix is to stop asking the `Button` to know about its contents. Let it own the look of a button, and let the caller pass whatever goes inside:

```tsx
function Button({
  variant = "ghost",
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost";
}) {
  return (
    <button
      type="button"
      {...rest}
      className={`button ${variant} ${className}`}
    />
  );
}
```

`children` is part of the native button props, so it arrives through `...rest`. Now the caller says what it wants:

```tsx
<Button variant="primary" disabled={saving} onClick={save}>
  {saving ? <Spinner /> : <SaveIcon />}
  Save
</Button>;
```

An icon on the right is the icon after the text. Loading is the caller's decision, because the caller knows when it is saving. A smaller button is a `className`. The `Button` has one real choice, `variant`, and it is a union of two names, not two booleans that can disagree.

This is **composition over configuration**. Configuration means the component must predict every use. Composition means the component gives a frame, and the caller fills it.

## children is a slot

`children` is whatever you put between a component's tags. Think of it as a slot: a hole in the frame that the caller fills.

When a frame has more than one hole, use named props that take JSX. These are often called **slot props**:

```tsx
function Card({
  header,
  footer,
  children,
}: {
  header: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="card">
      <header className="card-header">{header}</header>
      <div className="card-body">{children}</div>
      {footer !== undefined && (
        <footer className="card-footer">{footer}</footer>
      )}
    </section>
  );
}
```

```tsx
<Card
  header={<h2>Team plan</h2>}
  footer={
    <Button variant="primary" onClick={() => onChoose("team")}>
      Upgrade
    </Button>
  }
>
  <p>Up to 20 seats, with shared billing.</p>
</Card>;
```

The `Card` owns the border, the padding and the order of the three parts. It doesn't own the words or the buttons. When design wants two buttons in the footer, or a link, the `Card` does not change. Compare that with `footerText`, `footerAction` and `showFooter`, which need a change for each new request.

Slots also help with prop drilling. If a page has the current user and a deep child needs it, the layers between can take `children` instead of `user`. Try that before you reach for context.

## Parts that share state: compound components

Some components are a group of parts that work together, like `<select>` and `<option>`. A menu is one: a trigger, a list, and the items in it. With props only, you'd pass an array of items, and then add options for icons, dividers and disabled items.

The compound version lets the caller write the parts as JSX. The parent holds the state and shares it through context:

```tsx
const MenuContext = createContext<{
  open: boolean;
  setOpen: (open: boolean) => void;
} | null>(null);

function useMenu() {
  const menu = use(MenuContext);
  if (!menu) throw new Error("Menu parts must be inside <Menu>");
  return menu;
}

function Menu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <MenuContext value={{ open, setOpen }}>
      <div className="menu">{children}</div>
    </MenuContext>
  );
}

function MenuTrigger({ children }: { children: ReactNode }) {
  const { open, setOpen } = useMenu();
  return (
    <Button aria-expanded={open} onClick={() => setOpen(!open)}>
      {children}
    </Button>
  );
}

function MenuItems({ children }: { children: ReactNode }) {
  const { open } = useMenu();
  return open ? <div role="menu">{children}</div> : null;
}

function MenuItem({
  onSelect,
  children,
}: {
  onSelect: () => void;
  children: ReactNode;
}) {
  const { setOpen } = useMenu();
  function handleClick() {
    onSelect();
    setOpen(false);
  }
  return (
    <button type="button" role="menuitem" onClick={handleClick}>
      {children}
    </button>
  );
}
```

The caller arranges the parts:

```tsx
<Menu>
  <MenuTrigger>Actions</MenuTrigger>
  <MenuItems>
    <MenuItem onSelect={rename}>Rename</MenuItem>
    <hr />
    <MenuItem onSelect={archive}>Archive</MenuItem>
  </MenuItems>
</Menu>;
```

The divider needed no prop. Neither would an icon in one item. Each part is small and does one job, and context connects them however the caller nests them. A real menu also needs keyboard rules and focus handling. In production, a headless library such as Radix or React Aria has done that work, and it is built the same way.

## Controlled or uncontrolled

The `Menu` above keeps its own `open` state. That is **uncontrolled**: the parent can't see or change it. Sometimes the parent needs control, for example to close the menu when a save finishes. Then the parent passes the value in and listens for changes. That is **controlled**.

Native inputs show both modes. `<input defaultValue="Ada">` starts with a value and then keeps its own. `<input value={name} onChange={…}>` shows exactly what the parent says, and every keystroke is only a request.

That last point is the contract, and it surprises people. Give an input a `value` and no `onChange`, and typing does nothing. The input reports the wish, and the parent must update the value for anything to change. A controlled component of your own works the same way. If a parent passes `open={false}` and never listens, a click on the trigger leaves the menu closed. That is not a bug. The parent said "closed".

So a component that offers control usually takes three props, in the same shape as React's own: the value, a default for when it is uncontrolled, and a callback that reports changes. Two cautions:

- **Pick one mode for the life of the component.** React warns when an input switches from uncontrolled to controlled, because the two sources of truth disagree. Your component has the same problem.
- **Test with `false` and `0`.** A parent that passes `false` has given a value. Code that treats a falsy value as "not given" turns a controlled component back into an uncontrolled one.

## When to split, and when not to

A good test for splitting is the one for any function: does it have two reasons to change?

Take a `RecipePage` that fetches a recipe, scales the amounts when you change the servings, and lays out the ingredients and steps. That is three reasons to change: the API, the math, and the design. Move the layout into `IngredientList({ ingredients })`, which only renders what it gets. Now a design change can't break the fetch. The fetch stays in the part that talks to the outside world, as in [the essay on effects](/essays/effects-are-for-syncing). The view under it is a plain function of props.

Don't split only because a file is long. A 60-line component used once, whose parts all read the same three state values, gets worse when you split it. Each new part needs those values as props, and the reader has to jump between files to follow one click. Split when a part has its own state, its own effect, or a second place that uses it. Otherwise, a clear name for a block of JSX inside the component is often enough.

## When time is short

In a coding interview, or any time you have a short window to build this or explain it to someone:

- **Read the existing components first.** If the codebase has a `Button` that spreads native props, you already have `disabled`, `aria-*` and `children`. Use them before you add anything.
- **Don't add flags to shared components.** If the mockup needs a new look, pass `className` or children, or wrap the component in a new one for your screen.
- **Write the call site first.** Write the JSX you wish you could write, then build the components to match. A call site with six booleans is a sign to change the design now, not three features later.
- **Say the trade-offs.** "I passed the footer as a slot so the card doesn't need to know about buttons" tells the listener why the design is the shape it is.

[TAB](/q/TAB) starts from a component that takes an array, and each level asks more of its API, so notice which props you wish you had. [FAQ](/q/FAQ) is the gentlest of these: you render groups from plain data, then add behavior one level at a time. [GAL](/q/GAL) starts with a grid component that takes its data as a prop, then adds a piece that sits over the page. [THR](/q/THR) is the hardest, because the data is nested and each level asks which component owns which state.

The [Compound components](/read/compound-components) reading builds a full example from scratch. When you are not sure how to shape a component, write it as a function signature first. If the signature is hard to read, the component will be hard to use.

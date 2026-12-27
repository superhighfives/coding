# Where should this piece of state live?

**In short:** In React, you store only what you cannot work out from other data. Put it in the closest component that needs it. Use an effect only to sync with something outside React.
**Minutes:** 10
**Reading:** state, components-and-props, effects, children-and-composition, context
**Practice:** TAB, LST, SHP, CTY, KAN
**Kind:** UI

## The short version

In React, store only the facts you can't work out from other data, and keep them in the closest component that needs them. What you need to know:

- **State** is data a component remembers between renders. A **derived value** is data you calculate from state and props on each render. Don't store a derived value.
- Two pieces of state that must agree will drift apart. `useState(books)` reads the prop once, so a stored copy of the list doesn't follow later changes.
- When two sibling components need the same state, move it to their closest common parent. Pass it down as props, the data a parent gives a child. This is called lifting state up.
- Use an effect only to sync with something outside React, such as a timer, the network or the page title. Put work that a user action starts in an event handler.
- Use context for a few values that many components need, such as a theme. Plain props are easier to follow.

```tsx
const [query, setQuery] = useState("");
// Derived: worked out again on each render, never stored
const shown = books.filter((book) =>
  book.toLowerCase().includes(query.toLowerCase()),
);
```

```tsx
useEffect(() => {
  document.title = `${shown.length} books`;
}, [shown.length]); // runs again when the count changes
```

---

Say you have a list of book titles and a box that narrows the list as you type. Two things change on the screen: the text in the box and the list under it. Only one of them is new information. The text comes from the user. The list comes from the books and the text. Knowing which is which decides where the data should live.

## Store the smallest set of facts

In React, a component can remember data between renders. That data is called **state**. A **prop** is data a parent passes in. A **derived value** is data you calculate from state and props each time the component renders.

Here is the filter:

```tsx
function BookList({ books }: { books: string[] }) {
  const [query, setQuery] = useState("");
  const shown = books.filter((book) =>
    book.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <>
      <input value={query} onChange={(e) => setQuery(e.target.value)} />
      <ul>
        {shown.map((book) => (
          <li key={book}>{book}</li>
        ))}
      </ul>
    </>
  );
}
```

`query` is state, because only the user can change it. `shown` is a plain variable. It has no `useState`. React runs the function again when `query` changes, so `shown` is worked out again on each run.

The `input` is a **controlled** input. Its text comes from `query`, and each keystroke updates `query`. The state reading covers this pattern in more detail: [State](/read/state).

The rule is simple. Ask, "Can I work this out from what I already have?" If you can, do not store it. This is the same idea as a spreadsheet. A cell that holds a typed number is data. A cell with `=SUM(B2:B9)` is a formula, and it updates when the numbers change. SQL works the same way. A `SELECT` with a calculated column does not store the result, it computes it when you read.

## The bug: storing the derived list

A common first try stores the filtered list as state, too:

```tsx
function BookList({ books }: { books: string[] }) {
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(books);

  function handleChange(value: string) {
    setQuery(value);
    setShown(
      books.filter((b) => b.toLowerCase().includes(value.toLowerCase())),
    );
  }

  return (
    <>
      <input value={query} onChange={(e) => handleChange(e.target.value)} />
      <ul>
        {shown.map((book) => (
          <li key={book}>{book}</li>
        ))}
      </ul>
    </>
  );
}
```

This looks fine until the `books` prop changes. Trace it:

| Step                   | `books` prop        | `query` (state) | `shown` (state) | Screen shows |
| ---------------------- | ------------------- | --------------- | --------------- | ------------ |
| 1. First render        | Dune, Emma          | ""              | Dune, Emma      | Dune, Emma   |
| 2. User types "u"      | Dune, Emma          | "u"             | Dune            | Dune         |
| 3. Parent adds Ulysses | Dune, Emma, Ulysses | "u"             | Dune            | Dune         |

In step 3, the box says "u", so the screen should show Dune and Ulysses. It shows only Dune. `useState(books)` reads the prop once, on the first render. After that, `shown` is a copy, and the copy does not follow `books`.

This is the usual mistake: two pieces of state that must agree. Sooner or later they drift apart. The fix is to delete `shown` and go back to the computed version. Then there is one source of truth, and the list cannot go stale.

## Lift state up to the closest common parent

Now suppose the search box and the results are two separate components. Siblings cannot read each other's state. The fix is to move the query into their closest common parent. That is the lowest component that contains both. Then pass the value down as a prop. This is called **lifting state up**.

```tsx
function Library({ books }: { books: string[] }) {
  const [query, setQuery] = useState("");
  const shown = books.filter((b) =>
    b.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <>
      <SearchBox value={query} onChange={setQuery} />
      <Results items={shown} />
    </>
  );
}

function SearchBox({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return <input value={value} onChange={(e) => onChange(e.target.value)} />;
}

function Results({ items }: { items: string[] }) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}
```

`SearchBox` has no state of its own. It shows the value it gets and reports each change through `onChange`. The parent owns the truth. Keep the state no higher than needed, though. State near the top of the app makes React render more components each time it changes. For a different way to pass components down, read [Children and composition](/read/children-and-composition). The state of a tab picker, such as the one in [TAB](/q/TAB), often lives this way.

## Effects, and when you don't need one

An **effect** is a function you give to `useEffect`. React runs it after the screen updates. Use an effect to keep a component in step with something outside React. Examples are a timer, a network request, a browser subscription, or the page title.

```tsx
useEffect(() => {
  document.title = `${shown.length} books`;
}, [shown.length]);
```

The second argument is the **dependency list**. It names the values the effect reads. When one of them changes, React runs the effect again. The page title lives in the browser, outside React, so an effect is the right tool.

Effects that start something should also stop it. Return a cleanup function from the effect. React calls it before the next run and when the component leaves the screen. A timer is the classic case. The [Effects](/read/effects) reading explains this in more detail.

The URL is also outside React. Reading a value from the address bar, or writing one back, is a sync task. The router provides tools for it. The list in [LST](/q/LST) has state that a page reload can affect, so think about where it should live.

You need an effect less often than you think. The most common misuse is computing a value in an effect:

```tsx
// Avoid: an extra render, and one frame with the old list
const [shown, setShown] = useState(books);
useEffect(() => setShown(books.filter(...)), [books, query]);
```

The effect runs after the render. So the screen shows the old value first, then React renders again. Compute the value while rendering instead, as in the first example.

Use an event handler for work that a user action starts. A click is a clear event, so put the code in `onClick`. An effect that watches a state value and then acts on it makes you guess what happened. The handler already knows.

For data a page needs before it shows, a route loader or a data library is often simpler than an effect. The [Effects](/read/effects) reading covers this. The fetching in [CTY](/q/CTY) is the kind of problem where the effect rules matter most.

## Passing state down with context

Sometimes many components deep in the tree need the same value. Passing it through each layer is called **prop drilling**. The layers in between do not use the value. They only pass it on.

**Context** lets a parent provide a value that any component below it can read:

```tsx
const FilterContext = createContext("");

// In the parent, wrap the children: <FilterContext value={query}>…</FilterContext>
// In any child below it:
const query = use(FilterContext);
```

Use context for values that many components need, such as the current user or a theme. Do not use it to avoid passing one or two props. Plain props are easier to follow. Also, every reader of a context re-renders when its value changes. So context is not a store for all your state. It is a way to share a few values. The [Context](/read/context) reading has the details.

Lifting state and context solve the same problem in different ways. Lifting keeps the state in one component and passes it down by props. Context skips the middle layers. For the cart in [SHP](/q/SHP), the cart total is a derived value. It should be computed from the cart items, not stored beside them. [KAN](/q/KAN) brings these ideas together on one board, where many pieces of data must agree.

## Keep the rule

Store the smallest set of facts. Compute everything else while rendering. Lift state to the lowest component that needs it, and pass it down. Use an effect only when a component must sync with the browser, the network, or a timer. When you are not sure, ask which data is new information and which data follows from it. The new information is the state. The rest is a calculation.

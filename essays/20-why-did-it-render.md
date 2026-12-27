# Why did it render?

**In short:** A component renders for one of three reasons: its state changed, its parent rendered, or a context it reads changed. Know which one, and you know how far a change spreads and the cheapest way to stop it.
**Minutes:** 10
**Reading:** rendering-cost, context, bundle-size
**Practice:** TBL, TST, KAN
**Kind:** UI

## The short version

This essay is about why a React component runs again, and how to stop renders you don't need. What you need to know:

- A render is React calling your component function. It's usually cheap, and it changes the DOM only where the result differs.
- There are three causes: the component's own state changed, its parent rendered, or a context it reads changed.
- Try the fixes in order. Move state down to the lowest component that needs it, then pass slow parts in as `children`, then use `memo`.
- `memo` skips a render only when every prop is the same object as last time. A new array or arrow function on each render defeats it.
- Use stable ids as keys. With index keys, a row's state can move to the wrong item.

```tsx
<MessageList
  messages={messages.filter((m) => !m.hidden)}
  onReply={(m) => setReplyTo(m.id)}
/>;
// new array and new function each time, so memo does nothing
```

```tsx
const visible = useMemo(() => messages.filter((m) => !m.hidden), [messages]);
const reply = useCallback((m: Message) => setReplyTo(m.id), []);
// same objects between renders, so memo can skip the list
```

---

The screen works, and then someone asks, "What happens when I type in this box?" A good answer names which components run again and why. A weak answer reaches for `memo` and hopes.

React is not random about this. Every render has a cause, and there are only three. This essay traces them, then goes through the fixes in the order you should try them.

## Rendering is calling the function

A render is React calling your component function. The function returns JSX, React compares it with the last result, and then it changes the DOM only where the two differ. A render that returns the same JSX touches nothing on the screen.

So a render is usually cheap. It is a function call that builds some small objects. [The essay on components](/essays/components-are-functions) treats a component as a function of props and state. React calls that function often, by design.

Renders become a problem in two cases. One component does slow work in its body, or one small change runs hundreds of components on every keystroke.

## The three causes

A component renders when:

1. **Its own state changes.** You call a setter with a new value. If the new value is the same as the old one by `Object.is`, React bails out, and the children do not render. That is why you copy an object instead of changing it in place. [The essay on equality](/essays/what-equal-means) explains the comparison.
2. **Its parent renders.** By default, every child renders too, whether or not its props changed.
3. **A context it reads changes.** Every component that reads the context renders, wherever it is in the tree.

"Its props changed" is not on the list. Props change only because the parent rendered, so that is cause 2.

Here is a chat screen. The draft text lives in the room:

```tsx
function ChatRoom({ messages }: { messages: Message[] }) {
  const [draft, setDraft] = useState("");

  return (
    <>
      <RoomHeader name="general" />
      <MessageList messages={messages} />
      <input value={draft} onChange={(e) => setDraft(e.target.value)} />
    </>
  );
}

function MessageList({ messages }: { messages: Message[] }) {
  return (
    <ul>
      {messages.map((m) => (
        <MessageRow key={m.id} message={m} />
      ))}
    </ul>
  );
}
```

The room has 300 messages. The user types one letter. Trace it:

| Component         | Renders? | Cause                         |
| ----------------- | -------- | ----------------------------- |
| `ChatRoom`        | yes      | 1: `draft` changed            |
| `RoomHeader`      | yes      | 2: parent rendered            |
| `MessageList`     | yes      | 2: parent rendered            |
| `MessageRow` ×300 | yes      | 2: parent rendered            |
| The DOM           | 1 change | only the input's text differs |

That is 303 renders for one letter, and only the input changed. On a phone, typing starts to lag.

## Move state down first

The state is too high. `RoomHeader` and the list do not read `draft`, but they live under the component that owns it. So move the draft into its own component:

```tsx
function Composer({ onSend }: { onSend: (text: string) => void }) {
  const [draft, setDraft] = useState("");

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    onSend(draft);
    setDraft("");
  }

  return (
    <form onSubmit={handleSubmit}>
      <input value={draft} onChange={(e) => setDraft(e.target.value)} />
    </form>
  );
}
```

Now `ChatRoom` renders `<Composer onSend={send} />`, and typing a letter renders one component. The room learns about the text only on submit, through the callback. This is the rule from [the essay on where state lives](/essays/where-state-lives): put state in the lowest component that needs it. Lower state also means fewer renders.

## Lift content up

Sometimes the state cannot move down, because the component that owns it wraps the slow part. Take a dashboard with a clock in its frame and a heavy chart inside:

```tsx
function LiveFrame({ children }: { children: ReactNode }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <section>
      <p>Updated {now.toLocaleTimeString()}</p>
      {children}
    </section>
  );
}

function Dashboard({ sales }: { sales: Sale[] }) {
  return (
    <LiveFrame>
      <SalesChart data={sales} />
    </LiveFrame>
  );
}
```

`LiveFrame` renders every second, but `SalesChart` does not. The `<SalesChart>` element was made by `Dashboard`, which did not render. When the frame renders, `children` is the same object as last time, so React skips it.

It needs no `memo`, and it often makes the code clearer too.

The effect in `LiveFrame` does not set state itself. It starts a timer, and the timer calls `setNow` once a second. That is syncing with something outside React, which is what an effect is for. Setting state in the effect body to copy or compute a value is the mistake. [The essay on effects](/essays/effects-are-for-syncing) shows the difference.

## memo, and why it fails

`memo` wraps a component so that a parent render skips it if every prop is the same by `Object.is`. Go back to the chat. Say the list must stay in `ChatRoom`, and the room renders for other reasons, such as a "someone is typing" flag:

```tsx
const MessageList = memo(function MessageList({
  messages,
  onReply,
}: {
  messages: Message[];
  onReply: (message: Message) => void;
}) {
  // …
});
```

```tsx
<MessageList
  messages={messages.filter((m) => !m.hidden)}
  onReply={(m) => setReplyTo(m.id)}
/>;
```

This `memo` does nothing. `filter` returns a new array on each render, and the arrow function is a new function on each render. New objects are never equal by `Object.is`, so `memo` sees changed props every time.

The fix is to keep the same objects between renders:

```tsx
const visible = useMemo(() => messages.filter((m) => !m.hidden), [messages]);
const reply = useCallback((m: Message) => setReplyTo(m.id), []);

<MessageList messages={visible} onReply={reply} />;
```

`useMemo` keeps a value, and `useCallback` keeps a function, until a dependency changes. A state setter such as `setReplyTo` is already the same function on every render, so the list of dependencies is empty.

Use these three together, and only when it matters. They add code and comparisons, and help only when a child is slow, its parent renders often, and its props are mostly the same. If any of those is false, leave them out. It is better to say "I would memo this list if the profiler showed it was slow" than to wrap every component.

## Keys decide whose state is whose

A key tells React which item is which between renders. Get it wrong and the bug is not speed. The state goes to the wrong row.

Here is a list of notes, where each row keeps its own edit text:

```tsx
function NoteRow({ note }: { note: Note }) {
  const [text, setText] = useState(note.text);
  return <input value={text} onChange={(e) => setText(e.target.value)} />;
}

{
  notes.map((note, i) => <NoteRow key={i} note={note} />);
}
```

The notes are milk, eggs and bread. The user edits the first row to "oat milk", then deletes that note. With index keys:

| Key | Note after delete | Row state kept | Shows    | Should show |
| --- | ----------------- | -------------- | -------- | ----------- |
| 0   | eggs              | "oat milk"     | oat milk | eggs        |
| 1   | bread             | "eggs"         | eggs     | bread       |
| 2   | (none)            | removed        | (gone)   | (gone)      |

React matched rows by position. Key 0 still exists, so its state stayed, and the edit moved to the eggs row. The last row lost its state instead of the first. With `key={note.id}`, React removes the milk row, and the eggs and bread rows keep their own state.

You can also use this on purpose. A component with a new key is a new component, so its state starts again. If the chat has more than one room, `<Composer key={roomId} onSend={send} />` clears the draft when the user changes rooms. You do not need an effect that watches `roomId`.

## Context: same value, same object

A context reader renders when the provider's value changes, and React compares that value with `Object.is` too. `memo` does not stop it. Here is a theme toggle:

```tsx
function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("light");
  const value = {
    theme,
    toggle: () => setTheme((t) => (t === "light" ? "dark" : "light")),
  };
  return <ThemeContext value={value}>{children}</ThemeContext>;
}
```

`value` is a new object each time `ThemeProvider` renders: when the theme changes, and also whenever its own parent renders. Add the clock to this provider, and every reader of the theme renders every second. Wrap the object in `useMemo` with `[theme]`, and readers render only when the theme really changes.

The second fix is to split. A context that holds the theme and the signed-in user renders every user reader when the theme flips. Two contexts keep the two groups apart. Keep each context to values that change together.

## Measure first

Every fix above is wrong if the slow part is somewhere else. Before you optimize, open the React DevTools Profiler, record the slow action, and read the result. It shows each component that rendered and how long it took. One setting records why each component rendered, which names the cause from the list above.

Fix the slowest component first, then record again. Often one move of state removes most of the cost, and nothing else is needed.

## The compiler, and a different cost

The React Compiler is a build step that adds `memo`, `useMemo` and `useCallback` for you. In a project that uses it, most of the manual work above goes away. It does not choose your keys or move your state, and the project in front of you may not have it. Know what it does, and be ready to do the work by hand.

Bundle size is a different cost. It is the code the browser downloads and runs before the page responds, not how often components render. `memo` does not make it smaller. Splitting the code and loading heavy parts later does. The [Bundle size](/read/bundle-size) reading covers it.

## When time is short

In a coding interview, or any time you have a short window to build this or explain it to someone:

- **Say the cause.** "This renders because its parent renders" is a better first sentence than any fix.
- **Try the fixes in order.** Move state down, then lift content into `children`, then `memo` with stable props.
- **Use stable ids as keys**, and change a key when you want fresh state.
- **Do not memo by default.** With a few dozen rows, plain code is fast and easier to read.

[TBL](/q/TBL) is a good place to start, because the page grows over four levels and each level adds state. Before each level, guess what a change will render. [TST](/q/TST) has timers and, later, state that many parts of the page share, so the questions in this essay come up at almost every level. [KAN](/q/KAN) is the hardest. It puts many components on the screen at once, which makes it a good place to record a profile and count the renders.

The [Rendering cost](/read/rendering-cost) reading shows each of these fixes in code, and [Context](/read/context) shows the provider patterns in full.

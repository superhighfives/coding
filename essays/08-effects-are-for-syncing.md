# Effects are for syncing, not computing

**In short:** An effect connects a component to something outside React, such as the network, a timer, the page title or a subscription. If nothing outside is involved, the code belongs in render or in an event handler.
**Minutes:** 9
**Reading:** effects, waterfalls, custom-hooks-and-render-props
**Practice:** FAQ, CTY, GAL, TBL, TST
**Kind:** UI

## The short version

This essay is about when to use `useEffect` in React, and when to put the code somewhere else. What you need to know:

- An effect keeps a component in step with something outside React, such as a server, a timer or a browser feature.
- If you can calculate a value from props and state, calculate it in render. If a user action caused it, put it in the event handler.
- Write the **cleanup**, the function the effect returns, with the setup. In development, StrictMode runs setup, cleanup, setup to test it.
- The dependency array lists every value the effect reads. The code chooses it, not you.
- A late fetch can overwrite a newer one. A local `ignore` flag, set in the cleanup, lets only the latest run set state.

```tsx
// Avoid: an extra render with the old tip
useEffect(() => {
  setTip((bill * percent) / 100);
}, [bill, percent]);

// Better: one render, always right
const tip = (bill * percent) / 100;
```

```tsx
useEffect(() => {
  const connection = createConnection(roomId);
  connection.connect();
  return () => connection.disconnect();
}, [roomId]);
```

---

In React, `useEffect` causes the most trouble. You reach for it when something "should happen when X changes". Then the screen flickers, a request goes out twice, or a number gets stuck. Most of these bugs come from one wrong idea: that an effect runs code when a value changes.

An effect does a narrower job. It keeps a component in step with something that React does not control.

## Three places code can go

A component has three places to put code:

1. **Render.** The function body. It turns props and state into JSX. It must not change anything outside itself.
2. **Event handlers.** Functions such as `onClick`. They run because the user did something specific.
3. **Effects.** Functions given to `useEffect`. They run after React has updated the screen, to sync with an outside system.

Before you write `useEffect`, ask two questions. Can I calculate this from props and state? Then it goes in render. Did a user action cause it? Then it goes in the handler. An effect is what is left.

## Computing in render

Here is a tip line. The tip follows from the bill and the percentage. A common first try stores the tip as state and updates it in an effect:

```tsx
function Tip({ bill, percent }: { bill: number; percent: number }) {
  const [tip, setTip] = useState(0);

  useEffect(() => {
    setTip((bill * percent) / 100);
  }, [bill, percent]);

  return <p>Tip: ${tip}</p>;
}
```

The bill is 40. Trace what happens when the percentage changes from 15 to 20:

| Step                   | `percent` | `tip` (state) | Render shows |
| ---------------------- | --------- | ------------- | ------------ |
| 1. New prop: 20        | 20        | 6             | Tip: $6      |
| 2. Effect runs         | 20        | set to 8      | (no render)  |
| 3. React renders again | 20        | 8             | Tip: $8      |

The render in step 1 is wrong. It pairs the new percentage with the old tip. React then renders a second time to fix it. On the first mount it is worse: `tip` starts at 0, and the screen can show "Tip: $0" for a frame before the effect runs.

The fix is one line:

```tsx
const tip = (bill * percent) / 100;
```

Now there is one render, and it is always right. This is the main point of [the essay on where state lives](/essays/where-state-lives): store the facts, and derive the rest. An effect that sets state from other state is a sign that the state should not exist. If the calculation is slow, wrap it in `useMemo`. It still runs during render.

## Doing in the handler

Now a "Follow" button. Clicking it should tell the server. This version puts the request in an effect that watches state:

```tsx
// Avoid
useEffect(() => {
  if (following) void followUser(userId);
}, [following, userId]);
```

If the page loads with `following` already true, this sends the request again. If server data later sets `following`, it sends a request no one asked for.

The handler already knows what happened:

```tsx
function handleFollow() {
  setFollowing(true);
  void followUser(userId);
}
```

An effect sees only that a value changed, and has to guess why. A handler runs because of one action, so it does not guess.

## Setup, cleanup, and StrictMode

Here is an effect with a real job. A chat room must stay connected to a server while it is on screen. `createConnection` stands for any chat client:

```tsx
function ChatRoom({ roomId }: { roomId: string }) {
  useEffect(() => {
    const connection = createConnection(roomId);
    connection.connect();
    return () => connection.disconnect();
  }, [roomId]);

  return <h2>Welcome to {roomId}</h2>;
}
```

The function the effect returns is the **cleanup**. It undoes the setup. React calls it before it runs the effect again, and once more when the component leaves the screen. Each cleanup belongs to the run that made it, so it closes the old `connection`, not the new one.

In development, `<StrictMode>` adds an extra step. When a component mounts, React runs the setup, then the cleanup, then the setup again. This shows a missing cleanup straight away: a connection that never closes would make two.

Trace the chat room under StrictMode. The user opens "general", switches to "travel", then leaves:

| Step                 | What React calls            | Open connections |
| -------------------- | --------------------------- | ---------------- |
| 1. Mount             | setup: connect to general   | general          |
| 2. StrictMode test   | cleanup: disconnect general | none             |
| 3. StrictMode test   | setup: connect to general   | general          |
| 4. `roomId` → travel | cleanup: disconnect general | none             |
| 5. Same commit       | setup: connect to travel    | travel           |
| 6. Unmount           | cleanup: disconnect travel  | none             |

The count of open connections is never more than one. That is the test StrictMode runs: setup, cleanup, setup must leave the same result as one setup. Steps 2 and 3 do not happen in production. Note the order in steps 4 and 5. React runs the old cleanup first, with the old `roomId`, then the new setup with the new one.

If you see a request twice in development, do not try to stop the second run. Make the effect safe to run twice.

## Dependencies say what the sync reads

The dependency array is not a schedule. It lists every value from the component that the effect reads. React compares each one with its value from the last render, and runs the sync again if any of them changed.

So you do not choose the dependencies. The code chooses them. The lint rule `react-hooks/exhaustive-deps` reads the effect and tells you what is missing. If the list makes the effect run too often, change the code, not the list.

A common case is an object made during render:

```tsx
const options = { roomId, serverUrl };

useEffect(() => {
  const connection = createConnection(options);
  connection.connect();
  return () => connection.disconnect();
}, [options]);
```

`options` is a new object on every render, so this reconnects each time the component renders for any reason. Build the object inside the effect, and depend on `[roomId, serverUrl]`. Those are strings, so they compare by value. The same problem comes from functions made during render. Move them inside the effect, or out of the component.

## Stale values in timers

Leaving out a dependency makes the effect read old values. Here is a stopwatch that hides `seconds` from the list:

```tsx
const [seconds, setSeconds] = useState(0);

useEffect(() => {
  const id = setInterval(() => setSeconds(seconds + 1), 1000);
  return () => clearInterval(id);
}, []);
```

The effect runs once, after the first render, where `seconds` is 0. The interval callback closes over that render's `seconds`. Trace it:

| Tick | `seconds` the callback reads | Value set | Screen |
| ---- | ---------------------------- | --------- | ------ |
| 1    | 0                            | 1         | 1      |
| 2    | 0                            | 1         | 1      |
| 3    | 0                            | 1         | 1      |

The stopwatch is stuck at 1. Each render has its own `seconds`, and the callback kept the first one. This is [the stale value trap](/essays/what-a-closure-remembers) from the essay on closures, inside a React component.

Adding `seconds` to the list works, but it clears and starts the interval every second. The better fix asks what the sync really reads. The interval does not need `seconds`. It needs to add one to whatever the value is:

```tsx
const id = setInterval(() => setSeconds((s) => s + 1), 1000);
```

With the updater form, the effect reads nothing from render, so `[]` is now the true list.

## When a fetch comes back late

A fetch is a sync with the network, so an effect is a fair place for it. But a network answer can arrive after the component has moved on. Here is a profile that loads by id:

```tsx
function Profile({ userId }: { userId: string }) {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    let ignore = false;
    fetchUser(userId).then((result) => {
      if (!ignore) setUser(result);
    });
    return () => {
      ignore = true;
    };
  }, [userId]);

  return user ? <h2>{user.name}</h2> : <p>Loading…</p>;
}
```

`ignore` is a plain local variable, not a React feature. Each run of the effect declares a new one, and that run's cleanup and `.then` callback share it.

Suppose the user opens Ana, then Ben, and Ana's answer is slow. Assume a production build, with no StrictMode run:

| Time  | Event                      | Ana's `ignore` | Ben's `ignore` | `user` |
| ----- | -------------------------- | -------------- | -------------- | ------ |
| 0ms   | Mount, fetch Ana           | false          | (none yet)     | null   |
| 50ms  | Switch: cleanup, fetch Ben | true           | false          | null   |
| 200ms | Ben arrives                | true           | false          | Ben    |
| 600ms | Ana arrives                | true           | false          | Ben    |

Without the flag, Ana's answer would land last, and Ben's page would show Ana. The flag lets only the latest run set state. An `AbortController` in the cleanup does the same job, and also cancels the request itself.

## A custom hook is a named effect

Once an effect works, give it a name. A custom hook is a function whose name starts with `use` and that calls other hooks. Here is a subscription to the browser's network status:

```tsx
function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  return online;
}
```

The caller reads like a sentence: `const online = useOnlineStatus();`. The setup, the cleanup and the dependencies live in one place, with a name that says what is synced. Each caller gets its own state, because hooks share logic, not state. For subscriptions like this one, React also has `useSyncExternalStore`, which works with server rendering too. [Custom hooks and render props](/read/custom-hooks-and-render-props) covers the patterns.

Name a hook for what it syncs, not for when it runs. A `useOnMount` hook is fine for work that truly happens once. But if its code reads `roomId`, it does not reconnect when `roomId` changes. `useChatRoom(roomId)` takes the room as an input, so a new room syncs again.

## When time is short

In a coding interview, or any time you must build or explain this fast:

- **List what lives outside React.** A server (even a pretend one), a timer and a browser feature can each need an effect. Everything else is state, event handlers or values you calculate in render.
- **Write the cleanup at the same time as the setup.** Every timer, listener, connection and request needs a way to stop.
- **Fetch high and once.** If a parent and its children each fetch in their own effects, each one waits for the one above to render. That is a [waterfall](/read/waterfalls). Start independent requests together, near the top of the screen.
- **Expect StrictMode.** A double request in the console is a test, not a bug. Make sure the result is the same.

[FAQ](/q/FAQ) is the gentlest place to try this. Its data starts as a plain array, and a later level moves it to a fake server. [CTY](/q/CTY) is the strongest test of the race section, because what the effect depends on changes on every key press. [TBL](/q/TBL) asks what a request depends on, and what happens when a newer request overtakes an older one. [GAL](/q/GAL) uses a browser feature that React does not control, so look for what needs setup and cleanup. In [TST](/q/TST), each toast has its own timer, and the cleanup decides what happens when a toast closes early.

The [Effects](/read/effects) reading has more cases where you do not need an effect. When you are not sure, name the outside system. If you cannot, the code goes somewhere else.

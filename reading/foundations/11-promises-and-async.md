# Promises and async/await
**Skills:** async
**In short:** A promise is a value that arrives later. `async`/`await` lets you write code that waits for it as if it didn't have to.

Anything that takes time, like a network request, a timer or reading a file, gives you back a promise straight away and finishes later. Learning to read and write promise code is mostly learning when things run.

## A promise

A promise is in one of three states: pending, fulfilled (it has a value) or rejected (it has an error). It settles once and then never changes.

```ts
const later = new Promise<string>((resolve, reject) => {
  setTimeout(() => resolve("done"), 500);
});

later.then((value) => console.log(value)); // "done", after 500ms
```

You'll rarely call `new Promise` yourself. The main time is wrapping an old callback API, like `setTimeout`.

## async and await

An `async` function always returns a promise. Inside it, `await` pauses that function until a promise settles, then gives you its value:

```ts
async function loadUser(id: string): Promise<User> {
  const res = await fetch(`/api/users/${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
```

> [!WARNING]
> **Encode values that you put in a URL.** If `id` comes from a user or another system, a value such as `"1/../../admin"` or `"1?role=admin"` changes which URL you call. `encodeURIComponent` escapes `/`, `?`, `#` and `&`, so the value can't add path segments or a query. The server must still check that the caller can see that user.

Only the `async` function pauses. The rest of the program carries on while it waits.

## Errors

A rejected promise behaves like a thrown error when you `await` it, so ordinary `try`/`catch` works:

```ts
try {
  const user = await loadUser("42");
} catch (err) {
  console.error("Couldn't load", err);
}
```

## One at a time, or all at once?

This is the most important decision in async code.

```ts
// One after another: total time is the sum.
const a = await getA();
const b = await getB();

// At the same time: total time is the slowest one.
const [a2, b2] = await Promise.all([getA(), getB()]);
```

If `getB` doesn't need the result of `getA`, start them together. Waiting for each in turn when you don't have to is called a waterfall, and it's one of the most common causes of slow apps.

The tools for running several:

- `Promise.all(list)`: waits for all of them. Rejects as soon as any one fails.
- `Promise.allSettled(list)`: waits for all of them and tells you which succeeded and which failed.
- `Promise.race(list)`: settles as soon as the first one does.
- `Promise.any(list)`: the first to succeed.

## In loops

`await` inside a `for…of` runs one at a time. That's right when each step needs the last, or when you must not overload something. `array.forEach(async ...)` does *not* wait at all, so avoid it. To run a list in parallel, `map` to promises and `Promise.all` them:

```ts
const users = await Promise.all(ids.map((id) => loadUser(id)));
```

## Watch out for

- Forgetting `await`. You get a pending promise instead of a value, and errors go unnoticed.
- A promise starts running when you create it, not when you `await` it. `const p = getA()` has already started.
- `Promise.all` on a thousand requests sends a thousand at once. Limit how many run together when that matters.

## Try it

Write `withTimeout<T>(p: Promise<T>, ms: number): Promise<T>`, which rejects with an `Error("timeout")` if `p` hasn't settled after `ms` milliseconds.

<details>
<summary>One way to do it</summary>

```ts
function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}
```

`race` settles with whichever finishes first. `finally` clears the timer either way, so a fast promise doesn't leave a stray timer running. The timeout promise's type is `Promise<never>` because it can only reject.

</details>

# The event loop
**Skills:** async
**In short:** JavaScript runs one thing at a time. The event loop decides what runs next, and explains why a `setTimeout(fn, 0)` still waits.

JavaScript has one thread for your code. It never runs two of your functions at the same moment. So how does it wait for a timer and a network request while still responding to clicks? The answer is the event loop, and once you can picture it, async code stops being surprising.

## The pieces

- **The call stack:** the function running right now, and the functions that called it. Your code runs here, one function at a time, to completion.
- **The task queue** (also called the macrotask queue): callbacks waiting for their turn. Timers (`setTimeout`), I/O and events land here.
- **The microtask queue:** a higher-priority queue. Promise callbacks (`.then`, and the code after an `await`) land here, plus anything you pass to `queueMicrotask`.

## The loop

1. Run the current task until the call stack is empty.
2. Run *every* microtask, including any that get added while doing so.
3. Let the browser draw, if it needs to.
4. Take the next task from the task queue. Go to 1.

That's the whole thing. Two consequences matter most:

- Nothing interrupts running code. A long loop blocks everything: timers, clicks, drawing.
- Promise callbacks always run before the next timer, even a timer for 0ms.

## Predicting the order

```ts
console.log("1");
setTimeout(() => console.log("2"), 0);
Promise.resolve().then(() => console.log("3"));
console.log("4");
```

This logs `1, 4, 3, 2`:

- `1` and `4` run now, as part of the current task.
- `.then` queues a microtask; `setTimeout` queues a task.
- The stack empties, so microtasks run: `3`.
- Then the next task: `2`.

## await is a microtask

Code after an `await` runs as a microtask once the promise settles:

```ts
async function run() {
  console.log("a");
  await null;
  console.log("c");
}
run();
console.log("b");
// a, b, c
```

`run` runs synchronously up to the first `await`, then gives control back. Its caller carries on (`b`), and the rest of `run` comes later.

## setTimeout's delay is a minimum

`setTimeout(fn, 100)` means "queue `fn` no sooner than 100ms from now". If the thread is busy, it runs later. Browsers also clamp deeply nested timers to at least about 4ms.

## Why it matters

- **Responsive UIs:** a heavy loop freezes the page. Break the work into chunks, or move it to a Web Worker.
- **Debounce and throttle** are built on timers, so they depend on this ordering.
- **Tests with fake timers:** advancing time runs the timer tasks, but awaited promises still need the microtask queue to drain.

## Watch out for

- A microtask that keeps queueing microtasks starves the task queue. The page never gets to draw.
- `await` inside a loop doesn't make the loop "background". Each step still waits its turn.

## Try it

What does this log?

```ts
setTimeout(() => console.log("A"), 0);
queueMicrotask(() => console.log("B"));
(async () => {
  console.log("C");
  await Promise.resolve();
  console.log("D");
})();
console.log("E");
```

<details>
<summary>Answer</summary>

`C, E, B, D, A`.

- The async function runs synchronously up to its `await`, so `C` comes first. Then `E`.
- The microtask queue holds `B` (queued first) and then the rest of the async function, so `B` then `D`.
- Finally the timer task: `A`.

</details>

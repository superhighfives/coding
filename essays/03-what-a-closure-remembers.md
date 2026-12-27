# What a function remembers after it returns

**In short:** A closure is a function that keeps the variables it could see when it was made. That rule explains counters, private state and timers, and it is why debounce works.
**Minutes:** 8
**Reading:** functions-and-closures, values-and-variables, the-event-loop, promises-and-async
**Practice:** SLP, EVT, DBN, POL
**Kind:** Classic

## The short version

A closure is a function that keeps the variables it could see when it was made, even after the outer function returns. What you need to know:

- Each call to the outer function makes new variables. Two counters from `makeCounter` never share a count.
- A closure keeps the variable, not a copy of its value. A callback that runs later reads the value at that time.
- With `var`, a loop has one variable for all passes, so the timers all log the last value. Use `let`, which gives each pass its own variable.
- If the code copies a value into a new variable first, the closure reads the copy. That copy can go stale, like old state in a React effect.
- Debounce and an unsubscribe function both use a closure to hold state between calls, such as a timer id or a listener.

```ts
function makeCounter() {
  let count = 0;
  return () => (count += 1);
}
const a = makeCounter();
a(); // 1
a(); // 2
```

```ts
for (let i = 0; i < 3; i++) {
  setTimeout(() => console.log(i), 0);
}
// logs 0, 1, 2 (with var: 3, 3, 3)
```

---

Suppose a page must count how many times a button is clicked. The simplest code uses a variable outside the function:

```ts
let clicks = 0;

function countClick() {
  clicks += 1;
  return clicks;
}

countClick(); // 1
countClick(); // 2
```

This works, but `clicks` is open to all code. Any other file can set it to `-100` and break the count. A better version hides the variable inside a function:

```ts
function makeCounter() {
  let count = 0;
  return () => {
    count += 1;
    return count;
  };
}

const countClick = makeCounter();
countClick(); // 1
countClick(); // 2
```

Here is the puzzle. `makeCounter` finishes and returns. Its body is done, so you might expect `count` to disappear. It does not. The function that `makeCounter` returns still uses `count`, so JavaScript keeps `count` alive. Nothing outside can read or change it except that returned function.

## The rule

A **closure** is a function plus the variables it could see where it was made. The "could see" part is called its **scope**: the set of names a piece of code can read. The function "closes over" those names and keeps them.

Closures are not special to JavaScript. Lisp and Scheme had them long before JavaScript existed. You will meet them in any language with functions that can be passed around, including the callbacks in Python and Go.

Each call to `makeCounter` makes a new `count`. Two counters never share state:

| Step | Code                       | Result               | Value of that counter's `count` |
| ---- | -------------------------- | -------------------- | ------------------------------- |
| 1    | `const a = makeCounter();` | a new function       | `a`: 0                          |
| 2    | `const b = makeCounter();` | another new function | `b`: 0                          |
| 3    | `a();`                     | `1`                  | `a`: 1                          |
| 4    | `a();`                     | `2`                  | `a`: 2                          |
| 5    | `b();`                     | `1`                  | `b`: 1                          |

If you have used `arr.map` or `arr.sort`, you already passed functions that read variables from the code around them. The callback in `arr.map((n) => n * factor)` closes over `factor`. Event handlers work the same way. A click handler reads variables from the code that set it up, long after that code returned.

## Closures and time

Closures matter most when the function runs later. As [the event loop](/read/the-event-loop) explains, a `setTimeout` callback runs after the code that scheduled it has finished.

```ts
let total = 0;
setTimeout(() => console.log(total), 0);
total = 5;
// logs 5
```

Trace it by hand:

1. `total` starts at `0`.
2. `setTimeout` stores the callback. The callback reads the variable `total`, not the number `0`.
3. `total = 5` runs.
4. The current code finishes. The timer runs, reads `total`, and logs `5`.

The callback sees the variable as it is when the callback runs. It does not get a snapshot from when it was created.

`setTimeout` also returns an id, a number that identifies the timer. You pass that id to `clearTimeout` to cancel the timer. If you keep the id in a variable that stays alive between calls, a closure can cancel its own pending work. This is the pattern behind debounce, and it is the reason closures show up so often in timer code.

```ts
const id = setTimeout(() => console.log("saved"), 1000);
clearTimeout(id); // the callback never runs
```

Cancelling a timer that has already run does nothing. No error is thrown, so the id can be kept without checking whether the timer is still pending.

Closures have a cost too. The variables they keep alive stay in memory for as long as the function does. A click handler that closes over a large list keeps that list alive until the handler is removed. Remove listeners you no longer need.

## The loop mistake

The most common closure bug uses a loop and `var`. Read this first, and predict the output:

```ts
for (var i = 0; i < 3; i++) {
  setTimeout(() => console.log(i), 0);
}
```

It logs `3` three times. The reason is that `var` makes one variable for the whole function, not one for each pass through the loop. The loop ends with `i` at `3`. The three timers run after the loop, and each one reads the same `i`.

Change `var` to `let`:

```ts
for (let i = 0; i < 3; i++) {
  setTimeout(() => console.log(i), 0);
}
// logs 0, 1, 2
```

Each pass through the loop gets its own `i`, so each callback closes over a different one. As [values and variables](/read/values-and-variables) says, use `let` or `const`, and do not use `var`.

## The stale value trap

Closures keep variables, not copies. Usually this is what you want:

```ts
let rate = 1;
const show = () => console.log(rate);
rate = 2;
show(); // 2
```

The trap appears when the code copies the value first:

```ts
let rate = 1;
const copied = rate;
const show = () => console.log(copied);
rate = 2;
show(); // 1
```

Now `show` reads a copy that was made before the change. The copy is stale. It is out of date, but nothing tells you so.

This is the same trap as stale state in a React effect. A component runs again on each render, and each render has its own state values. An effect or callback from an earlier render keeps the values from that render. It can read an old count even after the count changed. The fix is in [effects](/read/effects), and the question of where state should live is in [the essay on where state lives](/essays/where-state-lives).

## Debounce and event emitters

**Debounce** runs a function only after calls stop for a set time. A search box uses it so that typing "closure" makes one request, not seven. Each new call must cancel the timer from the previous call and start a new one. That means the returned function needs the timer id from the last call. A closure holds that id between calls, with no class and no global variable.

Throttle works the same way. It holds the time of the last run instead of a timer id.

An **event emitter** is an object that lets code subscribe to named events and be told when they fire. A DOM element does this with `addEventListener`. An emitter has two main methods: one adds a listener, and one calls every listener. Both methods must see the same list of listeners. In a class, that list is a private field. But adding a listener often returns a small function that removes it again, and that function is a closure. It remembers which listener to remove, long after the call that made it has returned. [Event emitter](/q/EVT) works this way.

So debounce and an event emitter both come down to the same idea: a function that holds some state between calls. Debounce holds a timer id. The unsubscribe function holds its listener. The rest is the logic that uses that state.

The same idea appears in other exercises. [Sleep and wait](/q/SLP) uses a timer inside a promise. [Debounce and throttle](/q/DBN) asks you to hold timer state across calls. A [promise pool](/q/POL) must count running jobs, and that count must survive between each job finishing and the next starting. [Promises and async/await](/read/promises-and-async) explains how each of those steps waits for the next.

## What to remember

A closure is a function that carries its variables with it. Use one when a function needs memory between calls, when it runs later, or when you want state that code outside cannot change. When timers or callbacks read a value, check whether the code reads the variable at run time or a copy taken earlier. Most closure bugs are a difference between those two.

# Functions and closures
**Skills:** js
**In short:** How to write functions in TypeScript, pass them around like values, and use closures to give them private memory.

Functions are values in JavaScript. You can store them in variables, pass them to other functions and return them. Once that clicks, `map`, `sort`, event handlers, `debounce` and React components all start to look like the same idea.

## Two ways to write one

```ts
function add(a: number, b: number): number {
  return a + b;
}

const double = (n: number) => n * 2;   // arrow function, implicit return
```

Both are fine. Use `function` for named top-level functions (you can call them before the line they're defined on). Use arrows for short callbacks.

Give parameters types. Return types are optional because TypeScript can work them out, but writing them on exported functions catches mistakes early.

## Optional and default parameters

```ts
function greet(name: string, greeting = "Hello"): string {
  return `${greeting}, ${name}`;
}
greet("Ada");          // "Hello, Ada"
greet("Ada", "Hi");    // "Hi, Ada"
```

## Functions that take functions

A function that takes or returns another function is called higher-order. You use them all the time:

```ts
[3, 1, 2].sort((a, b) => a - b);
button.addEventListener("click", () => console.log("clicked"));
```

And you can write your own:

```ts
function times(n: number, fn: (i: number) => void) {
  for (let i = 0; i < n; i++) fn(i);
}
times(3, (i) => console.log(i)); // 0, 1, 2
```

## Closures

A function remembers the variables that were in scope where it was created, even after the outer function has returned. That's a closure.

```ts
function makeCounter() {
  let count = 0;
  return () => {
    count += 1;
    return count;
  };
}

const next = makeCounter();
next(); // 1
next(); // 2
const other = makeCounter();
other(); // 1: its own count
```

`count` is private. Nothing outside can touch it except through the function. This is how `debounce`, `once` and memoizing work: the returned function keeps some state between calls.

## When to reach for it

- You need to run "the same thing, but with a different rule" (a comparator, a filter): pass the rule in as a function.
- You need a function that remembers something between calls without a class: use a closure.

## Watch out for

- `this` inside a regular `function` depends on how it's called. Arrow functions take `this` from where they're written, which is usually what you want in callbacks.
- A closure keeps its variables alive. A closure in a long-lived listener can keep a big object in memory.
- Passing `arr.map(parseInt)` calls `parseInt(value, index)`, and the index becomes the radix. Write `arr.map((s) => parseInt(s, 10))`.

## Try it

Write `once(fn)`: it returns a function that calls `fn` the first time and returns the same result every time after, without calling `fn` again.

<details>
<summary>One way to do it</summary>

```ts
function once<T>(fn: () => T): () => T {
  let called = false;
  let result: T;
  return () => {
    if (!called) {
      result = fn();
      called = true;
    }
    return result;
  };
}
```

`called` and `result` live in the closure, so each `once(...)` gets its own pair. We use a separate `called` flag rather than checking `result === undefined`, because `fn` might really return `undefined`.

</details>

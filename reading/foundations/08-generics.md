# Generics
**Skills:** js
**In short:** Type parameters (`<T>`) let one function or class work with any type while keeping the types connected.

You've already used generics: `Map<string, number>`, `Array<string>`, `Promise<User>`. The part in angle brackets is a type parameter. Writing your own is the next step, and it's less scary than it looks.

## The problem they solve

Say you want a function that returns the last item of an array:

```ts
function last(items: any[]): any {
  return items[items.length - 1];
}
const x = last([1, 2, 3]); // x is any: we've lost the type
```

With a type parameter, the type flows through:

```ts
function last<T>(items: T[]): T | undefined {
  return items[items.length - 1];
}
const n = last([1, 2, 3]);    // number | undefined
const s = last(["a", "b"]);   // string | undefined
```

Read `<T>` as "for some type T". TypeScript works out `T` from what you pass in, so you rarely write it yourself.

## Several parameters

```ts
function mapValues<K, A, B>(m: Map<K, A>, fn: (a: A) => B): Map<K, B> {
  const out = new Map<K, B>();
  for (const [k, v] of m) out.set(k, fn(v));
  return out;
}
```

The signature says what the function does: keys stay the same type, values go from `A` to `B`.

## Constraints

Sometimes `T` must have something. Use `extends` to say so:

```ts
function longest<T extends { length: number }>(a: T, b: T): T {
  return a.length >= b.length ? a : b;
}
longest("hi", "hello");    // fine: strings have length
longest([1], [1, 2]);      // fine: arrays too
longest(3, 4);             // error: numbers don't
```

`keyof` is useful in constraints. It gives the union of an object's keys:

```ts
function pluck<T, K extends keyof T>(items: T[], key: K): T[K][] {
  return items.map((item) => item[key]);
}
pluck([{ name: "Ada", age: 36 }], "name"); // string[]
pluck([{ name: "Ada", age: 36 }], "nme");  // error: typo caught
```

## Generic classes

```ts
class Stack<T> {
  #items: T[] = [];
  push(item: T) { this.#items.push(item); }
  pop(): T | undefined { return this.#items.pop(); }
}
const s = new Stack<number>();
```

## When to reach for it

When you notice a function or class doesn't care what type it holds, only how it's arranged: containers, caches, queues, `groupBy`, `debounce`. If you're about to write `any`, ask whether a `T` would do.

## Watch out for

- Don't add a type parameter that's only used once. `function log<T>(x: T): void` gains nothing over `x: unknown`.
- Name them `T`, `K`, `V` for short, obvious cases, and real names (`TItem`, `TKey`) when there are several.

## Try it

Write `partition<T>(items: T[], test: (item: T) => boolean): [T[], T[]]`, which splits items into the ones that pass and the ones that don't.

<details>
<summary>One way to do it</summary>

```ts
function partition<T>(items: T[], test: (item: T) => boolean): [T[], T[]] {
  const pass: T[] = [];
  const fail: T[] = [];
  for (const item of items) (test(item) ? pass : fail).push(item);
  return [pass, fail];
}

const [evens, odds] = partition([1, 2, 3, 4], (n) => n % 2 === 0);
// evens: number[] = [2, 4], odds: number[] = [1, 3]
```

The caller never writes `<number>`: TypeScript reads `T` from the array, and both halves come back with the right type.

</details>

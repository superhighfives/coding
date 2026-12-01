# Values and variables
**Skills:** js
**In short:** `const` and `let`, the difference between a value and a reference, and the small operators (`??`, `?.`, `===`) you'll use every day.

Almost every bug in a small program comes down to one of two questions: "what is this variable holding right now?" and "did I change the thing I meant to, or a copy of it?" This piece is about answering both.

## const and let

Use `const` by default. It means the name always points at the same value. Use `let` only when you need to point the name at something new, like a counter or a "best so far".

```ts
const name = "Ada";
let total = 0;
for (const n of [3, 4, 5]) total += n; // total is 12
```

`const` doesn't freeze the value. It only stops you from reassigning the name:

```ts
const scores = [1, 2];
scores.push(3);   // fine: same array, new item
scores = [];      // error: can't point scores at a different array
```

Forget `var`. It has odd scoping rules that `let` and `const` fixed.

## Values and references

Primitives (`string`, `number`, `boolean`, `null`, `undefined`, `bigint`, `symbol`) are copied when you assign them. Objects, arrays, `Map`s and `Set`s are not: the variable holds a reference, and two variables can point at the same thing.

```ts
let a = 5;
let b = a;
b += 1;           // a is still 5

const list = [1, 2];
const same = list;
same.push(3);     // list is now [1, 2, 3] too
```

To get an independent copy, make one: `[...list]` for an array, `{ ...obj }` for an object, `new Map(map)` for a map. These are shallow copies: nested objects inside are still shared. `structuredClone(obj)` makes a deep copy.

## Equality

Always use `===` and `!==`. They compare without converting types, so `"1" === 1` is `false`. (`==` converts first, which is how `"" == 0` ends up `true`.)

For objects, `===` asks "is this the same object?", not "do these look the same?":

```ts
[1, 2] === [1, 2];  // false: two different arrays
```

## null, undefined, ?? and ?.

`undefined` means "nothing was ever put here": a missing property, a `Map.get` that found nothing, a function that didn't return. `null` usually means "deliberately empty".

Two operators make these easy to handle:

```ts
const count = counts.get("x") ?? 0;  // use 0 if the left side is null or undefined
const city = user.address?.city;     // undefined instead of a crash if address is missing
```

Prefer `??` over `||` for defaults. `||` also replaces `0`, `""` and `false`, which are often real values:

```ts
const limit = 0;
limit || 10;  // 10, probably a bug
limit ?? 10;  // 0
```

## Watch out for

- Changing an array or object you were passed, when the caller didn't expect it. Copy first if in doubt.
- `if (x)` is false for `0` and `""`. If those are valid, check `x !== undefined` instead.
- `NaN !== NaN`. Use `Number.isNaN(x)`.

## Try it

What does this log, and why?

```ts
const a = { n: 1 };
const b = a;
const c = { ...a };
b.n = 2;
console.log(a.n, c.n);
```

<details>
<summary>Answer</summary>

`2 1`. `b` points at the same object as `a`, so changing `b.n` changes `a.n`. `c` is a new object, copied before the change, so it keeps `n: 1`.

</details>

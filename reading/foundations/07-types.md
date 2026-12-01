# Types
**Skills:** js
**In short:** Describing your data with `type` and `interface`, union types, and narrowing: how TypeScript knows what's safe to do.

TypeScript's types disappear when the code runs. Their job is to catch mistakes before then, and to describe your data so clearly that the code almost writes itself. A good type up front often tells you what the function has to do.

## Describing shapes

```ts
interface Book {
  title: string;
  year: number;
  subtitle?: string;          // optional: string | undefined
  readonly isbn: string;      // can't be reassigned
}

type Point = { x: number; y: number };
type Id = string;
```

`interface` and `type` mostly do the same job. A common rule: `interface` for object shapes, `type` for everything else (unions, aliases, function types). Pick one and be consistent.

Some built-in helpers:

```ts
Record<string, number>        // an object with string keys and number values
Partial<Book>                 // every field optional
Pick<Book, "title" | "year">  // just these fields
Omit<Book, "isbn">            // everything except this one
```

## Union types

A union says "one of these":

```ts
type Status = "draft" | "published" | "archived"; // only these three strings
type Result = number | null;
```

Literal unions like `Status` are much safer than a plain `string`: a typo becomes an error.

## Narrowing

When a value could be several types, TypeScript makes you check which one before you use it. Each check "narrows" the type inside its branch:

```ts
function describe(x: string | number | null) {
  if (x === null) return "nothing";
  if (typeof x === "string") return x.toUpperCase(); // x is string here
  return x.toFixed(2);                                // x is number here
}
```

Other checks that narrow: `Array.isArray(x)`, `x instanceof Date`, `"key" in x`, and `if (x)` (which drops `null` and `undefined`).

## Discriminated unions

Give each variant a shared field with a different literal value, then `switch` on it:

```ts
type Shape =
  | { kind: "circle"; radius: number }
  | { kind: "rect"; width: number; height: number };

function area(s: Shape): number {
  switch (s.kind) {
    case "circle":
      return Math.PI * s.radius ** 2;
    case "rect":
      return s.width * s.height;
  }
}
```

TypeScript knows `s.radius` only exists on circles. If you add a `"triangle"` variant and forget a case, you'll get an error. This is the best way to model "one of several kinds of thing", like events, commands or results.

## any versus unknown

`any` turns type checking off. Avoid it. `unknown` means "I don't know yet", and makes you narrow before you use it. Use `unknown` for parsed JSON and other input from outside.

## Watch out for

- `as` (a cast) tells TypeScript to trust you. It doesn't check anything at runtime. If you need one, the types are usually wrong somewhere else.
- `!` (non-null assertion) is a cast too. Prefer a real check.
- Array index access is typed as `T`, not `T | undefined`, so `arr[99]` won't warn you. Be careful near the ends.

## Try it

Model a result that's either a success with a `value: number` or a failure with an `error: string`, and write `show(r)` that returns `"ok: 3"` or `"failed: timeout"`.

<details>
<summary>One way to do it</summary>

```ts
type Result =
  | { ok: true; value: number }
  | { ok: false; error: string };

function show(r: Result): string {
  return r.ok ? `ok: ${r.value}` : `failed: ${r.error}`;
}
```

`ok` is the discriminant. Checking it narrows `r`, so `r.value` is only reachable when `ok` is `true`.

</details>

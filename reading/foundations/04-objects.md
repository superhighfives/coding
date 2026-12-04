# Objects
**Skills:** js
**In short:** Object literals, destructuring, spread, and `Object.entries`: the shapes you'll pass around most.

An object groups named values together. In TypeScript you'll use them for records (a user, an order, a config) far more than for lookups. For lookups by a key you don't know ahead of time, a `Map` is usually better.

## Making and reading them

```ts
const book = { title: "Dune", year: 1965, tags: ["sci-fi"] };

book.title;          // "Dune"
book["year"];        // 1965: bracket form, for keys in variables
const key = "title";
book[key];           // "Dune"
```

If a variable has the same name as the key, you can write it once:

```ts
const title = "Emma";
const year = 1815;
const other = { title, year }; // { title: "Emma", year: 1815 }
```

## Destructuring

Pull values out by name:

```ts
const { title, year } = book;
const { title: name } = book;          // rename while pulling out

const settings: { theme?: string } = {};
const { theme = "light" } = settings;  // default if missing
```

It works in function parameters too, which is why React props look the way they do:

```ts
function label({ title, year }: { title: string; year: number }) {
  return `${title} (${year})`;
}
```

Arrays destructure by position:

```ts
const [first, second, ...rest] = [1, 2, 3, 4]; // rest is [3, 4]

let left = 1;
let right = 2;
[left, right] = [right, left];                  // swap: left is 2, right is 1
```

## Spread: copy and change

```ts
const updated = { ...book, year: 1966 };  // copy, then override year
const merged = { ...defaults, ...options }; // later keys win
```

This is how you "change" an object without changing it: make a new one. React state relies on this.

## Walking an object

```ts
Object.keys(book);    // ["title", "year", "tags"]
Object.values(book);  // ["Dune", 1965, ["sci-fi"]]
Object.entries(book); // [["title", "Dune"], ["year", 1965], ...]

for (const [key, value] of Object.entries(book)) { /* ... */ }

Object.fromEntries([["a", 1], ["b", 2]]); // { a: 1, b: 2 }
```

`Object.entries` then `map` then `Object.fromEntries` is a handy way to transform every value.

## Watch out for

- Spread is shallow. `{ ...book }` still shares `book.tags`. Change it with `{ ...book, tags: [...book.tags, "classic"] }`.
- Objects as lookups have traps: keys are always strings, and integer-like keys get reordered. Use a `Map` for counting and lookups.
- `obj.key` and `obj["key"]` are the same thing. `obj[key]` uses the variable's value.

> [!WARNING]
> **Be careful with keys you don't control.** Every object already has keys such as `constructor`, and `__proto__` sets the object's prototype instead of adding a key. With keys from users, URLs or JSON, `counts[key]` can read a function or ignore a write. In a hand-written deep merge, the same keys can change `Object.prototype` for the whole program (prototype pollution). Use a `Map`, or `Object.create(null)` if you need a plain object.

## Try it

Given `const stock = { apples: 3, pears: 0, plums: 7 }`, build a new object with only the items that are in stock, without changing `stock`.

<details>
<summary>One way to do it</summary>

```ts
const inStock = Object.fromEntries(
  Object.entries(stock).filter(([, count]) => count > 0),
); // { apples: 3, plums: 7 }
```

`entries` gives `[key, value]` pairs, `filter` keeps the ones with stock (the empty slot in `[, count]` skips the key), and `fromEntries` turns the pairs back into an object.

</details>

# Sorting is a decision about ties

**In short:** A comparator tells `sort` what "before" means for any two items. Most sorting bugs come from a rule that nobody wrote down: what to do when two items tie.
**Minutes:** 9
**Reading:** sorting, arrays, generics, types
**Practice:** GST, ANA, BNK, LDB, FSY
**Kind:** Build

## The short version

This essay is about comparators, and the rule most sorts forget: what to do when two items tie. What you need to know:

- With no comparator, `sort` compares items as strings, so `[10, 9, 1]` becomes `[1, 10, 9]`.
- A **comparator** takes two items and returns a number. Negative puts `a` first, positive puts `b` first, and zero is a tie.
- Chain rules with `||`, from the most important to the least. Zero is falsy, so a tie falls through to the next rule.
- The sort is **stable**: items that tie keep the order they had before. Choose that order on purpose.
- Use `localeCompare` for text that people read, and `toSorted` to sort a copy, not the caller's array.

```ts
[10, 9, 1].sort(); // [1, 10, 9]
[10, 9, 1].sort((a, b) => a - b); // [1, 9, 10]
```

```ts
const shelf = books.toSorted(
  (a, b) => a.author.localeCompare(b.author) || a.year - b.year,
);
// Emma, Persuasion, Sula, Beloved, Jazz
```

---

A bookshop page lists books by author. It looks right in every test. Then a customer says that two books by the same author change places from one day to the next.

The sort is not broken. It does what the code tells it to do. The code says "by author", and it says nothing about two books by the same author. So those books keep the order they had when they arrived, and the database sends them in a different order on different days.

The fix is one more rule. The lesson is bigger: when you sort, you decide what happens on a tie, or the data decides for you.

## The default sort compares strings

Start with the trap that catches everyone once. With no arguments, `sort` turns every item into a string and compares the strings character by character:

```ts
[10, 9, 1].sort(); // [1, 10, 9]
```

As strings, `"10"` comes before `"9"`, because `"1"` comes before `"9"`. The same rule puts capital letters before lowercase ones, since their character codes are smaller:

```ts
["b", "B", "a"].sort(); // ["B", "a", "b"]
```

The default is correct only when you want to compare raw strings. For anything else, pass a comparator.

## A comparator answers one question

A comparator is a function that takes two items, `a` and `b`, and returns a number:

- **Negative:** `a` goes before `b`.
- **Positive:** `b` goes before `a`.
- **Zero:** they tie.

For numbers, subtraction gives exactly this. `a - b` sorts smallest first, and `b - a` sorts largest first:

```ts
[10, 9, 1].sort((a, b) => a - b); // [1, 9, 10]
[10, 9, 1].sort((a, b) => b - a); // [10, 9, 1]
```

The sort calls your comparator many times, on pairs it picks. It never sees the whole rule at once. It only knows what each answer says about one pair. So the answers must agree with each other: if `a` is before `b`, and `b` is before `c`, then `a` must be before `c`.

A common mistake breaks this. `(a, b) => a > b` returns a boolean, which becomes `1` or `0`. It never returns a negative number, so it never says "`a` first". TypeScript rejects it, but in plain JavaScript some inputs still come out in order, which hides the bug until a larger list arrives. The [sorting reading](/read/sorting) lists more traps of this kind.

## Ties are where the rules live

Zero is the interesting answer. It says "these two are equal, as far as I know". Often you know more. You just haven't said it yet.

Back to the bookshop. Here is the data:

```ts
type Book = { title: string; author: string; year: number };

const books: Book[] = [
  { title: "Persuasion", author: "Austen", year: 1817 },
  { title: "Beloved", author: "Morrison", year: 1987 },
  { title: "Emma", author: "Austen", year: 1815 },
  { title: "Jazz", author: "Morrison", year: 1992 },
  { title: "Sula", author: "Morrison", year: 1973 },
];
```

We want authors from A to Z, and each author's books oldest first. Compare by author. Only when the authors tie, compare by year:

```ts
const shelf = books.toSorted(
  (a, b) => a.author.localeCompare(b.author) || a.year - b.year,
);
// Emma, Persuasion, Sula, Beloved, Jazz
```

The `||` does the work. When the authors differ, `localeCompare` returns a number that is not zero, and `||` returns it. When the authors tie, it returns `0`. Zero is falsy, so `||` moves on to the year.

Trace a few of the pairs the sort might ask about:

| `a`        | `b`  | Author   | Year        | Result   | Meaning       |
| ---------- | ---- | -------- | ----------- | -------- | ------------- |
| Persuasion | Emma | tie (0)  | 1817 - 1815 | 2        | Emma first    |
| Beloved    | Emma | positive | not checked | positive | Emma first    |
| Sula       | Jazz | tie (0)  | 1973 - 1992 | -19      | Sula first    |
| Jazz       | Jazz | tie (0)  | 0           | 0        | the same book |

Read the comparator top to bottom as a list of rules. The first rule that can tell two items apart decides. Each line after it is the answer to "and if that ties?"

That question has no default answer. Some specs want the newest first. Some want the order in which the items arrived. Some say that a tie can't happen, because each name is unique. Find the rule in the spec before you write the comparator.

## Stability: the order you already had

What if every rule ties? Since ES2019, JavaScript guarantees that `sort` is **stable**. Items that compare equal keep the order they had before the sort.

This is why the bookshop bug was not random. With only "by author", the two Austen books came out in the order the database sent them. Stability kept that order faithfully, but nobody had chosen it.

Stability is also a tool. If the input is already in a useful order, a sort by one key keeps that order inside each tie. So you can sort by the least important key first, then by the most important:

```ts
const byTitle = books.toSorted((a, b) => a.title.localeCompare(b.title));
// Beloved, Emma, Jazz, Persuasion, Sula

const byAuthor = byTitle.toSorted((a, b) => a.author.localeCompare(b.author));
// Emma, Persuasion, Beloved, Jazz, Sula
```

The second sort only knows about authors. But inside each author, the titles are still A to Z, because the first sort put them there and stability kept them.

This also means you sometimes need no tie-breaker at all. If items arrive in the order you want for ties, such as the order they were created, a stable sort keeps it for free. Write that down in a comment, because the next reader can't see a rule that isn't in the code.

## Strings for people: localeCompare

The comparisons above use `localeCompare`, not `<`. A string method that returns a negative, zero or positive number is exactly what a comparator needs. It also follows the rules of a language, not the character codes:

```ts
["éclair", "zebra", "eclair"].sort();
// ["eclair", "zebra", "éclair"]

["éclair", "zebra", "eclair"].toSorted((a, b) => a.localeCompare(b));
// ["eclair", "éclair", "zebra"]
```

It also has options. With `numeric: true`, it reads runs of digits as numbers, so file names sort the way people expect:

```ts
["file10", "file9", "file1"].toSorted((a, b) =>
  a.localeCompare(b, undefined, { numeric: true }),
);
// ["file1", "file9", "file10"]
```

Use `localeCompare` for text that people read, such as names and titles. Use plain `<` for codes and ids, where you want a fixed order that is the same on every machine.

## Sort a copy

`sort` changes the array that you call it on, and returns that same array. If a caller passed you the array, you have just changed their data.

`toSorted` returns a new array and leaves the original alone. Every example above uses it. In an older runtime, copy first with `[...items].sort(...)`. The [arrays reading](/read/arrays) has a table of which methods change the array and which return a new one.

## A small generic helper

After a few comparators, you see the same shape every time. A small helper can write it for you:

```ts
function by<T, K extends keyof T>(key: K) {
  return (a: T, b: T): number =>
    a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0;
}
```

`K extends keyof T` says that the key must be a real field of the item. The [generics reading](/read/generics) explains the syntax. TypeScript works out `T` from where you use the comparator, so a typo in the key is an error before the code runs.

The helper uses `<`, so it compares strings by character codes. That's fine for times and ids. For names, use `localeCompare`.

## Sort first, and the rest gets easy

Many problems become simple once the items are in order. Equal items sit next to each other. Groups form runs. The smallest items are at the front.

Here is a departures board. The times are zero-padded strings, so `<` puts them in time order:

```ts
type Departure = { to: string; at: string };

const departures: Departure[] = [
  { to: "Leeds", at: "08:40" },
  { to: "York", at: "08:15" },
  { to: "Hull", at: "09:05" },
  { to: "Bath", at: "08:15" },
  { to: "Derby", at: "08:30" },
];

const nextThree = departures.toSorted(by("at")).slice(0, 3);
// York 08:15, Bath 08:15, Derby 08:30
```

The first few after a sort are one `slice` away. Look at the tie. York and Bath both leave at 08:15, and York comes first only because it came first on the input board. If the spec wants Bath first, the comparator must say so.

Repeats get easy too. After a sort, a repeated value sits next to itself, so you compare each item with the one before it:

```ts
const receipts = [42, 7, 19, 7, 42, 3];
const sorted = receipts.toSorted((a, b) => a - b); // [3, 7, 7, 19, 42, 42]

const repeats: number[] = [];
for (let i = 1; i < sorted.length; i++) {
  if (sorted[i] === sorted[i - 1] && sorted[i] !== repeats.at(-1)) {
    repeats.push(sorted[i]);
  }
}
// [7, 42]
```

Groups work the same way. Walk the sorted shelf, and start a new group each time the author changes:

```ts
const runs: Book[][] = [];
for (const book of shelf) {
  const last = runs.at(-1);
  if (last && last[0].author === book.author) last.push(book);
  else runs.push([book]);
}
// [[Emma, Persuasion], [Sula, Beloved, Jazz]]
```

## What it costs

Sorting is not free. A general sort does about n × log₂(n) comparisons, which is O(n log n). For a million items, that's about 20 million comparisons. The [essay on counting the work](/essays/counting-the-work) explains how to count this.

If the code makes one pass after the sort, the sort is usually the largest cost. That's often fine. But check whether you need the full order:

- **Only the largest or smallest one.** One pass with a running best is O(n).
- **Groups, but not in order.** A `Map` groups in one pass, O(n), as in [the Map habit](/essays/the-map-habit). Sort only if you also need the groups in order.
- **Repeats.** A `Set` finds them in one pass, if the order of the output doesn't matter.
- **Many reads, few changes.** Sort once and keep it. Don't sort inside a loop.

Sort when the order is the answer, or when the order makes the rest of the code clear.

## Where the questions use this

- [Sort the guest list](/q/GST) is the plain multi-key comparator, and then a version where the caller chooses the keys.
- [Group anagrams](/q/ANA) uses sorting in a less obvious place: not to order the output.
- [Bank accounts](/q/BNK) ranks accounts with a tie rule, and a later level depends on stability.
- [Leaderboard](/q/LDB) changes its tie rule from one level to the next. Write the rule once and reuse it.
- [In-memory file system](/q/FSY) filters, sorts and slices, with a tie rule in the spec.

Each one states its tie rule in the prompt. Read that line first.

## To sum up

A comparator answers "which one goes first?" for two items, with a negative, zero or positive number. Zero is a tie, and a tie is a decision. Chain rules with `||`, from the most important to the least. Use `localeCompare` for text people read. Sort a copy with `toSorted`. Stability keeps the order you had, so choose that order on purpose. And once the items are in order, many problems need only one more pass.

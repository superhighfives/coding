# Sorting
**Skills:** sorting
**In short:** How comparators work, how to sort by several keys, and why `sort()` with no arguments gets numbers wrong.

Sorting is often the first step that makes a hard problem easy. Once items are in order, the duplicates sit next to each other, the overlaps line up, and the biggest one is at the end.

## The comparator

`sort` takes a function that compares two items, `a` and `b`, and returns a number:

- negative: `a` goes first
- positive: `b` goes first
- zero: they're equal, keep their order

For numbers, subtraction does exactly that:

```ts
[10, 9, 1].sort((a, b) => a - b); // [1, 9, 10], smallest first
[10, 9, 1].sort((a, b) => b - a); // [10, 9, 1], largest first
```

Without a comparator, `sort` turns everything into strings first: `[10, 9, 1].sort()` gives `[1, 10, 9]`. Always pass one for numbers.

For strings, use `localeCompare`, which already returns negative, zero or positive:

```ts
["pear", "Apple", "fig"].sort((a, b) => a.localeCompare(b)); // ["Apple", "fig", "pear"]
```

## Sorting objects by a field

```ts
const films = [
  { title: "Up", minutes: 96 },
  { title: "Heat", minutes: 170 },
];
films.sort((a, b) => a.minutes - b.minutes);
```

## Sorting by several keys

Compare by the first key. Only if that's a tie, compare by the next. `||` makes this neat, because `0` is falsy:

```ts
type Player = { team: string; points: number; name: string };

players.sort(
  (a, b) =>
    a.team.localeCompare(b.team) ||   // team A to Z
    b.points - a.points ||            // then most points first
    a.name.localeCompare(b.name),     // then name A to Z
);
```

Read it top to bottom as the tie-breaking rules.

## In place, or a copy?

`sort` changes the array you call it on and returns the same array. If the caller's array mustn't change, use `toSorted` (or copy first with `[...items].sort(...)`):

```ts
const sorted = items.toSorted((a, b) => a - b); // items unchanged
```

## Stability and cost

JavaScript's sort is stable: items that compare equal stay in their original order. That means you can sort by the least important key first, then by the most important, and the earlier order survives as the tie-break.

Sorting costs O(n log n). If you only need the biggest item, one pass (O(n)) is cheaper. If you need the top few of many, a heap can be cheaper still.

## Watch out for

- Comparators must be consistent. Returning a boolean (`a > b`) doesn't work: `true` and `false` become 1 and 0, and you never return negative.
- `a - b` can't compare strings. It gives `NaN`.
- Sorting inside a loop multiplies the cost. Sort once, before the loop.

## Try it

Sort `["kiwi", "fig", "banana", "pear", "apple"]` longest first, with ties in alphabetical order, without changing the original array.

<details>
<summary>One way to do it</summary>

```ts
const fruit = ["kiwi", "fig", "banana", "pear", "apple"];
const sorted = fruit.toSorted(
  (a, b) => b.length - a.length || a.localeCompare(b),
);
// ["banana", "apple", "kiwi", "pear", "fig"]
```

`b.length - a.length` puts longer words first. When two lengths match it's 0, so `||` falls through to the alphabetical rule.

</details>

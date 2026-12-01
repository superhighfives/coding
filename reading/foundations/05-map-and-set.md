# Map and Set
**Skills:** maps
**In short:** A `Map` looks things up by key in constant time; a `Set` remembers what you've already seen. Between them they solve a huge share of problems.

If you only learn one trick from this whole bank, make it this one. Whenever a problem says "how many", "have I seen", "group by", "find the matching" or "look up by", the answer usually starts with a `Map` or a `Set`.

## Map: a lookup table

```ts
const ages = new Map<string, number>();
ages.set("Ada", 36);
ages.set("Alan", 41);

ages.get("Ada");     // 36
ages.get("Grace");   // undefined
ages.has("Alan");    // true
ages.delete("Alan");
ages.size;           // 1
```

`get`, `set`, `has` and `delete` take constant time on average, written O(1). Finding something in an array takes O(n) because you might check every item. That difference is the whole point.

## The tally pattern

Counting is the most common use. Read the current count, defaulting to 0, and store it plus one:

```ts
const colors = ["red", "blue", "red"];
const tally = new Map<string, number>();
for (const c of colors) {
  tally.set(c, (tally.get(c) ?? 0) + 1);
}
// Map { "red" => 2, "blue" => 1 }
```

The same shape builds groups: a `Map<string, T[]>` where you push onto the list for each key.

```ts
const byLetter = new Map<string, string[]>();
for (const name of ["Ann", "Bo", "Al"]) {
  const key = name[0];
  const list = byLetter.get(key) ?? [];
  list.push(name);
  byLetter.set(key, list);
}
// Map { "A" => ["Ann", "Al"], "B" => ["Bo"] }
```

## Walking a Map

A `Map` keeps keys in the order you first set them.

```ts
for (const [name, age] of ages) { /* ... */ }
[...ages.keys()];
[...ages.values()];
[...ages.entries()].sort((a, b) => b[1] - a[1]); // sort by value
```

## Set: have I seen this?

A `Set` is a collection of unique values.

```ts
const seen = new Set<number>();
seen.add(3);
seen.add(3);     // no effect
seen.has(3);     // true
seen.size;       // 1

new Set([1, 1, 2, 3]);         // Set { 1, 2, 3 }
[...new Set([1, 1, 2, 3])];    // [1, 2, 3]: drop duplicates
```

The "seen" pattern turns a nested loop (O(n²)) into a single pass (O(n)): for each item, check the set, then add to it.

## Why not a plain object?

You can count with `{}`, but `Map` is safer. Keys can be any type (numbers stay numbers, objects work too), there are no built-in keys like `"constructor"` to trip over, order is predictable, and `size` is right there.

## Watch out for

- Keys that are objects or arrays compare by reference. `map.set([1, 2], "x")` then `map.get([1, 2])` is `undefined`, because those are two different arrays. Turn compound keys into a string: `` `${row},${col}` ``.
- `map.get(k)` returns `T | undefined`. Handle the missing case with `??` or a `has` check.
- `JSON.stringify(map)` gives `{}`. Convert first: `Object.fromEntries(map)`.

## Try it

Write `missingLetters(sentence: string): string[]`, which returns the letters `a` to `z` that never appear in the sentence (ignoring case), in alphabetical order.

<details>
<summary>One way to do it</summary>

```ts
function missingLetters(sentence: string): string[] {
  const present = new Set(sentence.toLowerCase());
  const missing: string[] = [];
  for (const letter of "abcdefghijklmnopqrstuvwxyz") {
    if (!present.has(letter)) missing.push(letter);
  }
  return missing;
}
```

`new Set(string)` makes a set of its characters, so each check is O(1). Without the set, you'd search the whole sentence 26 times.

</details>

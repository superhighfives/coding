# Design the methods, then the fields

**In short:** A class is easiest to build from the outside in. List the questions callers will ask, pick private fields that answer each one fast, then guard the rules that must always hold at the one place state changes.
**Minutes:** 9
**Reading:** designing-a-class, classes
**Practice:** CRT, PRK, INV, LIB, FSY
**Kind:** Build

## The short version

Build a class from the outside in: the methods choose the fields, and one write path protects the rules. What you need to know:

- Write each method as a question, and say what it costs. The fields that answer those questions fast are the design.
- An **invariant** is a rule that is true before and after every method call. Write the invariants above the fields, and make the fields `#` private.
- Check input before any change. Throw for a bug, and return a result for a normal "no".
- Send every change through one or two private helpers, so a new rule is one line in one place.
- Compute derived values such as `size`. Return copies of the arrays you own.

```ts
// The only two places that change the maps.
#assign(name: string, shirt: number): void {
  this.#shirtByName.set(name, shirt);
  this.#nameByShirt.set(shirt, name);
}
```

```ts
const team = new LeakyRoster(); // at most 3 players
team.add("Kim");
team.players().push("Sam", "Lee", "Ana");
team.players().length; // 4, because players() gave away its array
```

---

A timed "build a class" task starts with a short spec. Level 1 asks for three or four methods. The clock is running, so the instinct is to type `class`, add an array, and start filling it.

That works for level 1. Then level 2 adds a rule, level 3 adds a second way to look things up, and level 4 adds history. The array you picked in the first minute now fights every change.

This essay is about a different order. Design the methods first. Let them choose the fields. Then decide which rules the fields must always obey, and protect those rules in one place.

## List the questions first

Here is a small spec. A sports team keeps a roster. Each player has one shirt number from 1 to 99, and no two players share a number. The team has a maximum size.

```ts
class Roster {
  constructor(max: number);
  add(name: string, shirt: number): AddResult;
  remove(name: string): boolean;
  whoWears(shirt: number): string | null;
  shirtOf(name: string): number | null;
  players(): string[]; // ordered by shirt number
  get size(): number;
}
```

Before you write a field, write each method as a question, and say what it costs to answer:

| Method     | The question               | To answer it fast, you need    | Cost       |
| ---------- | -------------------------- | ------------------------------ | ---------- |
| `whoWears` | Who has shirt 7?           | shirt to name                  | O(1)       |
| `shirtOf`  | What number does Kim wear? | name to shirt                  | O(1)       |
| `add`      | Is the name or shirt free? | both of the above, and a count | O(1)       |
| `players`  | Everyone, in shirt order   | any list of pairs, then a sort | O(n log n) |
| `size`     | How many players?          | a count                        | O(1)       |

The third column is the design. Two lookups go in opposite directions, so two [Maps](/read/map-and-set) answer them: `#shirtByName` and `#nameByShirt`. A `Map` already knows its size, so the count needs no field. `players` is rare, so it can sort on demand.

If you had started with an array of `{ name, shirt }` objects, `whoWears` and `shirtOf` would each be a loop. That is fine for 15 players. In a test with 100,000 calls, those loops can be why a later level times out.

## Write the rules down

An **invariant** is a rule that is true before and after every method call. Write the invariants as a comment above the fields:

```ts
type AddResult =
  | { ok: true }
  | { ok: false; reason: "full" | "taken" | "on-team" };

class Roster {
  // Invariants: each name has one shirt, each shirt has one name,
  // the two maps always agree, and there are at most #max players.
  #shirtByName = new Map<string, number>();
  #nameByShirt = new Map<number, string>();
  readonly #max: number;

  constructor(max: number) {
    this.#max = max;
  }
}
```

The `#` matters. A field with `#` is private at runtime: no code outside the class can read or change it. If the maps were public, a caller could write `team.nameByShirt.set(7, "Bo")`, and the two maps would disagree. Every method that trusts the invariant would then give wrong answers, far away from the line that caused it.

With `#`, the only code that can break a rule is the code inside the class. That is a short list to check. The [classes reading](/read/classes) covers `#` against TypeScript's `private`.

## Check at the door

Bad input arrives at the public methods, so check it there, before anything changes. There are two kinds of failure, and they deserve different answers.

- **The call is a bug.** Shirt `2.5` or `-1` means the caller has made a mistake. Throw an error, so the mistake is loud.
- **The call is fine, but the answer is no.** The shirt is taken, or the team is full. That is a normal outcome. Return a value that says so, and let the caller decide what to do.

The spec usually decides this for you. Read each method's comment for "throws" or "returns false". If it is silent, pick one rule and use it in every method.

```ts
add(name: string, shirt: number): AddResult {
  if (!Number.isInteger(shirt) || shirt < 1 || shirt > 99) {
    throw new RangeError(`shirt must be 1 to 99, got ${shirt}`);
  }
  if (this.#shirtByName.has(name)) return { ok: false, reason: "on-team" };
  if (this.#nameByShirt.has(shirt)) return { ok: false, reason: "taken" };
  if (this.size >= this.#max) return { ok: false, reason: "full" };
  this.#assign(name, shirt);
  return { ok: true };
}
```

Every check comes before the first change. A method that changes one map and then fails leaves the other map out of step, and the invariant is gone. Check everything, then change everything.

The order of the checks is a decision too. When the team is full and the shirt is also taken, this code says "taken". If the spec names one reason first, match it.

## One write path

Look at the last lines of `add`. It does not touch the maps. It calls a private helper:

```ts
// The only two places that change the maps.
#assign(name: string, shirt: number): void {
  this.#shirtByName.set(name, shirt);
  this.#nameByShirt.set(shirt, name);
}

#unassign(name: string): boolean {
  const shirt = this.#shirtByName.get(name);
  if (shirt === undefined) return false;
  this.#shirtByName.delete(name);
  this.#nameByShirt.delete(shirt);
  return true;
}
```

`remove` is one line: `return this.#unassign(name)`. Later methods, such as a shirt swap or a trade between teams, also go through these two helpers. The rule "the two maps always agree" now lives in two short functions, not in every method.

Trace a team with a maximum of 3:

| Call              | Result              | `size` | `whoWears(4)` |
| ----------------- | ------------------- | ------ | ------------- |
| `add("Kim", 9)`   | `{ ok: true }`      | 1      | `null`        |
| `add("Sam", 4)`   | `{ ok: true }`      | 2      | `"Sam"`       |
| `add("Lee", 9)`   | `reason: "taken"`   | 2      | `"Sam"`       |
| `add("Lee", 7)`   | `{ ok: true }`      | 3      | `"Sam"`       |
| `add("Ana", 2)`   | `reason: "full"`    | 3      | `"Sam"`       |
| `remove("Sam")`   | `true`              | 2      | `null`        |
| `remove("Sam")`   | `false`             | 2      | `null`        |
| `add("Ana", 100)` | throws `RangeError` | 2      | `null`        |

Before the remove, `players()` gives `["Sam", "Lee", "Kim"]`, in shirt order 4, 7, 9.

Now level 2 arrives: the team has a captain, and the captain must be on the roster. Add a `#captain: string | null` field and a `makeCaptain` method that refuses names not on the team. Where does a captain stop being a player? Only in `#unassign`. So the new rule is one line, in one place:

```ts
if (this.#captain === name) this.#captain = null;
```

Without the helper, you would have to find every method that removes a player and add the line to each one. In a timed test, the one you miss is the bug.

## Compute it, unless reads are hot

`size` is not a field. It reads `this.#shirtByName.size`. A separate `#count` would be a second copy of a fact that the map already knows, and two copies can disagree.

The same goes for `players()`. It builds a sorted list from `#nameByShirt` each time it is called. That costs O(n log n), and it is always correct.

Store a derived value only when the spec makes reads hot: many reads between each change, on large data. Then cache it, and clear the cache in the write path:

```ts
#sorted: string[] | null = null;

players(): string[] {
  this.#sorted ??= [...this.#nameByShirt]
    .sort(([a], [b]) => a - b)
    .map(([, name]) => name);
  return [...this.#sorted];
}
```

Add `this.#sorted = null` to `#assign` and `#unassign`, and the cache can never be stale. That works only because there are exactly two places that change the roster. A cache in a class with six write paths is a bug that waits for the seventh.

## Hand back copies

The `players()` above returns `[...this.#sorted]`, not `this.#sorted`. That spread is not decoration. Here is a roster that skips it:

```ts
class LeakyRoster {
  #names: string[] = [];

  add(name: string): boolean {
    if (this.#names.length >= 3) return false;
    this.#names.push(name);
    return true;
  }

  players(): string[] {
    return this.#names;
  }
}

const team = new LeakyRoster();
team.add("Kim");
team.players().push("Sam", "Lee", "Ana");
team.players().length; // 4
team.add("Bo"); // false
```

The field is private, but the method gave away a reference to it. The caller pushed three names past the size check, and the team now has four players on a team of three. `#` protects the name of the field, not the array it points to.

An array is passed by reference, so any method that returns internal state returns a door into it. Return a copy of arrays, maps and objects you own. The [essay on what equal means](/essays/what-equal-means) explains references and copies in full. Some specs ask for copies out loud. When a spec is silent, return copies anyway.

## When the next level arrives

You can't see level 3 while you write level 1. Don't guess at it. Do leave it room: fields named for what they mean, one place that writes, rules written down.

Many specs add a timestamp at a later level, for expiry or due dates. Pass the time in as a parameter, as in the [essay on time](/essays/time-is-an-input). It then fits in the write path like any other input.

When a level breaks your design, change the design. Move a field, split a map, add a helper. That is the skill the levels test, and a class with private state and one write path is the easiest kind to change.

## Where the questions use this

- [Shopping cart](/q/CRT) is the smallest build question. Write each method as a question with a cost before you type a field.
- [Parking garage](/q/PRK) grows over four levels on one class. Write the level 1 invariants as a comment, and check them again each time a level adds a method.
- [Inventory and orders](/q/INV) is strict about what happens when a call fails. Read each method for "throws" against "returns", and keep to it in every level.
- [Library checkout](/q/LIB) adds rules level by level. Find the one place each rule can break before you write the new method.
- [In-memory file system](/q/FSY) is the longest of these. It grows from a few lookups to much more state, so keep the invariant comment up to date at each level.

## To sum up

Start from the methods. Write each one as a question and say what it costs, and the fields follow. Make them `#` private, and write the invariants above them. Check input before any change: throw for a bug, return a result for a normal "no". Send every change through one or two private helpers, so a new rule is one line. Compute derived values, and cache them only when reads are hot, cleared in the write path. Return copies, never your own arrays.

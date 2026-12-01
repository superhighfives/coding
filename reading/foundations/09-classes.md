# Classes
**Skills:** classes
**In short:** The syntax for classes in TypeScript: fields, the constructor, methods, getters and private state.

A class bundles some state with the methods that are allowed to change it. Many questions in the bank are "build a class" problems, so it's worth having the syntax down cold. (How to *design* one, with good methods and safe state, is in the Interview-style track.)

## The parts

```ts
class Playlist {
  // Fields: the state each instance carries.
  #songs: string[] = [];          // # makes it truly private
  #current = 0;
  readonly name: string;          // public, but can't be reassigned

  // Runs once, when you call `new Playlist(...)`.
  constructor(name: string) {
    this.name = name;
  }

  // Methods: what callers can do.
  add(song: string): void {
    this.#songs.push(song);
  }

  next(): string | null {
    if (this.#songs.length === 0) return null;
    this.#current = (this.#current + 1) % this.#songs.length;
    return this.#songs[this.#current];
  }

  // A getter reads like a field: `playlist.size`, no brackets.
  get size(): number {
    return this.#songs.length;
  }
}

const p = new Playlist("Morning");
p.add("Intro");
p.size;       // 1
p.#songs;     // error: private
```

Inside the class, `this` is the instance. Every field and method is reached through it.

## Private: # or private?

TypeScript has two ways:

- `#songs` is a JavaScript private field. Nothing outside the class can read it, even at runtime.
- `private songs` is a TypeScript-only check. It's gone once the code runs.

Prefer `#` for new code. Either way, the goal is the same: callers go through your methods, so your methods can keep the state valid.

## Constructor shorthand

TypeScript lets you declare and assign a field in the constructor's parameter list:

```ts
class Point {
  constructor(readonly x: number, readonly y: number) {}
}
```

## Static members

`static` belongs to the class, not to each instance. Useful for factories and constants:

```ts
class Temperature {
  static fromFahrenheit(f: number) {
    return new Temperature((f - 32) * (5 / 9));
  }
  constructor(readonly celsius: number) {}
}
Temperature.fromFahrenheit(212).celsius; // 100
```

## Returning internal state safely

If a method returns an internal array or map, the caller can change it and break your class. Return a copy:

```ts
list(): string[] {
  return [...this.#songs];
}
```

## When to reach for it

When you have state that lives across several calls, and rules about how it may change. If there's no state, a plain function is simpler.

## Watch out for

- Passing a method as a callback loses `this`: `setTimeout(p.next, 100)` breaks. Use `setTimeout(() => p.next(), 100)`.
- Forgetting `this.` inside a method reads a variable from outside the class instead of the field.
- Initialize every field, in the field declaration or the constructor. TypeScript's `strict` mode checks this.

## Try it

Write a `Tally` class with `add(n: number)`, a `total` getter, and `average()` that returns `null` when nothing has been added.

<details>
<summary>One way to do it</summary>

```ts
class Tally {
  #sum = 0;
  #count = 0;

  add(n: number): void {
    this.#sum += n;
    this.#count += 1;
  }

  get total(): number {
    return this.#sum;
  }

  average(): number | null {
    return this.#count === 0 ? null : this.#sum / this.#count;
  }
}
```

We keep a running sum and count rather than every number, so each method is O(1) and uses constant space.

</details>

# Designing a class
**Skills:** classes
**In short:** Most "build" questions are a class that grows over several levels. Choose state that makes every method cheap, keep it private, and keep it valid.

The syntax of classes is in the Foundations track. This piece is about the design: what to store, how to keep it correct, and how to leave room for the next level, which you can't see yet.

## Start from the methods

Read the API in the prompt and, for each method, ask: "what do I need to look up to answer this quickly?" The answers tell you which fields to keep.

Say you're building a `Gradebook` with `addScore(student, score)`, `average(student)` and `topStudent()`:

- `average` needs each student's scores, or their running sum and count. So a `Map<string, { sum: number; count: number }>`.
- `topStudent` needs to compare averages. With few students, looping over the map is fine. If it's called constantly on huge data, you might keep more state.

Store what makes the common calls cheap. Don't store something you can work out quickly from what you already have, because then there are two copies to keep in step.

## Keep the state valid

An **invariant** is a rule that must always be true about your fields. "Every student in the map has `count >= 1`." "The `total` field always equals the sum of the items."

Write your invariants down as a comment. Then check every method that changes state keeps them true, including on the error paths. Private fields (`#`) are what make this possible: no one outside the class can break the rules behind your back.

```ts
class Wallet {
  // Invariant: #balance >= 0
  #balance = 0;

  withdraw(amount: number): boolean {
    if (amount <= 0 || amount > this.#balance) return false; // reject before changing anything
    this.#balance -= amount;
    return true;
  }
}
```

Check first, then change. A method that changes half the state and then fails leaves the object broken.

## Decide what bad input does

The prompt usually says: return `null`, return `false`, or throw. If it doesn't, pick one and be consistent across the class. Returning a value is easier for callers to handle. Throwing is right when the call should never have happened.

## Don't leak internals

If a method returns an array or map that's also your state, the caller can change it. Return a copy (`[...this.#items]`) or a new object.

## Leaving room for the next level

Build questions add a level at a time: expiry, then history, then undo. You can't see the next level, so don't guess at it. Do make the next change easy:

- One place that reads a record and one place that writes it. When expiry arrives, you change one function, not six.
- Name things by what they mean (`#accounts`), not how they're stored (`#map`).
- Small private helpers for repeated logic, once it's actually repeated.

When the new level arrives, it's fine to change your earlier design. Restructuring is the point of the exercise.

## Watch out for

- Doing O(n) work in a method called once per item. Ask how often each method runs.
- Two fields that must stay in step (an array and a map of the same items). Update both in every method, or drop one.
- Using a class for something with no state. A function is simpler.

## Try it

Sketch the fields (not the code) for a `RecentlyPlayed` class: `play(song)` records a play; `recent(n)` returns the last `n` distinct songs, newest first; `playCount(song)` returns how many times a song was played.

<details>
<summary>One way to design it</summary>

- `#counts: Map<string, number>` for `playCount` in O(1).
- `#order: Map<string, number>`, mapping each song to the time of its last play (a counter that goes up on each play), *or* use the fact that a `Map` keeps insertion order: on each play, `delete` the song and `set` it again, so it moves to the end. Then `recent(n)` reads the map's keys from the end.

The second option has one invariant to keep: the order map holds each song once, in order of last play. `play` keeps it by always deleting before setting.

</details>

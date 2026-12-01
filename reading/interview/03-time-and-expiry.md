# Time and expiry
**Skills:** time
**In short:** Pass the time in, store when things expire rather than how long they have left, and check lazily when they're read.

Lots of build questions add time at some level: entries that expire, rate limits, "in the last hour", history at a point in time. Time-based code is easy to get subtly wrong and hard to test, unless you follow a few habits.

## Pass the time in

Don't call `Date.now()` deep inside your methods. Take the current time as a parameter:

```ts
set(key: string, value: string, now: number, ttlMs?: number): void
get(key: string, now: number): string | null
```

Now tests are exact (`get("a", 1000)`), and nothing depends on how fast the machine is. In the bank, the prompts already do this: a `timestamp` argument on each call. Treat it as the clock.

## Store the deadline, not the duration

When something has a time to live, store when it expires:

```ts
const expiresAt = now + ttlMs;
```

Then "is it still alive?" is one comparison: `now < expiresAt`. If you stored the duration, you'd also need the start time, and every check would add them up.

Decide whether the boundary is in or out. Does something with `expiresAt = 1000` exist at `now = 1000`? Prompts usually say. Write it down, and use `<` or `<=` to match.

## Lazy expiry

You don't need a timer to delete expired things. Leave them in place, and treat them as gone when they're read:

```ts
// Sessions that log out after a period. #sessions maps token -> expiresAt.
isLoggedIn(token: string, now: number): boolean {
  const expiresAt = this.#sessions.get(token);
  if (expiresAt === undefined) return false;
  if (now >= expiresAt) {
    this.#sessions.delete(token);   // tidy up while we're here
    return false;
  }
  return true;
}
```

Every method that reads (`get`, `has`, `size`, listing keys) must apply the same check. Put it in one private helper so they can't disagree.

If memory matters, add a sweep that removes expired entries now and then, but the lazy check is still what makes reads correct.

## Windows of time

"How many requests in the last 60 seconds?" is a sliding window over time. Keep the timestamps in order (they usually arrive in order), and drop the old ones from the front whenever you look:

```ts
while (stamps.length && stamps[0] <= now - 60_000) stamps.shift();
```

(For long lists, use a head index instead of `shift`.)

## Values at a point in time

"What was the value at time t?" means keeping history: for each key, a list of `[time, value]` pairs in time order. Since they're sorted by time, finding "the last change at or before t" is a binary search.

## Watch out for

- Mixing seconds and milliseconds. Name variables with units (`ttlMs`, `windowSeconds`).
- Forgetting to apply expiry in one of the read paths, so `size` counts things `get` says are gone.
- Times that don't arrive in order. If the prompt allows it, you can't assume the front of the list is the oldest.
- Real dates (time zones, daylight saving) are a different, harder problem. Most questions use plain numbers. Keep it that way unless asked.

## Try it

Write a `Presence` class: `seen(user: string, now: number)` records activity, and `online(now: number): string[]` returns users seen in the last 5 minutes (300,000ms), alphabetically.

<details>
<summary>One way to do it</summary>

```ts
class Presence {
  static readonly WINDOW_MS = 300_000;
  #lastSeen = new Map<string, number>();

  seen(user: string, now: number): void {
    this.#lastSeen.set(user, now);
  }

  online(now: number): string[] {
    const out: string[] = [];
    for (const [user, at] of this.#lastSeen) {
      if (now - at < Presence.WINDOW_MS) out.push(user);
      else this.#lastSeen.delete(user); // lazy tidy-up
    }
    return out.sort();
  }
}
```

We only need each user's latest time, so a `Map` overwrites older ones. Deleting while iterating a `Map` with `for…of` is safe in JavaScript.

</details>

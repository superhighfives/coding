# Why your clock should be a parameter

**In short:** Code that reads the clock inside itself is hard to test and easy to get wrong. Pass the time in, and expiry, rate limits and "as of" lookups become plain arithmetic.
**Minutes:** 8
**Reading:** time-and-expiry, designing-a-class, classes, map-and-set
**Practice:** EXP, KVS, LDB, RTL, TSS
**Kind:** Build

## The short version

This essay is about code that depends on the time, and why the time should be a parameter. What you need to know:

- Don't call `Date.now()` inside the logic. Pass `now` in, so the same inputs always give the same answer, and tests need no fake clock.
- Store the deadline, `now + ttlMs`, not the duration. A TTL, or time to live, is how long something stays valid. Then "still valid?" is one comparison.
- Decide if the end time counts as valid, and write the choice down. `now < expiresAt` means the deadline itself is already expired.
- **Lazy expiry** checks an entry when someone reads it. A **sweep** removes old entries to save memory, but reads must still check.
- Watch the units. `Date.now()` counts milliseconds, and many headers and tokens count seconds.

```ts
function isFresh(fetchedAt: number, now: number): boolean {
  return now - fetchedAt < 60_000;
}

isFresh(1000, 1000); // true
isFresh(1000, 61000); // false
```

---

Imagine a function that decides whether a saved copy of a web page is still fresh. Here is a first try:

```ts
function isFresh(fetchedAt: number): boolean {
  return Date.now() - fetchedAt < 60_000;
}
```

It reads well, but it is hard to test. `Date.now()` returns the real time in milliseconds since 1 January 1970 UTC. That number changes every time you run the code. To test the function, you must fake the clock, replace a global, and put it back afterward. Every test has to do this.

The fix is one extra parameter:

```ts
function isFresh(fetchedAt: number, now: number): boolean {
  return now - fetchedAt < 60_000;
}
```

Now a test is just a call with fixed numbers. `isFresh(1000, 1000)` is `true`. `isFresh(1000, 61000)` is `false`. The same inputs always give the same answer, and no clock is needed.

## Pass the time in

The function no longer looks at the clock. The caller reads the clock once, at the edge of the program, and passes the number down. Some people call this injecting the clock. The idea is simple: the code that makes decisions gets the time as data.

You can also pass a function, `now: () => number`, when an object asks the time many times. Either works. A plain number is simpler, and it is what the practice questions use. [Expiring notes](/q/EXP) gives the caller a timestamp. [Rate limiter](/q/RTL) takes a timestamp on each call, so the same list of calls always gives the same results.

## Store the deadline, not the duration

Many things have a time to live, or TTL: how long they stay valid after they are set. A cache entry with a TTL of 10 seconds is an example.

You could store the TTL and the time the entry was set. Then every check must add them up. It is simpler to store the moment the entry stops being valid:

```ts
const expiresAt = now + ttlMs;
```

Now "is it still valid?" is one comparison. You do not need the start time again.

## A session that expires

Here is the smallest class that uses a deadline: one login session. It stores only the moment it stops being valid.

```ts
class Session {
  #expiresAt: number;

  constructor(now: number, ttlMs: number) {
    this.#expiresAt = now + ttlMs;
  }

  isValid(now: number): boolean {
    return now < this.#expiresAt;
  }
}
```

Trace a short run. The clock starts at 0:

| Call                  | `now` | `#expiresAt` | Result  |
| --------------------- | ----- | ------------ | ------- |
| `new Session(0, 10)`  | 0     | 10           | made    |
| `session.isValid(9)`  | 9     | 10           | `true`  |
| `session.isValid(10)` | 10    | 10           | `false` |

This shows the boundary. A session with a TTL of 10, made at time 0, is valid at 9 and gone at 10. The end time is exclusive: `now < expiresAt` means valid, so the moment of the deadline already counts as expired.

This is the usual mistake. Some people write `now <= expiresAt`, and the session lives one tick longer. Some specs count the end time as valid. Read the prompt or the spec, decide, and write the choice in a comment. Then use `<` or `<=` to match.

## Lazy expiry or sweeping

Now picture many things that expire: a [Map](/read/map-and-set) of sessions by id, or cached pages by URL. Expired entries have to go at some point, and there are two ways to do it.

**Lazy expiry** checks an entry only when someone reads it. If its deadline has passed, the read acts as if the entry is not there. Nothing runs on a timer. This is simple, and reads are always correct.

The cost is memory. Entries that nobody reads again stay in the map forever. So some code adds a **sweep**: a pass over every entry that removes the expired ones. Redis, the popular in-memory database, does both. It expires keys lazily when they're read, and it also samples keys in the background to clear out the rest.

A sweep is a time-based method like any other, so it takes `now` as a parameter too. A test can then sweep at a fixed time and check exactly what's left. And if you remove entries from a `Map` while you loop over it, JavaScript handles that safely.

A sweep doesn't replace the check on read. Between sweeps, an expired entry is still in the map. The sweep saves memory; the check keeps reads correct. The same goes for a count of entries or a list of keys: each one has to skip what has expired. Put the "is this still valid at `now`?" check in one place, so every method agrees on it.

## Keep the history

Sometimes the question is "what was the value at time t?" A cache throws away old values. An "as of" lookup needs them.

The fix is to store a list of changes for each key, in time order:

```ts
class VersionedStore {
  #history = new Map<string, [time: number, value: string][]>();

  set(key: string, value: string, now: number): void {
    const changes = this.#history.get(key) ?? [];
    changes.push([now, value]);
    this.#history.set(key, changes);
  }

  valueAt(key: string, t: number): string | null {
    let found: string | null = null;
    for (const [time, value] of this.#history.get(key) ?? []) {
      if (time > t) break;
      found = value;
    }
    return found;
  }
}
```

Trace one key. The value is set three times:

| Change | `time` | `value`   |
| ------ | ------ | --------- |
| 1      | 0      | `"red"`   |
| 2      | 5      | `"blue"`  |
| 3      | 9      | `"green"` |

| Call                    | Loop stops at   | Result    |
| ----------------------- | --------------- | --------- |
| `valueAt("color", 4)`   | time 5 (5 > 4)  | `"red"`   |
| `valueAt("color", 5)`   | time 9 (9 > 5)  | `"blue"`  |
| `valueAt("color", 100)` | end of list     | `"green"` |
| `valueAt("color", -1)`  | time 0 (0 > -1) | `null`    |

The loop works because the list is in time order. That is an invariant: a rule that must always be true. `set` keeps it true only if times never go backward. If the prompt allows late data, you must insert in order or use a different structure. For long lists, binary search finds the last change at or before `t` much faster than a loop.

## Designing the class

Each class above has the same shape. The state is private, with `#`. The methods are few and clear: `isValid`, `set`, `valueAt`. Callers cannot change the state behind the methods' backs, so the rules hold.

This is the design habit from [designing a class](/read/designing-a-class). Start from the methods. Ask what each one needs to answer fast. Then pick the fields. The [classes](/read/classes) reading covers the syntax: `#` for private fields, and `this` for reaching them.

Keep one path for reads and one for writes. Later levels of a practice question add a feature, such as history or a sweep. If expiry lives in one helper, you change one function when the rules change. [Key-value store](/q/KVS) grows this way, one level at a time, and [Time-series store](/q/TSS) adds history and range queries on the same idea. [Leaderboard](/q/LDB) uses time for "recent activity", and the same rule for the clock applies there.

## Where you already meet this

- **Cache headers.** `Cache-Control: max-age=60` is a duration in seconds. The browser receives it with the response and works out a deadline from the time the response arrived.
- **Cookies.** `Max-Age` is a number of seconds from now. `Expires` is an absolute date. The browser turns `Max-Age` into a deadline when it saves the cookie.
- **Session tokens.** A JSON Web Token has an `exp` claim. It is an absolute time, in seconds since 1 January 1970 UTC. The server compares it with its own clock.
- **SQL.** A query that calls `now()` reads the database clock inside the query. Passing the time as a parameter keeps the query repeatable in tests.

The most common bug across all of these is units. `Date.now()` counts milliseconds. `max-age` and `exp` count seconds. Put the unit in the name, such as `ttlMs` or `maxAgeSeconds`, and convert in one place.

## To sum up

Time is an input, like any other number a function needs. Pass it in, and the code becomes deterministic. Store deadlines, not durations, and decide whether the end time is included. Check expiry when you read, and sweep only to save memory. Keep history if someone may ask about the past.

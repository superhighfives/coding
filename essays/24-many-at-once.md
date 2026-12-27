# Many at once, but not too many

**In short:** Async code lets you start many jobs before any of them finishes. The craft is in three choices: how many run at once, what order the results come back in, and what happens when one fails.
**Minutes:** 9
**Reading:** promises-and-async, the-event-loop
**Practice:** DFL, POL, WEB, CSV, RTR
**Kind:** Build

## The short version

Async code lets you start many jobs before any of them finishes, and you must choose how many to start at once. What you need to know:

- A promise starts its work when you create it, not when you `await` it. An `await` inside a loop makes each job wait for the last one.
- `Promise.all` runs the jobs together and keeps results in input order. It rejects on the first failure, and the other jobs keep running.
- `Promise.allSettled` never rejects. It gives one record for each job, so the good answers survive one failure.
- Start everything at once, and rate limits, open connections and memory break. Set a **concurrency** cap: at most N jobs run at any moment.
- One thread runs your code. Concurrency helps only with work that waits, such as network requests.

```ts
const results = await Promise.all(cities.map((city) => fetchWeather(city)));
// Oslo 300ms, Lima 100ms, Pune 200ms: done in 300ms, not 600ms
// results stay in input order: Oslo, Lima, Pune
```

```ts
const settled = await Promise.allSettled(
  cities.map((city) => fetchWeather(city)),
);
// Lima fails, but Oslo and Pune still come back as "fulfilled"
```

---

A weather page shows ten cities. Each city needs one request, and each request takes a few hundred milliseconds. Write the obvious loop, and the page takes three seconds to load. Change two lines, and it takes a third of a second.

Now make it ten thousand cities. The same two lines send ten thousand requests at once, and the server starts to say no. The fast version and the broken version are the same code. Only the size of the list changed. Async work is hard not because of the syntax, but because you must decide how much to start, and when.

## One at a time

Here is the obvious loop. `fetchWeather` returns a promise, and `await` pauses until it settles:

```ts
const results: string[] = [];
for (const city of cities) {
  results.push(await fetchWeather(city));
}
```

Each request starts only after the last one finishes. Suppose Oslo takes 300ms, Lima 100ms and Pune 200ms. Trace it:

| Time  | Event                    | Running |
| ----- | ------------------------ | ------- |
| 0ms   | start Oslo               | Oslo    |
| 300ms | Oslo done, start Lima    | Lima    |
| 400ms | Lima done, start Pune    | Pune    |
| 600ms | Pune done, loop finishes | none    |

The total is the sum: 600ms, mostly spent waiting on a network that could have answered all three at once.

Sometimes one at a time is right. If Lima needs a value from the Oslo answer, Lima must wait. When many jobs need each other's results, the needs form a graph, as in [the essay on graphs](/essays/everything-is-a-graph). But these three cities do not need each other. The loop makes them wait for no reason.

## All at once

A promise starts its work when you create it, not when you `await` it. So create all of them first, then wait for all of them:

```ts
const results = await Promise.all(cities.map((city) => fetchWeather(city)));
```

`map` calls `fetchWeather` three times with no pause, so all three requests are in flight. `Promise.all` resolves when every one of them has resolved.

| Time  | Event                             | Running          |
| ----- | --------------------------------- | ---------------- |
| 0ms   | start Oslo, Lima, Pune            | Oslo, Lima, Pune |
| 100ms | Lima done                         | Oslo, Pune       |
| 200ms | Pune done                         | Oslo             |
| 300ms | Oslo done, `Promise.all` resolves | none             |

The total is the slowest one: 300ms. The loop pays for every city. `Promise.all` pays for the slowest only.

Look at the order in which the cities finished: Lima, then Pune, then Oslo. Now look at `results`:

```ts
["Oslo: sunny", "Lima: sunny", "Pune: sunny"];
```

That is the input order, not the finish order. `Promise.all` keeps a slot for each promise, and puts each value in its own slot. So `results[i]` always belongs to `cities[i]`. If you push each answer into an array as it arrives instead, you get the finish order, which changes from run to run.

## When one fails

Now Lima has no data, and its request rejects at 100ms. `Promise.all` rejects as soon as any one input rejects:

| Time  | Event                  | `Promise.all`             |
| ----- | ---------------------- | ------------------------- |
| 0ms   | start Oslo, Lima, Pune | pending                   |
| 100ms | Lima rejects           | rejects: no data for Lima |
| 200ms | Pune done              | (already rejected)        |
| 300ms | Oslo done              | (already rejected)        |

Two things surprise people. First, you lose the two good answers; your `catch` gets only Lima's error. Second, Oslo and Pune do not stop. A rejected `Promise.all` cancels nothing. The other requests run to the end, and their results go nowhere.

That is right when the parts are useless without each other, such as a checkout that needs both the cart and the prices. But one missing city should not blank the whole weather page. Use `Promise.allSettled`:

```ts
const settled = await Promise.allSettled(
  cities.map((city) => fetchWeather(city)),
);

for (const [i, result] of settled.entries()) {
  if (result.status === "fulfilled") console.log(result.value);
  else console.log(`${cities[i]} failed: ${result.reason.message}`);
}
// Oslo: sunny
// Lima failed: no data for Lima
// Pune: sunny
```

`allSettled` never rejects. It waits for every input and gives one record for each, in input order: `"fulfilled"` with a `value`, or `"rejected"` with a `reason`. TypeScript narrows on `status`, so you can read `value` only after the check.

So failure is a product decision. If one error makes the whole job worthless, use `all`. If each part is useful alone, use `allSettled` and show what you have.

## Why "start everything" breaks

`Promise.all` has no limit. Hand it ten thousand promises, and ten thousand jobs run at once. Three things break:

- **Rate limits.** You send a batch of emails through a provider's API, which allows a few requests at a time for each key. Past that, it answers with status 429, "too many requests", and most of the batch fails.
- **Sockets and files.** Each open request holds a network connection, and each photo you resize holds a file handle. The operating system limits both, and the errors you get look nothing like the real cause.
- **Memory.** Resize five thousand photos at once, and five thousand photos sit in memory together.

The [reading on promises](/read/promises-and-async) warns about this in one line. The fix is a middle point between one and everything.

## A cap on how many run

Pick a number, the **concurrency**, such as 2 or 8. At most that many jobs run at any moment. When one finishes, the next one starts straight away.

One clear way to think of it: picture N workers and one shared to-do list. Each worker takes the next job off the list, does it, then comes back for another. When a worker finds the list empty, it stops. With N workers, no more than N jobs can run, and no worker sits idle while work is left.

Note one change from the code above. `cities.map(fetchWeather)` starts every request at once, because calling the function starts the work. A list you mean to cap must hold jobs that have not started yet, such as functions that start the work when called.

Here is a folder of six photos, with a cap of 2. Each photo takes a different time to resize:

| Photo | a     | b     | c     | d     | e     | f     |
| ----- | ----- | ----- | ----- | ----- | ----- | ----- |
| Time  | 400ms | 100ms | 300ms | 200ms | 100ms | 200ms |

Trace two workers:

| Time  | Event                                              | Running |
| ----- | -------------------------------------------------- | ------- |
| 0ms   | worker 1 takes a, worker 2 takes b                 | a, b    |
| 100ms | b done, worker 2 takes c                           | a, c    |
| 400ms | a done, worker 1 takes d; c done, worker 2 takes e | d, e    |
| 500ms | e done, worker 2 takes f                           | d, f    |
| 600ms | d done, list is empty, worker 1 stops              | f       |
| 700ms | f done, worker 2 stops                             | none    |

The total is 700ms. One at a time would take 1,300ms, the sum. All at once would take 400ms, but with six photos in memory. The cap gives most of the speed, with a known ceiling on load.

Notice what happened at 100ms. Photo b finished early, and worker 2 went straight on to c without waiting for a. Compare a common first try: split the list into groups of two, and `Promise.all` each group in turn. The groups take 400, then 300, then 200: 900ms. Each group waits for its slowest photo while the other slot sits empty. Workers keep every slot busy.

## Stop work no one needs

A page loads avatars for a list of users. Halfway through, the user goes to another page. The requests are still running, and their answers will go nowhere.

An `AbortController` lets you cancel. It has a `signal`, which you pass to each request, and an `abort` method, which tells every holder of that signal to stop:

```ts
const controller = new AbortController();

const avatars = Promise.all(
  userIds.map((id) =>
    fetch(`/api/avatars/${encodeURIComponent(id)}`, {
      signal: controller.signal,
    }),
  ),
);

// The user leaves the page:
controller.abort();
```

One signal can go to many requests, so one call cancels the whole batch. Each aborted `fetch` rejects with an error named `AbortError`, so `avatars` rejects too. Catch that error and ignore it.

The controller is a handle you keep to cancel later, like the timer id in [the essay on closures](/essays/what-a-closure-remembers). In React, call `abort` in the cleanup of the effect that started the requests, as [the essay on effects](/essays/effects-are-for-syncing) describes. And since a rejected `Promise.all` stops nothing, a signal is also how one failure can tell the other jobs to stop.

## "At once" means waiting at once

JavaScript runs your code on one thread. It never runs two of your functions at the same moment. So how do three requests run at once?

They don't run. They wait. The network does the work somewhere else, and your thread is free until an answer comes back. As [the event loop](/read/the-event-loop) explains, each answer then queues a callback, and those callbacks run one after another.

This has a sharp limit. Concurrency helps only with work that waits. Work that computes, such as resizing a photo in plain JavaScript, holds the thread the whole time:

```ts
const started = Date.now();
setTimeout(() => console.log(`timer ran after ${Date.now() - started}ms`), 10);

// Busy work for half a second, with no await
while (Date.now() - started < 500) {}
// logs "timer ran after 500ms" (or a few ms more)
```

The timer asked for 10ms and waited about 500ms, because nothing can interrupt running code. Ten CPU-heavy jobs in `Promise.all` still run one after another, and the page freezes meanwhile. For real parallel work, move it to a Web Worker or a worker thread.

## Practice

[DFL](/q/DFL) is a warm-up about doing less work for each file, which is worth getting right before you do it at once. [POL](/q/POL) is the center of this essay: build the cap yourself, then add the problems real systems bring. [WEB](/q/WEB) is harder, because the list of work grows while you work. [CSV](/q/CSV) turns the idea around: the data arrives in pieces, and you deal with each piece as it lands. [RTR](/q/RTR) has async steps that must run in a strict order, each one around the next.

Before you write code for any of them, settle the three choices: how many run at once, what order the results need, and what the others do when one fails. The code gets much shorter once those are clear.

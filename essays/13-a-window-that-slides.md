# A window that slides

**In short:** Many questions ask about a stretch of the input: the last seven days, the longest run that fits, the views in the last five minutes. Keep a running answer for the stretch, and update it as one item enters and one leaves, instead of adding it all up again each time.
**Minutes:** 9
**Reading:** sliding-window, map-and-set
**Practice:** SUM, STR, LUS, RTL
**Kind:** Classic

## The short version

A sliding window keeps a running answer for a stretch of the input, instead of adding up the stretch again each time. What you need to know:

- A **prefix sum** is a list of running totals with a 0 at the front. The total of any range is then one subtraction.
- In a window of fixed size, each step adds the item that enters and subtracts the item that leaves.
- In a window that grows and shrinks, `right` adds an item on every step. `left` removes items while the rule is broken.
- Pick state you can update in O(1) when an item enters or leaves: a sum, a count Map, a Set, or a queue of times.
- Each item enters once and leaves at most once, so the loop inside a loop is still O(n).

```ts
// Rain for five days: [4, 0, 7, 2, 5]
const prefix = [0, 4, 4, 11, 13, 18];
prefix[4] - prefix[1]; // 9, the rain on days 2 to 4
```

```ts
for (let right = 0; right < minutes.length; right++) {
  total += minutes[right];
  while (total > limit) {
    total -= minutes[left];
    left++;
  }
  best = Math.max(best, right - left + 1);
} // longestUnder([25, 10, 30, 15, 5, 40], 60) gives 4
```

---

Picture a weather dashboard. It shows a line for the average temperature over the last seven days, and it draws one point for each day of the year.

The first version is easy. For each day, add up the seven days that end there and divide by seven. Now make it a 30-day average over ten years of hourly readings. Each point adds up 720 numbers, for about 87,000 points. Two windows next to each other share all but two items, so almost all of that work is repeated.

This essay is about that one observation. Keep a running answer for the range. When the range moves, update it with the item that came in and the item that went out.

## Running totals first

The simplest form needs no window at all. Walk the array once and carry the total so far. You saw this shape in [how to start](/essays/how-to-start): one value carried through one loop.

A list of those totals has a useful property. Put a 0 at the front, and you get a **prefix sum**: entry `i` is the total of everything before position `i`. Here is the rain each day for five days:

| Day             | 1   | 2   | 3   | 4   | 5   |      |
| --------------- | --- | --- | --- | --- | --- | ---- |
| Rain (mm)       | 4   | 0   | 7   | 2   | 5   |      |
| Prefix (before) | 0   | 4   | 4   | 11  | 13  | → 18 |

The last column is the total after day 5, so the prefix list is `[0, 4, 4, 11, 13, 18]`. How much rain fell on days 2 to 4? Take the total after day 4 and subtract the total before day 2: `13 - 4 = 9`. Check it by hand: `0 + 7 + 2 = 9`.

Any range is now one subtraction. You pay once to build the list, and every range after that is O(1). A sliding window is the same idea with less to store: you keep only the total for the range you care about now.

## A window of fixed size

Back to the seven-day average. The window always holds the same number of days. Each step, today enters on the right and the oldest day leaves on the left:

```ts
function movingAverage(temps: number[], days: number): number[] {
  const averages: number[] = [];
  let sum = 0;
  for (let i = 0; i < temps.length; i++) {
    sum += temps[i]; // today enters
    if (i >= days) sum -= temps[i - days]; // the oldest day leaves
    if (i >= days - 1) averages.push(sum / days);
  }
  return averages;
}
```

Trace `movingAverage([18, 21, 24, 27, 15], 3)`:

| `i` | Enters | Leaves | `sum` | Pushed |
| --- | ------ | ------ | ----- | ------ |
| 0   | 18     |        | 18    |        |
| 1   | 21     |        | 39    |        |
| 2   | 24     |        | 63    | 21     |
| 3   | 27     | 18     | 72    | 24     |
| 4   | 15     | 21     | 66    | 22     |

The result is `[21, 24, 22]`. The first two rows fill the window. After that, each row does one addition and one subtraction, whatever the size of the window. A 30-day average costs the same per step as a 3-day one.

The two `if` lines hold all the bugs. Is it `i >= days` or `i > days`? Trace three rows by hand instead of guessing. A stock chart's 50-day moving average is this loop with `days` set to 50.

## A window that grows and shrinks

Some questions don't fix the size. They fix a rule, and ask for the longest or shortest stretch that obeys it.

Say you have a playlist of song lengths in minutes. You want the longest run of songs in a row that lasts 60 minutes or less. The window needs two indexes now. `right` moves forward on every step and adds a song. When the total breaks the rule, `left` moves forward and removes songs until the rule holds again:

```ts
function longestUnder(minutes: number[], limit: number): number {
  let left = 0;
  let total = 0;
  let best = 0;
  for (let right = 0; right < minutes.length; right++) {
    total += minutes[right];
    while (total > limit) {
      total -= minutes[left];
      left++;
    }
    best = Math.max(best, right - left + 1);
  }
  return best;
}
```

Trace `longestUnder([25, 10, 30, 15, 5, 40], 60)`:

| `right` | Song | `total` after adding | Removed | `left` | Length | `best` |
| ------- | ---- | -------------------- | ------- | ------ | ------ | ------ |
| 0       | 25   | 25                   |         | 0      | 1      | 1      |
| 1       | 10   | 35                   |         | 0      | 2      | 2      |
| 2       | 30   | 65                   | 25      | 1      | 2      | 2      |
| 3       | 15   | 55                   |         | 1      | 3      | 3      |
| 4       | 5    | 60                   |         | 1      | 4      | 4      |
| 5       | 40   | 100                  | 10, 30  | 3      | 3      | 4      |

The answer is 4: the songs of 10, 30, 15 and 5 minutes. At row 5, two songs leave before the window is valid again.

The record goes after the `while` loop, because "longest valid" only counts a window once it is valid again. Other questions need the record somewhere else. Trace a small example and decide where the line goes before you write it.

This only works because song lengths are positive. Adding a song can only raise the total, and removing one can only lower it. So once the window breaks the rule, growing it never fixes it. With negative numbers that is false, and the window can't decide when to shrink. Prefix sums are the usual way out.

## What the window carries

The sum is the simplest state. The real question for any window is: when an item enters or leaves, can I update the state in O(1)?

Change the rule. You want the longest run of songs by at most two different artists. A sum can't tell you how many artists are in the window. A [count Map](/read/map-and-set) can:

```ts
function longestWithTwoArtists(artists: string[]): number {
  const counts = new Map<string, number>();
  let left = 0;
  let best = 0;
  for (let right = 0; right < artists.length; right++) {
    counts.set(artists[right], (counts.get(artists[right]) ?? 0) + 1);
    while (counts.size > 2) {
      const leaving = artists[left];
      const count = counts.get(leaving)! - 1;
      if (count === 0) counts.delete(leaving);
      else counts.set(leaving, count);
      left++;
    }
    best = Math.max(best, right - left + 1);
  }
  return best;
}
```

For `["Ana", "Bo", "Ana", "Cy", "Cy", "Bo"]` it returns 3. The skeleton is the same as the playlist loop. Only the state changed.

The important line is `counts.delete(leaving)`. An artist left in the map with a count of 0 still counts in `counts.size`, and the window shrinks too far. This is the same tally from [the essay on Maps](/essays/the-map-habit), with one new step: take away as well as add.

Sometimes you only need to know whether an item is in the window, not how many times. Then a `Set` is enough. A shuffle that never repeats a song from the last 10 plays is a fixed window of 10, with a `Set` for the fast "was this played recently?" check.

## A window over time

So far the window held a number of items. A window can also hold a span of time: the page views in the last five minutes, for a live counter on a dashboard.

The edges move differently here. A view enters when it happens. It leaves when the clock passes five minutes after it, even if nothing new happens. So the window can shrink while no new item arrives at all.

That changes what the window carries. A running sum is not enough, because you must know when each view leaves. You need the times themselves, oldest first, so the next one to leave is always at the front. When someone asks for the count, the oldest views leave first, and you stop at the first one still inside.

Two details decide whether the count is right. The first is the clock. Pass `now` in, for the reasons in [the essay on time](/essays/time-is-an-input), so a test can ask "how many at 300,000 ms?" and get the same answer every time. The second is the edge. Is a view exactly five minutes old still in the window? Either answer is fine. Pick one, write it in a comment, and trace that exact moment by hand.

A queue is the natural shape here: in at the back, out at the front. [Last in, first out](/essays/last-in-first-out) explains why `shift()` on a large array is slow, and what to do instead.

## What it costs

The growing windows each have a loop inside a loop. That looks like O(n²). It isn't.

Count the work the way [counting the work](/essays/counting-the-work) does: per item, not per loop. Each item enters the window once, when `right` reaches it. Each item leaves at most once, when `left` passes it. Neither index ever moves back. So the total work across the whole run is at most 2n steps, which is O(n).

If an index can move backward, or an item can enter twice, that argument fails, and the code is usually wrong too. Memory depends on the state: O(1) for a sum, more for a Map or a queue.

## In the practice questions

[Running totals](/q/SUM) is the warm-up: carry one value through one loop. [Best stretch](/q/STR) has a fixed window and a growing one. [Longest unique substring](/q/LUS) asks what state a window over a string needs, and the "abba" example in it rewards a careful trace. [Rate limiter](/q/RTL) moves a window over time, and its later levels ask what to keep when the rules change.

## To sum up

When a question asks about a stretch of the input, don't recompute the stretch. Keep a running answer and update it at the edges. Fix the size if the question fixes it. Otherwise grow on the right and shrink on the left while the rule is broken. Choose state you can update in O(1) when an item enters or leaves: a sum, a count Map, a Set, or a queue of timestamps. Each item enters once and leaves once, so the whole pass is O(n).

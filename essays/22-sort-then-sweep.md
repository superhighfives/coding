# Sort by start, then sweep

**In short:** Bookings, shifts, alerts and TV schedules are all intervals, and most questions about them have the same shape. Sort by start time, then make one pass that carries a small amount of state. The hard part is to choose that state and to decide what happens when two times are equal.
**Minutes:** 9
**Reading:** intervals, sorting, heaps
**Practice:** MRG, MTG, CAL, HTL
**Kind:** Classic

## The short version

Most questions about intervals, like bookings, shifts and TV shows, have one shape: sort by start time, then make one pass. What you need to know:

- An interval is a start and an end. Decide first if it is **half-open** (the end is not in it) or **closed** (the end is in it). That decides every `<` and `<=`.
- Two intervals overlap when each one starts before the other one ends.
- After you sort by start, carry a small amount of state through one pass: the latest end so far, a running count, or a heap of end times.
- When two events have the same time, the comparator decides the answer. Write that rule down and trace it by hand.
- The sort costs O(n log n) and the pass costs O(n). Checking every pair costs O(n²).

```ts
function overlaps(a: Show, b: Show): boolean {
  return a.start < b.end && b.start < a.end;
}
// Film [1200, 1320) and Late [1320, 1380): false, they only touch
```

```ts
// At the same minute, badge-ins go first: both people are inside then.
events.sort((a, b) => a.time - b.time || b.change - a.change);
// flip it, and the count can miss the limit
```

---

A TV recorder has one tuner. Someone sets it to record five shows tonight, in no special order. Which shows will it miss, because the tuner is busy with another show when they start?

The first version compares each show with every other show. For a season of programs on fifty channels, that is millions of pairs, and most of them can never clash.

Sort the shows by start time first. Now shows that can clash are near each other, and one pass is enough. This essay is about that move, and the decisions that make it correct.

## What an interval is

An interval is a start and an end:

```ts
type Show = { title: string; start: number; end: number };
```

Times here are minutes since midnight, so 1200 is 20:00. Plain numbers are easy to compare and test. If the code needs "now", pass it in, as [the essay on time](/essays/time-is-an-input) explains.

Before you write any comparison, decide what the end means. There are two choices:

- **Half-open, `[start, end)`:** the start is in the interval and the end is not. A show from 19:00 to 20:00 and a show from 20:00 to 21:00 do not share a minute. This is the usual choice for times, because back-to-back things fit together.
- **Closed, `[start, end]`:** both ends are in the interval. A badge-in at 9:00 and a badge-out at 10:00 means the person was in the building at 10:00 too.

The choice decides what "touching" means. Half-open intervals that touch do not overlap. Closed intervals that touch share one point, so they do. Every `<` and `<=` in your code follows from this decision. Make it once and write it in a comment next to the type.

## When two intervals overlap

For half-open intervals, the test is one line:

```ts
function overlaps(a: Show, b: Show): boolean {
  return a.start < b.end && b.start < a.end;
}
```

Each interval starts before the other one ends. To see why that is enough, look at the opposite. Two intervals do not overlap only when one is completely before the other: `a.end <= b.start`, or `b.end <= a.start`. There is no third way to be apart. Flip both parts of that test and you get the line above.

So the one test covers partial overlap on either side, one interval inside the other, and two equal intervals. For closed intervals, change both `<` to `<=`, because touching now counts.

Check the edge by hand. Film runs `[1200, 1320)` and Late runs `[1320, 1380)`. `1200 < 1380` is true, but `1320 < 1320` is false, so they don't overlap.

## Sort, then carry the latest end

Back to the recorder. Sort the shows by start, walk them in order, and carry one number: the latest end so far. A show clashes with an earlier show exactly when it starts before that number:

```ts
function clashingShows(shows: readonly Show[]): string[] {
  const sorted = shows.toSorted((a, b) => a.start - b.start);
  const clashing: string[] = [];
  let latestEnd = Number.NEGATIVE_INFINITY;
  for (const show of sorted) {
    if (show.start < latestEnd) clashing.push(show.title);
    latestEnd = Math.max(latestEnd, show.end);
  }
  return clashing;
}
```

Why is one number enough? Every earlier show started at or before this one, because the list is sorted. So half of the overlap test, "the earlier show starts before this one ends", is already true. Only the other half is left: does this show start before the earlier one ends? To answer that for all earlier shows at once, you only need the latest of their ends.

Trace it with five shows, after the sort:

| Show    | Start | End  | `start < latestEnd`? | `latestEnd` after |
| ------- | ----- | ---- | -------------------- | ----------------- |
| News    | 1140  | 1200 | no (−∞)              | 1200              |
| Film    | 1200  | 1320 | no (1200 < 1200)     | 1320              |
| Cartoon | 1230  | 1260 | yes                  | 1320              |
| Quiz    | 1290  | 1350 | yes                  | 1350              |
| Late    | 1350  | 1410 | no (1350 < 1350)     | 1410              |

The result is `["Cartoon", "Quiz"]`. Look at the Quiz row. The show just before it is Cartoon, which ends at 1260, so a check against the previous show only would miss the clash. But Film is on until 1320, and `Math.max` kept its end.

`toSorted` leaves the caller's array alone, and the comparator stops the default sort from comparing numbers as strings. The [sorting reading](/read/sorting) lists both traps.

The same carried number helps with other questions, such as the longest stretch a shop is staffed, given shifts that overlap. What you do at each step changes, but the skeleton stays the same.

## Turn intervals into events

Some questions are about how many intervals are active at a time, not about which ones clash. For those, split each interval into two events: +1 at its start and −1 at its end. Sort the events by time and keep a running count.

Here is a building with a fire limit. Each visit is a closed interval of minutes, because a person who badges out at 10:00 is still inside during minute 10:00. The question is: when does the building first reach the limit?

```ts
type Visit = { badgeIn: number; badgeOut: number };
type BadgeEvent = { time: number; change: 1 | -1 };

function firstTimeAtLimit(
  visits: readonly Visit[],
  limit: number,
): number | null {
  const events: BadgeEvent[] = visits.flatMap((v): BadgeEvent[] => [
    { time: v.badgeIn, change: 1 },
    { time: v.badgeOut, change: -1 },
  ]);
  // At the same minute, badge-ins go first: both people are inside then.
  events.sort((a, b) => a.time - b.time || b.change - a.change);
  let inside = 0;
  for (const { time, change } of events) {
    inside += change;
    if (inside >= limit) return time;
  }
  return null;
}
```

The comparator is where the decision lives. When two events have the same time, `a.time - b.time` is 0, and `||` moves to the second rule. That is the same pattern as in [the essay on ties](/essays/sorting-is-about-ties). Here, `b.change - a.change` puts +1 before −1.

Trace it with a limit of 4 and these visits: 9:00 to 10:00, 9:30 to 10:20, 10:00 to 11:00, and 10:00 to 10:10.

| Step | Ins first | `inside`       | Outs first | `inside`          |
| ---- | --------- | -------------- | ---------- | ----------------- |
| 1    | 540 in    | 1              | 540 in     | 1                 |
| 2    | 570 in    | 2              | 570 in     | 2                 |
| 3    | 600 in    | 3              | 600 out    | 1                 |
| 4    | 600 in    | 4, returns 600 | 600 in     | 2                 |
| 5    |           |                | 600 in     | 3                 |
| 6    |           |                | 610 out    | 2                 |
| 7    |           |                | 620 out    | 1                 |
| 8    |           |                | 660 out    | 0, returns `null` |

With badge-ins first, the function returns 600. Four people are inside at 10:00, so that is correct under the closed rule. Flip the comparator, and the person who leaves at 10:00 goes before the two who arrive. The count never gets past 3, and the function returns `null`.

Both orders are valid code. Only one matches the rule you chose. For half-open intervals the order flips, because an interval that ends at a time has gone before another starts at that time. The tie rule is the representation decision, written as a comparator. That is the whole trick, so trace the equal-time rows by hand.

The total time a server was down, given alerts that overlap, is another sweep of this kind. Walk the events and add up the time while the count is above zero.

## When you need the earliest end

Sometimes one number is not enough. A parking lot has 40 spaces, and each car tells the gate when it will leave. A car arrives when the lot is full. How long must it wait?

The answer is the earliest departure among the parked cars. That set changes with each arrival and departure, so a sorted array would need an insert in the middle each time.

A min-heap fits this. It gives the smallest end time in O(1), and adds or removes one in O(log n). JavaScript has no built-in heap, and the [heaps reading](/read/heaps) shows how to write one. The sweep stays the same. Only the state is bigger.

## Checking one new interval

Some questions don't sweep at all. A schedule is already sorted with no overlaps, and you need to check if one new show fits. Use binary search to find where the new show's start goes in the sorted list. Only the show just before that place and the show just after it can overlap the new one, because the shows don't overlap each other. The search is O(log n), and [halving the search](/essays/halving-the-search) explains how to get its edges right. Inserting into an array is still O(n), but the check is fast.

## What it costs

The sort costs O(n log n). The sweep visits each interval, or each of its two events, once, so it costs O(n). The sort is the larger term, so the total is O(n log n).

Checking every pair is O(n²): for a thousand intervals, about 500,000 pairs against about 10,000 steps.

## In the practice questions

[Merge intervals](/q/MRG) uses closed intervals, so read its examples for what touching means before you write a comparison. [Meeting rooms](/q/MTG) states its own rule at equal times, and its second level is where a heap earns its place. [Calendar scheduler](/q/CAL) and [Hotel booking](/q/HTL) are build questions with several levels. One uses minutes and the other uses date strings, so check that your comparisons work on both kinds of value.

## To sum up

Decide first if your intervals are half-open or closed, because that decides every `<` and `<=`. Two intervals overlap when each starts before the other ends. Sort by start, then walk once and carry the smallest state that answers the question: the latest end, a running count of events, or a heap of end times. When two events have the same time, the comparator decides the answer, so write that rule down and trace it. The sort is O(n log n), and the pass after it is O(n).

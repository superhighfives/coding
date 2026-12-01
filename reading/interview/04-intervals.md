# Intervals
**Skills:** intervals
**In short:** Ranges with a start and an end. Sort them by start, and most interval problems become a single pass.

Meetings, bookings, ranges of IP addresses, a video's buffered sections: they're all intervals. The questions about them repeat: do these overlap, what's covered, where are the gaps, how many at once?

## Representing one

```ts
type Interval = [start: number, end: number];
```

Before anything else, settle what the end means:

- **Half-open** `[start, end)`: the end is not included. A 9:00–10:00 meeting and a 10:00–11:00 meeting don't overlap. This is the usual choice for times, because back-to-back things fit together.
- **Closed** `[start, end]`: the end is included. `[1, 3]` and `[3, 5]` share the point 3.

The prompt usually says. It changes `<` versus `<=` everywhere, so decide once.

## Do two overlap?

Two half-open intervals overlap if each one starts before the other ends:

```ts
function overlaps([a1, a2]: Interval, [b1, b2]: Interval): boolean {
  return a1 < b2 && b1 < a2;
}
```

It's easier to think about the opposite. They *don't* overlap if one ends before the other starts: `a2 <= b1 || b2 <= a1`. Flip that and you get the line above.

## Sort first

Sorting by start puts intervals that might touch next to each other. Then you only ever need to compare each one with the last one you looked at, instead of with every other interval. That turns O(n²) into O(n log n) for the sort plus O(n) for the pass.

```ts
const sorted = intervals.toSorted((a, b) => a[0] - b[0]);
```

## The sweep

For "how many at once?", split every interval into two events: +1 at its start and −1 at its end. Sort the events by time, and walk them keeping a running count:

```ts
function maxAtOnce(intervals: Interval[]): number {
  const events: [time: number, change: number][] = [];
  for (const [s, e] of intervals) events.push([s, 1], [e, -1]);
  // At the same time, ends (-1) before starts (+1), for half-open intervals.
  events.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let now = 0;
  let best = 0;
  for (const [, change] of events) {
    now += change;
    best = Math.max(best, now);
  }
  return best;
}
```

The tie-break matters. If one meeting ends at 10:00 and another starts at 10:00, handling the end first means they never count as overlapping.

## When to reach for it

- The input is pairs of numbers or times.
- The question mentions overlap, conflict, booking, coverage, free time or "at the same time".

## Watch out for

- Intervals given as `[end, start]` or unsorted. Don't assume the input order.
- Mixing half-open and closed rules in different places.
- Changing the input when you sort. Use `toSorted` or copy first.
- With many queries ("is this slot free?") against intervals that change, a sorted list plus binary search can beat a scan.

## Try it

Write `coveredAt(intervals: Interval[], t: number): number`: how many half-open intervals contain the time `t`?

<details>
<summary>One way to do it</summary>

```ts
function coveredAt(intervals: Interval[], t: number): number {
  return intervals.filter(([start, end]) => start <= t && t < end).length;
}
```

Half-open means the start is included and the end isn't: `start <= t < end`. One pass, O(n). For many queries against the same intervals, sort the starts and ends separately and binary search each: the answer is (starts ≤ t) minus (ends ≤ t).

</details>

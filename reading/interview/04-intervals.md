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

For "how many at once?", turn each interval into two events: +1 at its start and −1 at its end. Sort the events by time, then walk them in order and keep a running count. The count after each event is how many intervals are open at that moment.

Trace three half-open meetings, `[9, 11)`, `[10, 12)` and `[11, 13)`:

| Time | Event              | Count after |
| ---- | ------------------ | ----------- |
| 9    | `[9, 11)` starts   | 1           |
| 10   | `[10, 12)` starts  | 2           |
| 11   | `[9, 11)` ends     | 1           |
| 11   | `[11, 13)` starts  | 2           |
| 12   | `[10, 12)` ends    | 1           |
| 13   | `[11, 13)` ends    | 0           |

The tie at 11 is the part to get right. With half-open intervals, the meeting that ends at 11 is over before the one that starts at 11 begins, so its end goes first. Put the start first, and the count reads 3 for a moment that never happens. Closed intervals need the opposite order. Either way, write the rule into the sort's comparator, as a second key after the time.

The sort is O(n log n) and the walk is O(n). What you keep during the walk depends on the question, such as the first time the count passes a limit, or the stretches where it is zero.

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

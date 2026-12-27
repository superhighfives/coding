# There's a state machine in every status field

**In short:** When something has a status, it has a short list of states and a short list of moves between them. Name the states, write the moves down as data, and reject every other move in one place.
**Minutes:** 9
**Reading:** designing-a-class, classes
**Practice:** TKT, SNK, VND, AUC, RTY
**Kind:** Build

## The short version

A status field is a small state machine: a short list of states, and a short list of moves between them. What you need to know:

- Booleans that can disagree, like `isLoading` and `isError`, allow states that mean nothing. Replace them with one union of named states.
- A **discriminated union** gives every member the same `status` field with a different value. Check `status`, and TypeScript knows which data exists.
- Put each piece of data on the state that owns it. A shipped package always has a tracking number.
- Write the allowed moves as data, in a **transition table**. Any move not in the table fails by default.
- Send every change through one function, and pass `now` in when time causes a move.

```ts
type RequestState<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; data: T }
  | { status: "error"; message: string };
// "loading and failed" can't be written down
```

---

A search box fetches results. The first version of its state often looks like this:

```ts
let isLoading = false;
let isError = false;
let data: string[] | null = null;
```

Each of the three values is set or not, so there are eight combinations. Only four mean something: nothing yet, loading, done, failed. The other four are bugs that wait for a path to reach them.

`isLoading && isError` is one of them. Add a retry that sets `isLoading = true` and forgets to clear `isError`, and the spinner shows next to the old error. Nobody wrote "loading and failed" on purpose. The type allowed it, so a missed line made it.

## Name the states

The fix is to name the states once, and let the type allow only those:

```ts
type RequestState<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; data: T }
  | { status: "error"; message: string };
```

There are now four states, not eight. "Loading and failed" cannot be written down. A retry sets `{ status: "loading" }`, and the old message goes with the old state.

Look at where the data lives, too. `data` is only on `"success"`, and `message` is only on `"error"`. This shape is a **discriminated union**: every member has the same `status` field, with a different literal value. When code checks `status`, TypeScript narrows the type to that one member:

```ts
function label(r: RequestState<string[]>): string {
  switch (r.status) {
    case "idle":
      return "Type to search";
    case "loading":
      return "Loading…";
    case "success":
      return `${r.data.length} results`;
    case "error":
      return r.message;
  }
}
```

Inside the `"success"` case, `r.data` exists. Inside `"loading"`, it does not, and the compiler says so. No `data!`, and no `null` checks.

## Draw it before you code it

A status also has rules about which state can follow which. Draw them first, on paper or in a comment: boxes for states, and arrows for moves, each labeled with the event that causes it.

Here is a document in a small publishing tool:

```
        submit           approve              archive
draft ---------> review ----------> published ----------> archived
  ^                |
  +---- reject ----+
```

A diagram this small already answers questions a spec forgets. Can you publish a draft without review? No arrow, so no. Can an archived document come back? No arrow leaves `archived`, so no.

Now write the arrows as data. A **transition table** maps a state and an event to the next state:

```ts
type DocState = "draft" | "review" | "published" | "archived";
type DocEvent = "submit" | "approve" | "reject" | "archive";

const MOVES: Record<DocState, Partial<Record<DocEvent, DocState>>> = {
  draft: { submit: "review" },
  review: { approve: "published", reject: "draft" },
  published: { archive: "archived" },
  archived: {},
};

function next(state: DocState, event: DocEvent): DocState | null {
  return MOVES[state][event] ?? null;
}
```

Each arrow is one entry. Any move not in the table returns `null`. You list the right moves, and everything else is wrong by default.

Trace one document. A `null` result leaves the state as it was:

| State       | Event     | `next` gives  |
| ----------- | --------- | ------------- |
| `draft`     | `approve` | `null`        |
| `draft`     | `submit`  | `"review"`    |
| `review`    | `reject`  | `"draft"`     |
| `draft`     | `submit`  | `"review"`    |
| `review`    | `approve` | `"published"` |
| `published` | `submit`  | `null`        |
| `published` | `archive` | `"archived"`  |
| `archived`  | `submit`  | `null`        |

`archived` has an empty row, so it is a **terminal state**: no event moves it. Ask the spec what an event after the end does. Does it fail quietly, or throw? Pick one answer and use it everywhere.

## Give each state its own data

A table of names works when the states carry no data. Most real states do. A shipped package has a tracking number, and a delivered one has a delivery time. Put each piece of data on the state that owns it:

```ts
type Shipment =
  | { status: "ordered"; orderedAt: number }
  | { status: "shipped"; tracking: string }
  | { status: "delivered"; deliveredAt: number }
  | { status: "cancelled" }
  | { status: "returned"; reason: string };

type ShipEvent =
  | { type: "ship"; tracking: string }
  | { type: "deliver"; now: number }
  | { type: "cancel" }
  | { type: "return"; reason: string; now: number };
```

Compare one flat object, `{ status, tracking?, deliveredAt?, reason? }`. Every field is optional in every state, and a `cancelled` order with a tracking number is legal. With the union, a shipped package always has a tracking number, and `s.tracking` in the `"ordered"` branch is a compile error.

The transition function now builds the next state, with its data, instead of looking up a name:

```ts
const RETURN_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

function transition(s: Shipment, e: ShipEvent): Shipment | null {
  switch (s.status) {
    case "ordered":
      if (e.type === "ship") return { status: "shipped", tracking: e.tracking };
      if (e.type === "cancel") return { status: "cancelled" };
      return null;
    case "shipped":
      if (e.type === "deliver")
        return { status: "delivered", deliveredAt: e.now };
      return null;
    case "delivered":
      if (e.type === "return" && e.now < s.deliveredAt + RETURN_WINDOW_MS) {
        return { status: "returned", reason: e.reason };
      }
      return null;
    case "cancelled":
    case "returned":
      return null;
  }
}
```

The switch has no `default`. Add a sixth state and forget its case, and TypeScript reports that the function can end without a return.

## One door for every change

A pure `transition` function is easy to test: give it a state and an event, and check what comes back. Put it behind a class with a private field, so that it is the only way the status can change:

```ts
class Order {
  #state: Shipment;

  constructor(now: number) {
    this.#state = { status: "ordered", orderedAt: now };
  }

  get status(): Shipment["status"] {
    return this.#state.status;
  }

  apply(event: ShipEvent): boolean {
    const next = transition(this.#state, event);
    if (next === null) return false;
    this.#state = next;
    return true;
  }
}
```

This is the one write path from the [essay on designing methods first](/essays/design-the-methods-first), made strict. Only `apply` sets `#state`, and only to what `transition` allows. A new rule, or a log of every change, goes in one place.

Trace an order. Times are in days, written as `d`:

| Event             | `apply` | `status` after |
| ----------------- | ------- | -------------- |
| `deliver`, now 1d | `false` | `ordered`      |
| `ship`, `"1Z999"` | `true`  | `shipped`      |
| `cancel`          | `false` | `shipped`      |
| `deliver`, now 3d | `true`  | `delivered`    |
| `return`, now 40d | `false` | `delivered`    |
| `return`, now 20d | `true`  | `returned`     |
| `ship`, `"1Z999"` | `false` | `returned`     |

Row 5 is a move that the diagram allows, but the clock does not. The package arrived on day 3, so the 30-day window closed on day 33. A return on day 40 fails.

`apply` returns `false` for a refused move. Throw instead when a wrong move can only come from a bug. [Designing a class](/read/designing-a-class) covers that choice, and [classes](/read/classes) covers `#` fields.

## When time is the event

A traffic light changes color because time passed, not because someone clicked. Treat time as an event, pass it in as in the [essay on time](/essays/time-is-an-input), and store the deadline in the state:

```ts
type Color = "green" | "yellow" | "red";
type Light = { color: Color; until: number };

const NEXT: Record<Color, Color> = {
  green: "yellow",
  yellow: "red",
  red: "green",
};
const LASTS: Record<Color, number> = {
  green: 30_000,
  yellow: 5_000,
  red: 25_000,
};

function tick(light: Light, now: number): Light {
  let { color, until } = light;
  while (now >= until) {
    color = NEXT[color];
    until += LASTS[color];
  }
  return { color, until };
}
```

Start at `{ color: "green", until: 30_000 }`, and call `tick` four times:

| `now`   | `color`  | `until` |
| ------- | -------- | ------- |
| 29,999  | `green`  | 30,000  |
| 30,000  | `yellow` | 35,000  |
| 36,000  | `red`    | 60,000  |
| 100,000 | `red`    | 120,000 |

The last call is late, so it makes three changes: green, yellow, red. Each new deadline counts from the old one, not from `now`, so a late call gives the same answer as three calls on time. With no clock inside, a test can jump to any time.

## The same shape, front and back

In a UI, the machine is often a request: idle, loading, success, error. A form adds a pending state while it submits, as in the [essay on forms](/essays/forms-are-state). One union in `useState` keeps the screen from showing two states at once.

In a back end, the machine is a lifecycle. An order's status lives in a column that many services change. The allowed move becomes a guard in the query itself:

```sql
UPDATE orders SET status = 'delivered'
WHERE id = $1 AND status = 'shipped';
```

If no row changes, the move was not allowed, or another request got there first. The database checks the arrow, so two workers can't both deliver one order.

## Where the questions use this

- [Ticket queue](/q/TKT) is the warm-up: a small class where each method has a clear answer for an empty line. Write those answers down before the code.
- [Snake engine](/q/SNK) has a game that can end. Read the level 2 prompt for what each method does after that, and keep the rule in one place.
- [Vending machine](/q/VND) holds money and stock between calls. List which calls change which values, and what a refused call must leave as it was.
- [Auction house](/q/AUC) passes a timestamp into every call, and each level adds a rule. Keep a diagram next to the code, and update it at each level.
- [Task queue with retries](/q/RTY) lists its statuses in the prompt from level 2. Draw the diagram from the rules, and redraw it when level 3 changes them.

## To sum up

A status field is a state machine, whether you draw it or not. Draw it. Replace booleans that can disagree with one union, and put each state's data on that state only. Write the allowed moves as data, and let every other move fail by default. Send every change through one `transition` function. Decide what a terminal state does with a late event. When time causes a move, pass `now` in and store the deadline in the state.

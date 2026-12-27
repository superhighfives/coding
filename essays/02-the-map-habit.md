# Why so many problems come down to a Map

**In short:** Many small programs take a slow, nested loop when they should remember what they have already seen. A `Map` lets you remember it, so one pass does the work of many.
**Minutes:** 10
**Reading:** map-and-set, objects, arrays, big-o
**Practice:** WRD, DUP, GRP, TWO, ANA, LRU
**Kind:** Classic

## The short version

A `Map` lets one pass over the data remember what earlier items told you, so you don't search again in a nested loop. What you need to know:

- A loop inside a loop over the same items is O(n²). Double the input and the work goes up four times. A `find` inside a loop is a hidden inner loop.
- A `Map` holds pairs of a key and a value. A lookup by key takes about the same time at any size: O(1) on average.
- Counting and grouping are the same move. Walk the input once, read the entry for a key, update it, and store it back.
- Use a `Map`, not a plain object, when the keys come from the data. An object already has keys such as `constructor`.
- A `Map` compares array and object keys by identity. Turn a compound key into a string, such as `` `${row},${col}` ``.

```ts
const countByCustomer = new Map<number, number>();
for (const o of orders) {
  countByCustomer.set(
    o.customerId,
    (countByCustomer.get(o.customerId) ?? 0) + 1,
  );
}
// Map { 2 => 2, 1 => 1 }
```

```ts
const seen = new Map<number[], string>();
seen.set([1, 2], "x");
seen.get([1, 2]); // undefined: a new array, a different key
```

---

Say you run a small shop. You have a list of customers and a list of orders. You want to print each order next to the customer's name. The first version most people write works. It is also slow in a way that shows up later, when the shop grows.

## A slow loop

Here is the first version. Each order looks through every customer until it finds the right one.

```ts
type Customer = { id: number; name: string };
type Order = { id: number; customerId: number; total: number };

const customers: Customer[] = [
  { id: 1, name: "Ada" },
  { id: 2, name: "Grace" },
];
const orders: Order[] = [
  { id: 10, customerId: 2, total: 40 },
  { id: 11, customerId: 1, total: 15 },
  { id: 12, customerId: 2, total: 9 },
];

const labels = orders.map((order) => {
  const customer = customers.find((c) => c.id === order.customerId);
  return `${order.id}: ${customer?.name ?? "unknown"}`;
});
```

This code is correct. The problem is the work it does. `find` checks customers one at a time, from the start, until it finds a match. With two customers, that is nothing. With ten thousand customers and fifty thousand orders, it can mean hundreds of millions of comparisons. The same customer gets searched again for every order they placed.

We can describe that growth with [Big O](/read/big-o). Big O says how the work grows as the input grows. A single loop over `n` items is O(n). A loop inside another loop, over the same items, is O(n²). Doubling the input makes the second kind four times slower, not two times.

## Remember what you've seen

The fix is to do the lookup work once, store the answer, and reuse it. A `Map` is built for this. It is a built-in JavaScript object that holds pairs of a key and a value. You give it a key, and it gives back the value. Think of a drawer with a label. The label is the key, and the thing inside is the value.

```ts
const nameById = new Map<number, string>();
for (const c of customers) {
  nameById.set(c.id, c.name);
}

const fastLabels = orders.map(
  (o) => `${o.id}: ${nameById.get(o.customerId) ?? "unknown"}`,
);
```

The first loop walks the customers once and fills the map. The second loop walks the orders once and asks the map for each name. Both loops are O(n), so the total work is about n plus m steps, not n times m.

Trace the first loop by hand. After it runs, the map holds two entries:

| Step | Customer                   | `nameById` after the step    |
| ---- | -------------------------- | ---------------------------- |
| 1    | `{ id: 1, name: "Ada" }`   | `1 => "Ada"`                 |
| 2    | `{ id: 2, name: "Grace" }` | `1 => "Ada"`, `2 => "Grace"` |

The second loop gives `["10: Grace", "11: Ada", "12: Grace"]`. The output matches the slow version. Only the path to it changed.

## Counting and grouping are the same move

Keep the shape of that second version in mind. It is the core of a lot of programming. You walk the input once. For each item, you look at a key, and you store or update something under that key.

Counting is the simplest case. Suppose you want to know how many orders each customer placed. Read the current count for the key, use `0` if there is none, add one, and store it back:

```ts
const countByCustomer = new Map<number, number>();
for (const o of orders) {
  countByCustomer.set(
    o.customerId,
    (countByCustomer.get(o.customerId) ?? 0) + 1,
  );
}
// Map { 2 => 2, 1 => 1 }
```

Trace it in order. Order 10 is customer 2, so the count for 2 becomes 1. Order 11 is customer 1, so the count for 1 becomes 1. Order 12 is customer 2 again, so the count for 2 becomes 2. The map keeps keys in the order you first set them, so 2 comes before 1.

Grouping is counting with lists instead of numbers. Each key holds all the items that match it. The shape is `Map<key, item[]>`. You get the list for a key, add the item, and store the list again. Once you know the pattern, you can see it in many places.

The same move shows up in other tools:

- **SQL:** `SELECT customer_id, COUNT(*) FROM orders GROUP BY customer_id` does the tally from the example.
- **Spreadsheets:** A pivot table groups rows by a column and sums or counts each group.
- **JavaScript:** Newer runtimes have `Map.groupBy` and `Object.groupBy`. They run the grouping loop for you. `Map.groupBy` returns a `Map`. Learn the manual loop first, so you know what those helpers do.

## Map or plain object

Before `Map` existed, people used a plain object for this job. An object can count too:

```ts
const counts: Record<string, number> = {};
counts["apples"] = (counts["apples"] ?? 0) + 1;
```

It works for simple string keys. Three things make `Map` the safer choice.

**Key types.** Object keys are always strings. `obj[1]` and `obj["1"]` are the same key. A `Map` keeps `1` and `"1"` as two different keys. It also keeps objects and other types as keys.

**Keys that already exist.** Every object inherits keys from its prototype, which is the template behind it. The most common one is `constructor`. This code does not print `undefined`:

```ts
const counts: Record<string, number> = {};
const key = "constructor";
console.log(counts[key]); // prints a function, not undefined
```

The object already has a `constructor` property, so the lookup returns that function. This can happen when you count the words in a text. The function is not `undefined`, so `?? 0` keeps the function and does not use the `0`. Then `+ 1` adds 1 to a function. JavaScript turns the function into text and puts `1` at the end, so the count becomes a string, not a number:

```ts
counts[key] = (counts[key] ?? 0) + 1;
console.log(counts[key]); // "function Object() { [native code] }1"
```

A `Map` does not have this trap, because it holds only the keys you put in it. `new Map<string, number>().get("constructor")` returns `undefined` the first time, so `?? 0` gives `0` as you expect.

**Order and size.** A `Map` keeps keys in the order you added them, and `map.size` tells you how many entries it has. With an object, you must read `Object.keys(obj).length` to get the size. The order rules for objects also have exceptions, such as numeric-looking keys, which come first in sorted order.

The [objects reading](/read/objects) covers the object side. Use an object for a record with known fields, like a customer with a name and an email. Use a `Map` when the keys come from the data, such as IDs, URLs or words.

## Why lookup is fast

A `Map` is fast because it does not search the keys one by one. It turns each key into a number with a function called a hash function. That number tells the map where to look. The map jumps straight to the right slot, so the work for one lookup stays about the same, even with many entries.

You do not need the details to use a `Map`. Remember two things. Lookup is O(1) on average, which means it takes about the same time for any size. And a `Map` compares objects and arrays by identity, not by their contents. The same array always finds its entry, but a new array with the same values is a different key:

```ts
const seen = new Map<number[], string>();
seen.set([1, 2], "x");
seen.get([1, 2]); // undefined: a new array, a different key
```

Turn compound keys into a string, such as `` `${row},${col}` ``, and the problem goes away.

## Where the same idea shows up

Once you see the pattern, the same question keeps coming back in different forms:

- **Have I seen this before?** A `Set` answers it. [Spot the duplicates](/q/DUP) uses this check on each item as it goes past.
- **Group the items by some property.** This is the grouping loop from earlier. [Group by](/q/GRP) asks for it with a helper you can reuse for any item type.
- **Find the matching partner.** Instead of checking every pair, you store what you have seen and ask whether the needed partner is already there. [Two-sum and friends](/q/TWO) is built on this.
- **Group items that look alike.** The key you choose decides what counts as a match. [Group anagrams](/q/ANA) depends on picking a good key.
- **Count the words.** A tally of each word is the simplest use. [Count the words](/q/WRD) starts there.
- **Find things fast and keep the newest.** A `Map` gives the lookup. Another structure keeps the order of use. [LRU cache](/q/LRU) combines both.

The usual mistake is to reach for two nested loops first. Stop when you see one. Ask what you need to remember, and what the key should be. Often a single `Map` or `Set` turns the slow version into a single pass.

Every practice question above uses this idea, so try them in order. The first ones teach the plain tally. The later ones show the same move with harder keys and more rules. When you can say what the key is and what the value holds, most of the work is done.

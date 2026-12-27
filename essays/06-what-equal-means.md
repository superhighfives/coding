# What "equal" means

**In short:** `===` compares primitives by value and objects by reference. That one rule explains why a `Set` keeps two copies of the same point, why React misses a change you made in place, and why you copy data instead of changing it.
**Minutes:** 9
**Reading:** values-and-variables, objects, state
**Practice:** DUP, DEQ, THR
**Kind:** Classic

## The short version

In JavaScript, `===` compares primitives by their content and objects by reference, which is like an address. What you need to know:

- **Primitives** are strings, numbers, booleans, `null`, `undefined`, `bigint` and `symbol`. Two primitives with the same content are `===`.
- Two separate objects are never `===`, even with the same content. No built-in check compares objects by content, and a `Date` is an object too.
- To treat objects with the same content as one, build a **key**: a primitive that stands for the object, such as an id or `` `${p.x},${p.y}` ``.
- Spread copies one level only. Nested objects stay shared, so copy each level on the path to the change.
- React uses `Object.is` to decide if state changed. If you change state in place, React may skip the render. Make a new object instead.

```ts
[1, 2] === [1, 2]; // false: two arrays, two addresses
const a = { x: 1 };
const b = a;
a === b; // true: one object, two names
```

```ts
const mine = { ...defaults };
mine.editor.fontSize = 18;
defaults.editor.fontSize; // 18: editor is shared
```

---

Say you draw shapes on a grid. A user clicks the same square twice, and you store both clicks as points. Later you want the distinct points, so you put them in a `Set`:

```ts
type Point = { x: number; y: number };

const clicks: Point[] = [
  { x: 1, y: 2 },
  { x: 1, y: 2 },
];
new Set(clicks).size; // 2
```

The two points look the same. The `Set` keeps both. Nothing is broken. The `Set` asked a different question from the one you had in mind.

You asked, "Do these two look the same?" The `Set` asked, "Are these the same object?" Most confusion about equality in JavaScript comes from the gap between those two questions.

## Two kinds of value

JavaScript has two kinds of value. [Values and variables](/read/values-and-variables) names them.

**Primitives** are strings, numbers, booleans, `null`, `undefined`, `bigint` and `symbol`. A primitive is its own content. The number `5` is the same as any other `5`. When you assign a primitive to a new variable, you copy it.

**Objects** are everything else: plain objects, arrays, functions, `Map`, `Set`, `Date`. A variable does not hold an object. It holds a reference, which is like an address. Two variables can hold the same address, and then they point at one object.

`===` follows from that. For primitives, it compares the content. For objects, it compares the address:

```ts
"ada" === "ada"; // true: same content
[1, 2] === [1, 2]; // false: two arrays, two addresses

const a = { x: 1 };
const b = a;
a === b; // true: one object, two names
```

The first kind of comparison is **structural equality**: same shape, same content. The second kind is **identity**: the same object. `===` gives you identity for objects, and it never looks inside.

## The edges of `===`

Two primitives break the simple rule. `NaN` is not equal to itself, and `0` is equal to `-0`. JavaScript has more than one equality check, and they differ on these two cases:

| Comparison   | `===`   | `Object.is` | `Set` and `Map` keys |
| ------------ | ------- | ----------- | -------------------- |
| `NaN`, `NaN` | `false` | `true`      | same key             |
| `0`, `-0`    | `true`  | `false`     | same key             |
| `{}`, `{}`   | `false` | `false`     | two keys             |

`Set` and `Map` use a rule called SameValueZero. It is `===`, except that `NaN` matches `NaN`. That is why `new Set([NaN, NaN]).size` is 1. React uses `Object.is` to decide if state changed.

The last row is the one that matters most. No built-in check says two separate objects are equal. Not `===`, not `Object.is`, not a `Set`. If you want "same content", you must say what that means.

Dates are a common trap here. A `Date` is an object, so two dates for the same moment are not `===`:

```ts
const start = new Date("2026-01-01");
const again = new Date("2026-01-01");
start === again; // false
start.getTime() === again.getTime(); // true
```

`getTime()` turns the date into a number, and numbers compare by value.

## A key for an object

Back to the points. A `Set` can only dedupe what it sees as equal. So give it something it compares by value: a primitive that stands for the object. Call that a **key**.

For a point, a string with both numbers works:

```ts
const keyOf = (p: Point) => `${p.x},${p.y}`;

const byKey = new Map<string, Point>();
for (const p of clicks) {
  byKey.set(keyOf(p), p);
}
[...byKey.values()]; // one point: { x: 1, y: 2 }
```

Trace the loop by hand:

| Step | Point           | Key     | `byKey` after the step  |
| ---- | --------------- | ------- | ----------------------- |
| 1    | first `{1, 2}`  | `"1,2"` | `"1,2"` => first point  |
| 2    | second `{1, 2}` | `"1,2"` | `"1,2"` => second point |

The second `set` replaces the value under the same key. So this version keeps the last point for each key, not the first. Often that does not matter. When it does, check `byKey.has(key)` before you set.

The key decides what "the same" means. That is a design choice, not a detail. Some good keys:

- **An id.** If each todo has an `id`, two todos are the same todo when their ids match, even if one has a newer title.
- **A string built from fields.** `` `${row},${col}` `` for a grid cell. Put a separator between the fields, or `1,12` and `11,2` both become `"112"`.
- **A number.** `date.getTime()` for a moment in time.

`JSON.stringify` looks like an easy key for any object, but it has traps. Key order changes the string: `{ a: 1, b: 2 }` and `{ b: 2, a: 1 }` give two different strings. It also turns a `Map` into `{}` and skips `undefined` fields. Use it only when you control the shape.

[The essay on the Map habit](/essays/the-map-habit) shows the same fix for compound `Map` keys. And [Spot the duplicates](/q/DUP) starts with numbers, where "the same" is easy.

## When identity is what you want

Identity is not always a problem. Sometimes it is the right question.

Say you keep a small note for each item in a list, but you can't add a field to the items. A `Map` with the object itself as the key does this:

```ts
type Todo = { id: number; title: string; done: boolean };

const lastSeen = new Map<Todo, number>();
const todo: Todo = { id: 1, title: "Buy milk", done: false };
lastSeen.set(todo, Date.now());

lastSeen.has(todo); // true
lastSeen.has({ ...todo }); // false: a copy is a different key
```

The copy has the same content, but the `Map` treats it as a stranger. That is correct here. The note belongs to that object, not to any object that looks like it.

So which check is right depends on the question. "Is this the same thing?" is identity. "Does this have the same content?" is structure. Mix them up and you get bugs in both directions.

## Copies are shallow

If objects are shared by reference, how do you change one without surprising the other code that holds it? You make a copy. Spread is the usual tool, as [objects](/read/objects) shows. But spread copies one level only.

```ts
const defaults = {
  theme: "light",
  editor: { fontSize: 14, wrap: true },
};

const mine = { ...defaults };
mine.theme = "dark";
mine.editor.fontSize = 18;
```

Trace what each name points at:

| Step | Code                           | `defaults.theme` | `defaults.editor.fontSize` | `mine.theme` |
| ---- | ------------------------------ | ---------------- | -------------------------- | ------------ |
| 1    | `const mine = { ...defaults }` | `"light"`        | 14                         | `"light"`    |
| 2    | `mine.theme = "dark"`          | `"light"`        | 14                         | `"dark"`     |
| 3    | `mine.editor.fontSize = 18`    | `"light"`        | 18                         | `"dark"`     |

Step 3 is the surprise. Spread made a new outer object. It copied `theme`, a string, by value. It copied `editor`, an object, by reference. So `mine.editor === defaults.editor`, and a change through one name shows up through the other.

The fix is to copy each level that you change:

```ts
const fixed = {
  ...defaults,
  editor: { ...defaults.editor, fontSize: 18 },
};
fixed.editor === defaults.editor; // false: a new editor object
defaults.editor.fontSize; // 14
```

Only the path to the change is new. `fixed` is new, and `fixed.editor` is new. Anything you didn't touch can stay shared, and that is fine, because nobody changes it.

A **deep copy** copies every level. The built-in `structuredClone` does this. It copies plain objects, arrays, `Date`, `Map`, `Set` and even cycles. It has limits:

- It throws on functions, so an object with a method can't be cloned.
- It drops the prototype, so a class instance comes back as a plain object without its methods.
- It skips symbol keys, and it can't copy DOM nodes.

A deep copy also costs time for every level, including the levels you didn't need to change. Copy the path is usually the better habit.

[Deep equal and deep clone](/q/DEQ) asks you to build both checks yourself. The short version: you must walk both values together, and decide what to do for each kind of object you meet. Arrays, dates, maps and objects that point back at themselves all need their own answer.

## Why React needs a new object

React decides whether state changed with `Object.is`. It does not look inside. [State](/read/state) has the rule: never change state in place.

Here is the bug that rule prevents:

```tsx
function toggle(id: number) {
  const todo = todos.find((t) => t.id === id);
  if (todo) todo.done = !todo.done;
  setTodos(todos); // same array: React may skip the render
}
```

The data did change. But `todos` is the same array as before, so `Object.is(old, next)` is `true`. React sees no change and may skip the render. The checkbox stays where it was, until something else causes a render and the change appears late.

The fix makes a new array, and a new object for the one todo that changed:

```tsx
function toggle(id: number) {
  setTodos((prev) =>
    prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
  );
}
```

Every other todo keeps its old reference. That helps. A memoized row can compare its `todo` prop with `===` and skip work when nothing changed. Identity becomes a cheap, honest signal: a new object means "this changed", and the same object means "this didn't".

That signal only works if everyone follows the habit. One in-place change, anywhere, and an old reference now holds new data. Then `===` says "same" when the content is not.

## Copy instead of change

So the habit is short. Treat objects you share as if they can't change. When you need a different value, make a new object, and copy each level on the path to the change.

It feels wasteful at first. In practice the cost is small, because you copy only the path, not the whole structure. And it buys a lot:

- **Cheap change checks.** `===` on a reference tells you if anything below it changed.
- **No surprise edits.** Code that holds the old object still sees the old data.
- **Undo for free.** Keep the old reference, and you still have the old state.

Nested data makes this harder. A list of todos is one level. A thread of comments with replies inside replies has no fixed depth. [Comment thread](/q/THR) asks you to update a comment deep in a tree without changing the tree you were given. The same rule applies there: every object between the root and the change must be new, and nothing else needs to be. How you reach that comment is the exercise.

[The essay on where state lives](/essays/where-state-lives) pairs well with this one. That essay is about what to store. This one is about how to change it.

## What to remember

`===` asks "same object?", not "same content?" For primitives the two questions have one answer. For objects they don't.

When you need "same content", choose a key that is a primitive, such as an id or a string built from fields. When you need to change shared data, copy each level on the path, and leave the rest shared. Spread copies one level. `structuredClone` copies all of them, but not functions or class methods.

Most equality bugs come from asking one question and getting the answer to the other.

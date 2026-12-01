# Strings
**Skills:** strings
**In short:** Splitting, slicing, searching and building strings, plus why you shouldn't build them with `+=` in a big loop.

Strings in JavaScript can't be changed. Every method that looks like it changes one gives you a new string back. Keep that in mind and most string code is straightforward.

## Reading characters

```ts
const word = "kayak";
word.length;     // 5
word[0];         // "k"
word.at(-1);     // "k": the last character
word.charCodeAt(0);  // 107: a number you can do math on
```

## The everyday methods

```ts
const s = "  Hello, World  ";

s.trim();                  // "Hello, World"
s.toLowerCase();           // "  hello, world  "
s.includes("World");       // true
s.indexOf("o");            // 6, or -1 if missing
s.startsWith("  He");      // true
s.replace("World", "you"); // first match only
s.replaceAll("l", "L");    // every match
s.trim().slice(0, 5);      // "Hello": from 0 up to, not including, 5
s.trim().slice(-5);        // "World": negative counts from the end
"ab".repeat(3);            // "ababab"
"7".padStart(3, "0");      // "007"
```

## Splitting and joining

`split` turns a string into an array. `join` goes back.

```ts
"a,b,c".split(",");         // ["a", "b", "c"]
"hello".split("");          // ["h", "e", "l", "l", "o"]
"one  two\tthree".split(/\s+/); // ["one", "two", "three"]
["x", "y"].join("-");       // "x-y"
```

A common move is string to array, do array things, back to string:

```ts
const reversed = "stressed".split("").reverse().join(""); // "desserts"
```

## Building strings

Template literals are the clearest way to put values into text:

```ts
const n = 3;
`You have ${n} new message${n === 1 ? "" : "s"}`;
```

To build a long string piece by piece, push the pieces into an array and `join` once at the end. Adding with `+=` in a loop creates a new string each time. Engines are good at optimizing this, but the array form is never slower and it's easier to add separators to.

## Comparing

`"apple" < "banana"` compares character codes. That's alphabetical for plain lowercase letters, but uppercase letters sort before all lowercase ones (`"Zoo" < "apple"`). For human order, use `a.localeCompare(b)`.

## Watch out for

- `split(" ")` breaks on runs of spaces: `"a  b".split(" ")` is `["a", "", "b"]`. Use `/\s+/` and drop empty strings.
- `"".split(",")` is `[""]`, not `[]`.
- `length` counts UTF-16 code units, so some emoji count as 2. `[...str]` splits by real characters.
- Character checks: `/[a-z]/i.test(ch)` for letters, `/\d/.test(ch)` for digits.

## Try it

Write `initials(name: string): string`, so `initials("  ada   lovelace ")` returns `"AL"`.

<details>
<summary>One way to do it</summary>

```ts
function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter((part) => part !== "")
    .map((part) => part[0].toUpperCase())
    .join("");
}
```

`trim` removes the outer spaces, `/\s+/` treats any run of whitespace as one break, and `filter` guards the empty-input case (`"".split(/\s+/)` is `[""]`).

</details>

# Strings are arrays you can't change

**In short:** A string reads like an array of characters, but you can't change it in place. Build new strings from parts, normalize before you compare, and know which of three things "length" counts.
**Minutes:** 9
**Reading:** strings, arrays
**Practice:** WRD, PAL, URL, LUS, TOK
**Kind:** Classic

## The short version

A string reads like an array of characters, but you can only read it, never change it in place. What you need to know:

- Every string method returns a new string and leaves the old one alone. If you don't use the result, the call does nothing.
- To build a string, push parts to an array and `join` them, or use `+=`. Both are fine for speed.
- Use `slice`, not `substring`. `slice` works the same on arrays and strings.
- Normalize case, spaces and Unicode once, where the text comes in. Then compare the normalized keys.
- `length` counts UTF-16 code units. A **grapheme** is what a person sees as one character, and `Intl.Segmenter` counts those.

```ts
const name = "keyboard";
name.toUpperCase(); // "KEYBOARD"
name; // still "keyboard"
```

```ts
"/blog//posts/".split("/"); // ["", "blog", "", "posts", ""]
"".split(","); // [""]
"👍".length; // 2
[..."👍"].length; // 1
```

---

A checkout page shows a saved card as `************4444`. The first version of the code loops over the number and sets each digit to `*`, except the last four. In TypeScript it doesn't compile. In an old JavaScript file it runs with no error, and the full card number goes to the page.

The loop is fine. The data type is the problem. A string has indexes, a `length` and a `slice`, so it looks like an array. But you can only read it. Every change makes a new string.

This essay is about that one difference, and the habits that come from it.

## Reading works like an array

Most of the array tools you know have a string version:

```ts
const s = "keyboard";
s.length; // 8
s[0]; // "k"
s.at(-1); // "d"
s.slice(3, 5); // "bo": from 3 up to, not including, 5
s.slice(-4); // "oard": negative counts from the end
```

Strings also have `substring`, which looks the same and isn't. Give it the same two numbers in order, and you get the same result. The differences are at the edges:

| Call     | `slice`  | `substring`  |
| -------- | -------- | ------------ |
| `(3, 5)` | `"bo"`   | `"bo"`       |
| `(5, 3)` | `""`     | `"bo"`       |
| `(-4)`   | `"oard"` | `"keyboard"` |

`substring` swaps its arguments when they are backward, and reads a negative number as 0. Both rules hide bugs, because the wrong index still gives a string that looks fine. Use `slice`. It works the same on arrays and strings, so there is one set of rules to remember.

## Writing doesn't

Now try to change one character:

```ts
const card = "4111222233334444";
card[0] = "*";
```

TypeScript stops this with "Index signature in type 'String' only permits reading." Plain JavaScript is worse. In a script without strict mode, the line does nothing and gives no error. In strict mode, such as an ES module, it throws a `TypeError`. Neither one changes the string.

The same is true of every method. `toUpperCase`, `trim`, `replace` and `padStart` all return a new string and leave the old one alone:

```ts
const name = "keyboard";
name.toUpperCase(); // "KEYBOARD"
name; // still "keyboard"
```

If you call one of these and don't use the result, the call does nothing useful. A common first bug is `text.trim();` on a line by itself.

## Build with parts, then join

So how do you make the masked card? You build a new string. The clearest way is often an array of parts, joined once at the end:

```ts
function maskCard(card: string): string {
  const parts: string[] = [];
  for (let i = 0; i < card.length; i++) {
    parts.push(i < card.length - 4 ? "*" : card[i]);
  }
  return parts.join("");
}

maskCard("4111222233334444"); // "************4444"
```

An array is the thing you _can_ change. You push to it as many times as you like, and `join` turns it into one string. This shape is also good for separators, because `join(", ")` puts them only between parts, never at the end.

Often a string method does the whole job in one line. When you can name the parts, say so in the code:

```ts
"*".repeat(card.length - 4) + card.slice(-4); // "************4444"
```

Here is another example. Title-case a double-barreled name, with the input as untidy as people type it:

```ts
function titleCase(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("-");
}

titleCase("  mary-JANE "); // "Mary-Jane"
```

Split to an array, change the array, join back. That move covers a large part of all string code.

What about `+=` in a loop? Old advice says that each `+=` copies the whole string, so a loop of n steps costs O(n²). Modern engines don't copy. They keep a chain of pieces and join it when you read the result. So `out += piece` in a loop is fine for speed. Use an array when it makes the code clearer, such as when you need separators or want to look at the parts before you join them.

## Normalize once, at the edge

Two strings are equal only when they have the same code units in the same order. That's much stricter than "the same to a person".

Three users try to sign up as Zoë. One types `"ZOË"`. One types `" zoë"` with a space at the front. One pastes `"Zoë"` from a document that stores the `ë` as an `e` followed by a separate accent mark. On screen, the last one looks the same as any other "Zoë". In code it isn't:

```ts
const typed: string = "Zoë"; // ë as one code point
const pasted: string = "Zoë"; // e, then a combining accent

typed === pasted; // false
typed.length; // 3
pasted.length; // 4
typed.normalize("NFC") === pasted.normalize("NFC"); // true
```

`normalize("NFC")` turns each letter and its accent into one code point when Unicode has one. Add `trim` for spaces and `toLowerCase` for case, and you have a key:

```ts
function usernameKey(name: string): string {
  return name.trim().normalize("NFC").toLowerCase();
}

usernameKey("  ZOË ") === usernameKey(pasted); // true
```

The important part is _where_ this runs. Normalize once, when the text comes in: in the form handler, or in the function that loads a file. Store the key, and use it as the key of a `Map` or a database column, as in [the Map habit](/essays/the-map-habit). If you normalize at each comparison instead, someone will forget one, and that comparison will be the bug.

Keep the original too, if people will see it. The key is for comparing. The display name is what Zoë typed.

## `split` and its traps

`split` is how most text becomes an array. It is exact, and that's the trap. It gives you one item between each pair of separators, including the empty ones:

```ts
"/blog//posts/".split("/"); // ["", "blog", "", "posts", ""]
"".split(","); // [""]
"red, green,,blue".split(","); // ["red", " green", "", "blue"]
```

A separator at the start or end gives an empty string there. Two separators in a row give an empty string between them. And an empty input gives one empty string, not an empty array. When the input comes from a person, clean each part and drop the empty ones:

```ts
"red, green,,blue"
  .split(",")
  .map((tag) => tag.trim())
  .filter((tag) => tag !== ""); // ["red", "green", "blue"]
```

Sometimes you don't need `split` at all. To make a URL slug from a blog title, you can describe the characters you want to replace, and let `replace` do the work:

```ts
function slugify(title: string): string {
  return title
    .normalize("NFD") // split each accent from its letter
    .replace(/[\u0300-\u036f]/g, "") // drop the accents
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

slugify("  Crème Brûlée: A Field Guide! "); // "creme-brulee-a-field-guide"
```

This uses the other form, `NFD`, on purpose. It separates each accent from its letter, so one regex can remove all of them.

## Three things called "length"

The last trap is the deepest. `length` doesn't count what a person sees as characters. It counts UTF-16 **code units**. Most characters you type are one code unit. Many emoji are two:

```ts
"👍".length; // 2
[..."👍"].length; // 1
"👍".split(""); // ["\ud83d", "\udc4d"]: two broken halves
```

Spreading a string with `[...s]`, or `Array.from(s)`, splits it by **code point**. That's better, but still not what a person sees. A thumbs-up with a skin tone is two code points: the thumb and the tone. What a person sees as one character is a **grapheme**, and `Intl.Segmenter` finds those:

```ts
const tone = "👍🏽";
const graphemes = new Intl.Segmenter("en", { granularity: "grapheme" });

tone.length; // 4 code units
[...tone].length; // 2 code points
[...graphemes.segment(tone)].length; // 1 grapheme
```

This matters most when you cut text. Say a post must fit a limit, and `post` is `"Ship it 👍🏽!"`. Here is the first 9 and the first 10 of each kind:

| Keep | `post.slice(0, n)` | Code points    | Graphemes       |
| ---- | ------------------ | -------------- | --------------- |
| 9    | `"Ship it \ud83d"` | `"Ship it 👍"` | `"Ship it 👍🏽"`  |
| 10   | `"Ship it 👍"`     | `"Ship it 👍🏽"` | `"Ship it 👍🏽!"` |

With `slice` at 9, the output ends with half an emoji, which shows as a box or a question mark. With code points at 9, the thumb loses its skin tone. Only graphemes cut where a person would. To truncate text that people read, cut by graphemes:

```ts
function truncate(text: string, max: number): string {
  const parts = [...graphemes.segment(text)].map((s) => s.segment);
  if (parts.length <= max) return text;
  return parts.slice(0, max - 1).join("") + "…";
}
```

You don't always need graphemes. For ids, codes and plain ASCII, indexes are correct and fast.

## Check a character, or describe the string

To test one character, you can compare it with the ends of a range. String comparison uses code units, so this works for plain letters:

```ts
const isLower = (c: string) => "a" <= c && c <= "z";
isLower("q"); // true
isLower("Q"); // false
isLower("é"); // false
```

That's good inside a loop that already looks at each character. It's quick, and it says exactly what it allows. Note what it doesn't allow: capital letters and accented letters are outside the range. That might be what you want, or a bug.

To check the shape of a whole string, a regex is usually clearer. A username of 3 to 20 lowercase letters, digits or underscores is one line:

```ts
/^[a-z0-9_]{3,20}$/.test("zoe_99"); // true
/^[a-z0-9_]{3,20}$/.test("Zoë"); // false
```

The `^` and `$` matter. Without them, the regex passes any string that _contains_ a valid run. Use a regex when you can describe the whole string in one pattern. Use a loop when each character changes some state.

One more fact about strings and numbers. `toString` takes a base from 2 to 36, and `parseInt` reads it back:

```ts
(255).toString(16); // "ff"
(255).toString(2); // "11111111"
parseInt("ff", 16); // 255
(10).toString(16).padStart(2, "0"); // "0a"
```

## Where the questions use this

- [Count the words](/q/WRD) is mostly about a `Map`. Its examples include the edge cases from the `split` section. Run them by hand first.
- [Palindromes](/q/PAL) reads a string by index, like [two fingers on one list](/essays/two-fingers). Decide which characters count, and in which case, before you compare any.
- [URL shortener](/q/URL) decides when two inputs are the same thing. Look at where it normalizes, and how often.
- [Longest unique substring](/q/LUS) defines "character" in its prompt. Read that line with the table above in mind, then see [the essay on windows](/essays/a-window-that-slides).
- [Tokenizer](/q/TOK) builds new strings from smaller strings on every level. Know which length you are counting.

## To sum up

A string reads like an array but can't change. Every method returns a new string, so use the result. To build one, push parts to an array and `join`, or use `+=`, which is cheap in modern engines. Use `slice`, not `substring`. Normalize case, spaces and Unicode once, where text comes in, and compare the keys. `split` gives empty strings at the edges and between repeated separators. `length` counts code units, `[...s]` counts code points, and `Intl.Segmenter` counts what people see. Cut text that people read by graphemes.

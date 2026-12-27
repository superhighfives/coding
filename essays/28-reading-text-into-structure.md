# Reading text into structure

**In short:** To turn text into data, use two steps. A scanner reads characters and makes tokens. A parser reads tokens and builds structure, with one function for each rule of a small grammar. Each step stays small, and errors can say exactly where the text went wrong.
**Minutes:** 9
**Reading:** parsing, strings, recursion
**Practice:** CFG, LOG, EXR, JSN, VMS
**Kind:** Build

## The short version

How to turn text that nests or quotes into data, in two small steps. What you need to know:

- `split` knows only its separator, and a regex can't count open brackets. Both break on quotes and nesting.
- A scanner walks the characters with one index. It peeks, decides which token starts there, and consumes it. A token is a small typed object with a kind, its text and its position.
- A parser reads the tokens with its own index. Write the grammar first, then one function per rule. This is recursive descent.
- Rules that name each other become functions that call each other, so the call stack matches the open brackets. For precedence, give each level its own rule, with the tightest deepest.
- Errors say what the parser expected and the column where it didn't find it. When nothing nests, read line by line and report the line number.

```ts
// list = "(" item* ")"
// item = word | list
parse("(a (b c) d)"); // ["a", ["b", "c"], "d"]
parse("(a (b c d)"); // expected ")" at column 11
parse("(a b) c"); // expected end of input at column 7
```

---

A shop adds a search box. People type `tag:red -sold "two words"`: items tagged red, not sold, with that exact phrase. The first version splits on spaces:

```ts
'tag:red -sold "two words"'.split(" ");
// ["tag:red", "-sold", "\"two", "words\""]
```

The phrase is now two half-words with stray quotes. Later, someone asks for brackets, and the same trick fails again:

```ts
"(a (b c) d)".split(" ");
// ["(a", "(b", "c)", "d)"]
```

This essay is about the method that doesn't break: read the text in two steps, and let a small grammar tell you what to write.

## Where split and regex stop working

`split` knows one thing, the separator. It doesn't know that a space inside quotes is part of a phrase. Each patch for that is a new rule hidden in a loop.

A regular expression can match a quoted phrase. But a regex can't count. `(a (b c) d)` is a list inside a list, as deep as the user likes. To know which `)` closes which `(`, you must remember every bracket that is still open. That is the stack from [the essay on last in, first out](/essays/last-in-first-out), and a regex has no stack.

## Two jobs, two functions

Split the work by what each part needs to know:

- The **scanner** knows characters: letters make a word, a space ends one, `(` is a bracket. It doesn't know what a list is.
- The **parser** knows the grammar: a list starts with `(` and holds items. It never looks at a character.

Between them are **tokens**, the smallest pieces that mean something. A token is a small typed object with a kind, its text when that matters, and where it started:

```ts
type Token =
  | { kind: "open"; pos: number }
  | { kind: "close"; pos: number }
  | { kind: "word"; text: string; pos: number };
```

After `token.kind === "word"`, TypeScript knows `token.text` exists.

## The scanner

A scanner walks the string with one index. It **peeks** at the character, decides what kind of token starts there, and **consumes** that token by moving the index forward:

```ts
function scan(src: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (ch === " ") {
      i++;
    } else if (ch === "(" || ch === ")") {
      tokens.push({ kind: ch === "(" ? "open" : "close", pos: i });
      i++;
    } else if (/[a-z0-9]/i.test(ch)) {
      const start = i;
      while (i < src.length && /[a-z0-9]/i.test(src[i])) i++;
      tokens.push({ kind: "word", text: src.slice(start, i), pos: start });
    } else {
      throw new SyntaxError(`unexpected "${ch}" at column ${i + 1}`);
    }
  }
  return tokens;
}
```

Every branch moves `i` forward, or the loop never ends. A word uses one `slice` at the end, as in [the essay on strings](/essays/strings-cant-change).

`scan("(a (b c) d)")` gives eight tokens: open, `a`, open, `b`, `c`, close, `d`, close. The spaces are gone, and the parser never thinks about them.

Quoting belongs here too. In the search box, the scanner sees `"`, reads to the next `"`, and makes one phrase token. The parser never sees a quote mark.

## Write the grammar down first

Before the parser, write the shape of the input in a few lines:

```text
list = "(" item* ")"
item = word | list
```

A list is an open bracket, zero or more items, and a close bracket. An item is a word or a list. `*` means "zero or more", and `|` means "or".

These two lines answer questions that would otherwise come up halfway through the code. Is `()` allowed? Yes, `item*` allows zero. Is a bare word allowed? No, the top is a `list`. Is `(a b) c` valid? No, nothing may follow the list.

`item` names `list`, and `list` names `item`. The grammar is recursive because the data is.

## One function per rule

This method is **recursive descent**. Write one function for each rule. Where a rule names another rule, call its function:

```ts
type Item = string | Item[];

function parse(src: string): Item[] {
  const tokens = scan(src);
  let at = 0;

  function fail(expected: string): never {
    const column = (tokens[at]?.pos ?? src.length) + 1;
    throw new SyntaxError(`expected ${expected} at column ${column}`);
  }

  // list = "(" item* ")"
  function list(): Item[] {
    if (tokens[at]?.kind !== "open") fail('"("');
    at++;
    const items: Item[] = [];
    while (tokens[at] && tokens[at].kind !== "close") items.push(item());
    if (tokens[at]?.kind !== "close") fail('")"');
    at++;
    return items;
  }

  // item = word | list
  function item(): Item {
    const token = tokens[at];
    if (token?.kind === "word") {
      at++;
      return token.text;
    }
    return list();
  }

  const result = list();
  if (at < tokens.length) fail("end of input");
  return result;
}

parse("(a (b c) d)"); // ["a", ["b", "c"], "d"]
```

Each function sits under its rule. `list` checks for `(`, loops for `item*`, and checks for `)`. `item` looks at one token to choose. The parser's index, `at`, moves over tokens the way `i` moved over characters.

This is [recursion as trust](/essays/recursion-is-trust). When `item` sees an open bracket, it trusts `list` to read the whole inner list, however deep, and leave `at` past its `)`. Here is the trace. Depth 2 is the inner call to `list` and the items it reads:

| Step | Depth | Function | Token | What happens                      |
| ---- | ----- | -------- | ----- | --------------------------------- |
| 1    | 1     | `list`   | `(`   | Consume it, start a list          |
| 2    | 1     | `item`   | `a`   | Return `"a"`                      |
| 3    | 1     | `item`   | `(`   | Not a word, so call `list`        |
| 4    | 2     | `list`   | `(`   | Consume it, start a list          |
| 5    | 2     | `item`   | `b`   | Return `"b"`                      |
| 6    | 2     | `item`   | `c`   | Return `"c"`                      |
| 7    | 2     | `list`   | `)`   | Consume it, return `["b", "c"]`   |
| 8    | 1     | `item`   | `d`   | Return `"d"`                      |
| 9    | 1     | `list`   | `)`   | Consume it, return the outer list |

The call stack matches the brackets. At step 6, the outer `list` is still waiting, and that is how it remembers one `(` is still open.

## Errors that say where

Each token carries its position, so each error can point at the input. Say what the parser expected, and where it didn't find it:

```ts
parse("(a (b c d)"); // expected ")" at column 11
parse("(a b) c"); // expected end of input at column 7
parse("(a, b)"); // unexpected "," at column 3
```

In the first, the inner list closed, and the outer one ran out of tokens. The second comes from the final check, which stops `(a b) c` from quietly giving `["a", "b"]`. The third is from the scanner.

Count columns from 1, as editors do. Keep the formatting in one `fail` function, so a better message later is a change in one place.

## Precedence is layers of rules

The search box needs one more thing. `red blue or green` should mean "red and blue, or else green". "And" binds more tightly than `or`, the way `*` binds more tightly than `+`.

There is no special trick. Give each level its own rule, loosest first:

```text
query  = clause ("or" clause)*
clause = term term*
term   = "-"? atom
atom   = word | phrase | "(" query ")"
```

A `query` is clauses joined by `or`. A `clause` is terms side by side, which means "and". A `term` is an atom, with an optional `-` to leave it out. The scanner makes `or` its own kind of token, so it is never read as a word.

The tighter a rule binds, the lower it is, and the deeper its function runs. `query` asks `clause` for each side of an `or`, and `clause` reads `red blue` as one group before control comes back. So `red blue or green` becomes `(red blue) or green` with no extra code. Brackets go back to the top rule, so the user can override the order.

## When there is no nesting, read line by line

Many formats never nest: logs, config files, lists. One record per line needs no tokens and no rules that call each other. Split into lines, and read each one on its own.

Say a shopping list has one item per line, with an optional count and an optional `x`:

```ts
type Entry = { count: number; name: string };
const LINE = /^(?:(\d+)\s+(?:x\s+)?)?([a-z][a-z ]*)$/i;

function readList(text: string): Entry[] {
  const entries: Entry[] = [];
  const lines = text.split("\n");
  for (let n = 0; n < lines.length; n++) {
    const line = lines[n].trim();
    if (line === "") continue;
    const match = LINE.exec(line);
    if (!match) throw new SyntaxError(`can't read line ${n + 1}: "${line}"`);
    entries.push({ count: Number(match[1] ?? 1), name: match[2] });
  }
  return entries;
}
```

For `3 eggs`, `2 x milk` and `bread`, this gives counts 3, 2 and 1. A line such as `2x milk` gives `can't read line 2: "2x milk"`. The line number does the job the column did.

The same habits apply. Decide the shape of a line before the code. Use `^` and `$` so the whole line must match. Say where it failed. If lines later get brackets or quotes inside, bring in a scanner and a parser.

## Where the questions use this

- [Read the settings](/q/CFG) is the line-by-line case at its smallest. List each kind of input its prompt allows before you write code.
- [Log analytics](/q/LOG) reads one line at a time, then builds on the results. Decide what a bad line gives back before the good path.
- [Expression evaluator](/q/EXR) is where precedence matters. Write its grammar down first.
- [JSON parser](/q/JSN) is recursive descent on a real format. Its last level is about error messages.
- [Stack VM](/q/VMS) reads programs from text in its last level. Notice how much simpler that format is than one that nests.

## To sum up

When text nests or quotes, `split` and one regex lose track. Read in two steps. A scanner walks the characters, peeks, consumes, and makes small typed tokens with positions. A parser reads the tokens with its own index. Write the grammar first, then one function per rule. Rules that name each other become functions that call each other, and the call stack matches the brackets. Give each precedence level its own rule, tightest deepest. Report what you expected and the column where you didn't find it. When nothing nests, read line by line and report the line number.

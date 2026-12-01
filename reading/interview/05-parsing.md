# Parsing
**Skills:** parsing
**In short:** Turning text into structure. Split it into tokens first, then read the tokens with a position you move forward.

Config files, log lines, CSV, math expressions, JSON: all text with rules about its shape. Parsing is the work of reading that text into data you can use. Done in one big loop full of `if`s, it gets messy fast. Done in two clear stages, it stays readable.

## Simple formats: split and trim

For flat, line-based formats, string methods are enough:

```ts
// "name: Ada\nage: 36" -> { name: "Ada", age: "36" }
const record: Record<string, string> = {};
for (const line of text.split("\n")) {
  if (!line.trim()) continue;                // skip blank lines
  const at = line.indexOf(":");
  if (at === -1) throw new Error(`No ":" in ${JSON.stringify(line)}`);
  record[line.slice(0, at).trim()] = line.slice(at + 1).trim();
}
```

Note `indexOf` and `slice` rather than `split(":")`. Splitting on the *first* colon keeps values like `"time: 10:30"` whole.

## Stage 1: tokenize

When the format nests or has operators, first break the text into tokens: the smallest meaningful pieces. `3 + 4*(2 - 1)` becomes `3`, `+`, `4`, `*`, `(`, `2`, `-`, `1`, `)`.

A tokenizer walks the string with an index, and at each position asks "what kind of thing starts here?":

```ts
type Token = { kind: "num"; value: number } | { kind: "op"; value: string };

function tokenize(src: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (ch === " ") {
      i++;
    } else if (/\d/.test(ch)) {
      let j = i;
      while (j < src.length && /\d/.test(src[j])) j++;
      tokens.push({ kind: "num", value: Number(src.slice(i, j)) });
      i = j;
    } else if ("+-*/()".includes(ch)) {
      tokens.push({ kind: "op", value: ch });
      i++;
    } else {
      throw new Error(`Unexpected ${JSON.stringify(ch)} at ${i}`);
    }
  }
  return tokens;
}
```

Every branch must move `i` forward, or the loop never ends.

## Stage 2: read the tokens

Now walk the tokens with a position. Two small helpers make it readable: `peek()` looks at the current token, and `next()` takes it and moves on.

For nested formats, **recursive descent** is the standard approach: write one function per kind of thing in the grammar, and let them call each other. A list contains items, an item might be a list, so `parseList` calls `parseItem`, which may call `parseList`. The nesting in the data becomes nesting in the calls.

For expressions with precedence (`*` before `+`), give each precedence level its own function. The lowest level (`+`, `-`) calls the next level (`*`, `/`) for each side, which calls the level for single numbers and brackets. Multiplication ends up deeper in the calls, so it happens first.

## Errors

Good parsers fail clearly. Include what you found and where: `Expected ")" at position 12, got end of input`. Check for leftover tokens at the end, too: `3 4` shouldn't quietly parse as `3`.

## Watch out for

- Splitting on a character that can also appear in values (commas inside quoted CSV fields, `=` in values).
- Whitespace: trim at the right stage, and decide whether it's ever meaningful.
- Empty input, a trailing separator, and two separators in a row.
- Converting types: `Number("")` is `0`, not `NaN`. Check for empty strings before converting.

## Try it

Write `durationToMinutes(s: string): number` for strings like `"2h 30m"`, `"45m"` or `"1h"`. Throw on anything else.

<details>
<summary>One way to do it</summary>

```ts
function durationToMinutes(s: string): number {
  const parts = s.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) throw new Error("Empty duration");
  let total = 0;
  for (const part of parts) {
    const match = part.match(/^(\d+)([hm])$/);
    if (!match) throw new Error(`Can't read ${JSON.stringify(part)}`);
    const n = Number(match[1]);
    total += match[2] === "h" ? n * 60 : n;
  }
  return total;
}
```

Each token is a number followed by a unit, so a regular expression with two groups reads both halves. `^` and `$` make sure the whole token matches, so `"2hx"` is rejected rather than half-read.

</details>

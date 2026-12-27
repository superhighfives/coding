# Hashing turns anything into a bucket

**In short:** A hash function turns a key into a number, and the number picks a bucket. When the same key always gives the same number and different keys spread evenly, you get fast lookups, stable assignments and cheap fingerprints.
**Minutes:** 9
**Reading:** map-and-set, binary-search
**Practice:** FLG, URL, DFL, HSH
**Kind:** Build

## The short version

How a hash function turns any key into a place to look. What you need to know:

- A hash function turns a key into a number. That number modulo the bucket count picks a bucket, so a lookup checks one bucket, not every key.
- The hash must be stable: the same key always gives the same number. It should spread: different keys land evenly. A bad spread, such as by first letter, makes lookups slow.
- Two keys in one bucket is a collision, and it is normal. A hash is not unique, so the table still compares keys for equality.
- In JavaScript, `Math.imul` and `>>> 0` keep a hash in 32 bits and positive. Stable hashes assign things with no stored state, and a strong hash such as SHA-256 is a fingerprint for content.
- `hash % n` moves most keys when `n` changes. A hash is not encryption.

```ts
djb2("cat"); // 193488125
djb2("act"); // 193486013, so order matters
djb2("Ab"); // 5862152
djb2("BA"); // 5862152, a collision
-1 >>> 0; // 4294967295
```

---

A small library has 26 shelves and a rule: a book goes on the shelf for the first letter of its title. To find a book, you don't walk every shelf. You read the title, go to one shelf, and look only there.

The rule works until you count the books. The "S" shelf is full and the "X" shelf is empty. That is hashing in one picture: a rule turns a key into a place, and a good rule spreads the keys evenly.

## A number that picks a bucket

The [essay on the map habit](/essays/the-map-habit) said that a `Map` finds a key fast because it turns the key into a number. This essay opens that box.

A **hash function** takes a key and returns a number. The table keeps an array of **buckets**. It takes the number modulo the bucket count, and that gives a bucket index. To store a key, put it in that bucket. To find a key, compute the same index and look only in that bucket.

Two properties make this work:

- **Stable.** The same key gives the same number every time. If it doesn't, you look in the wrong bucket and miss a key that is there.
- **Spread.** Different keys land evenly across the buckets. If they don't, a few buckets fill up, and the speed goes.

## A table you can trace

Here is a spell-checker's word set, with a toy hash: the sum of the character codes.

```ts
function toyHash(word: string): number {
  let sum = 0;
  for (const ch of word) sum += ch.charCodeAt(0);
  return sum;
}

class WordSet {
  private buckets: string[][] = [[], [], [], [], []];

  add(word: string): void {
    const bucket = this.buckets[toyHash(word) % this.buckets.length];
    if (!bucket.includes(word)) bucket.push(word);
  }

  has(word: string): boolean {
    return this.buckets[toyHash(word) % this.buckets.length].includes(word);
  }
}
```

Add five words and trace where each one goes:

| Word  | `toyHash` | `% 5` | Buckets after the step                 |
| ----- | --------- | ----- | -------------------------------------- |
| `cat` | 312       | 2     | 2: cat                                 |
| `dog` | 314       | 4     | 2: cat · 4: dog                        |
| `map` | 318       | 3     | 2: cat · 3: map · 4: dog               |
| `fig` | 310       | 0     | 0: fig · 2: cat · 3: map · 4: dog      |
| `sun` | 342       | 2     | 0: fig · 2: cat, sun · 3: map · 4: dog |

`sun` lands in bucket 2, where `cat` already is. That is a **collision**: two keys, one bucket. Collisions are normal, because there are far more words than buckets. This table keeps a short list in each bucket and adds to it. That is called **chaining**.

Now look up `sun`. Its hash is 342, so go to bucket 2 and compare with `cat`, then `sun`. Two comparisons, not five.

Real maps also grow. When there is about one entry for each bucket, the map makes a bigger bucket array and puts every key in again. So the average chain stays short, and a lookup is O(1) on average. "On average" assumes the hash spreads the keys.

## Bad hashes cluster

Look up `act` in the same set. Its hash is also 312, because a sum does not care about order. Every anagram of `cat` lands in bucket 2, forever. The toy hash is stable, but it spreads badly.

Rules that look reasonable can be worse. Put 10,000 English words from a word list into 16 buckets, with three different hashes. With a perfect spread, each bucket holds 625 words. Here is the fullest bucket for each one:

| Hash         | Fullest bucket |
| ------------ | -------------- |
| First letter | 2,009          |
| Word length  | 1,342          |
| djb2 (below) | 693            |

The first letter clusters because "s" and "c" are two of the most common first letters, and both land in bucket 3 (115 % 16 and 99 % 16 are both 3). Length clusters because most words have 7 to 12 letters. A lookup in the fullest bucket compares up to 2,009 strings. With a bad enough hash, the map becomes a list, and lookup is O(n) again.

Spreading has a cost too: it throws away order. A hash table can't tell you which word comes after "map", or list every word from "c" to "d". For those questions, keep the data sorted and halve the search, as the [essay on halving the search](/essays/halving-the-search) shows.

## A real string hash

djb2 is a small, well-known string hash. Start at 5381. For each character, multiply by 33 and add the character code:

```ts
function djb2(text: string): number {
  let hash = 5381;
  for (let i = 0; i < text.length; i++) {
    hash = (Math.imul(hash, 33) + text.charCodeAt(i)) >>> 0;
  }
  return hash;
}

console.log(djb2("cat")); // 193488125
console.log(djb2("act")); // 193486013
```

The multiply makes each character's position matter, so `cat` and `act` no longer collide.

Two details exist because of JavaScript numbers. A number is a 64-bit float, and it holds integers exactly only up to 2⁵³. With a plain `hash * 33 + code`, the hash passes that limit after nine characters. For `"internationalization"` it gets to about 1.26 × 10³⁴. At that size the low bits are lost, and `%` reads the low bits.

`Math.imul(a, b)` multiplies as 32-bit integers and keeps only the low 32 bits, as C does. For small values it gives the same result as `*`. For big ones, the 32-bit result can come out negative, because the top bit is a sign bit.

`>>> 0` fixes the sign. It is an unsigned right shift by zero places. It changes no bits, but it reads the 32 bits as an unsigned number from 0 to 4,294,967,295. So `(-1) >>> 0` is 4294967295. This matters for buckets, because `%` keeps the sign: `-7 % 4` is `-3`, and `buckets[-3]` is `undefined`.

FNV-1a is another common 32-bit choice. Both are fast, and neither mixes much: djb2 gives `room-1` and `room-2` the numbers 434270240 and 434270241. That is fine for a table, but not when an attacker can choose the keys.

## Same key, same place

Stability is useful outside of maps. Say each user gets an avatar color from their username:

```ts
const COLORS = ["teal", "coral", "plum", "gold", "slate", "moss"];

function avatarColor(username: string): string {
  return COLORS[djb2(username) % COLORS.length];
}

avatarColor("ada"); // "coral"
avatarColor("linus"); // "teal"
avatarColor("ken"); // "moss"
```

There is no table of colors to store or sync. Each server and each browser computes the same color for `ada`, today and next year.

The same idea puts users into groups. Hash a user ID into a fixed number of groups, and a user lands in the same group every time, with no stored state. The group comes from the input, not from memory.

## A fingerprint for content

A hash can also stand for a whole file. A **content hash** reads every byte and returns a short fingerprint. Two files with the same bytes always get the same fingerprint. Two different files get different fingerprints, almost certainly, if the hash is strong.

Browsers, Bun and Node have SHA-256 in `crypto.subtle`:

```ts
async function sha256(bytes: BufferSource): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

const enc = new TextEncoder();
await sha256(enc.encode("hello")); // "2cf24dba…938b9824"
await sha256(enc.encode("hellp")); // "fdd7585e…08aa4ce7"
```

One changed letter changes the whole digest. So to check whether two photos are the same file, compare their 64-character digests, even when the photos are on different machines. Git names files by their content this way, and build tools put a content hash in file names so a browser cache never serves an old file.

## When the bucket count changes

`hash % n` has one weak point: `n`. Say you put chat rooms on 4 servers with `djb2(room) % 4`. Then you add a fifth server and change to `% 5`.

For 1,000 rooms, from `room-1` to `room-1000`, 800 rooms change server. A fair move would send about 200 rooms to the new server and leave the others in place. If one of the 4 servers goes down and you change to `% 3`, 749 rooms move. Each move can mean a reconnect or a cold cache.

The cause is that `% 4` and `% 5` agree only by chance. Changing `n` changes the answer for most keys. Some schemes move only about the fair share of keys when a server comes or goes. Consistent hashing and rendezvous hashing are two to look up.

## Not a lock, not a name

A hash is not encryption. Encryption has a key and can be reversed. A hash can't. But that does not make it secret: if the input is a four-digit PIN, anyone can hash all 10,000 options and find the match.

A hash is also not unique. There are only 2³² djb2 values and no limit on strings, so some strings must share a number. They are easy to find:

```ts
djb2("Ab"); // 5862152
djb2("BA"); // 5862152
```

That is why a `Map` still compares keys after it finds the bucket, and why `WordSet` calls `includes`. The hash picks the bucket. Equality, as the [essay on what equal means](/essays/what-equal-means) describes it, decides the match. For SHA-256, nobody has found a collision, so a matching digest is safe to trust for "same content". For a 32-bit hash, it is only a hint.

## Where the questions use this

- [Feature flags](/q/FLG) starts as a store of on and off switches. It grows into features for some users and not others, and the same user must always get the same answer.
- [URL shortener](/q/URL) is about short, stable names for long keys, and about cheap lookups as the features grow.
- [Duplicate files](/q/DFL) uses fingerprints on a file system, where each read costs time.
- [Consistent hashing](/q/HSH) starts where the section on changing the bucket count stops.

## To sum up

A hash turns a key into a number, and the number picks a bucket. It must be stable, and it should spread keys evenly. A bad hash, such as the first letter, makes lookups slow. In JavaScript, `Math.imul` and `>>> 0` keep a hash in 32 bits and positive. Stable hashes give assignment with no stored state, and strong hashes give fingerprints. `hash % n` moves most keys when `n` changes. A hash is not encryption and not unique, so equality still decides the match.

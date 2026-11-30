export const SAMPLE_BANK = `# Bank

Header text that isn't a question.

## Q02 · Counter
**Topic:** Hash maps
**Difficulty:** Medium
**Kind:** Build
**Skills:** maps, sorting

Build a counter.

### Level 1 · Count
#### Prompt
Implement \`count(word)\`.

\`\`\`ts
// a fence with a rule-looking line
---
\`\`\`

#### Hints
1. Use a \`Map\`.
2. Default to 0
   when missing.

#### Model answer
\`\`\`ts
const m = new Map<string, number>();
\`\`\`

### Level 2 · Top
#### Prompt
Return the top word.

#### Hints
- Sort.

#### Model answer
Sort by count.

---

## Q01 · Pairs
**Topic:** Arrays
**Difficulty:** Easy
**Kind:** Classic
**Skills:** maps, arrays

### Level 1 · Find a pair
#### Prompt
Find two numbers that sum to a target.

#### Hints
1. Hash the complements.

#### Model answer
One pass with a Map.

---
`;

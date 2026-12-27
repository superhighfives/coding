# Forms are state with opinions

**In short:** A form is a few values plus rules about them: what is wrong, what has changed, and whether a request is running. Keep the values as the one source of truth, and work out the rest while rendering.
**Minutes:** 10
**Reading:** state, components-and-props
**Practice:** LST, SGN, NTF
**Kind:** UI

## The short version

A form is a few values in state, and the rest, such as its errors, is computed from those values on each render. What you need to know:

- A **controlled** input shows a value from state, and each keystroke asks React to change it. Keep all the fields in one object.
- Errors are derived. Call `validate(values)` in render. If you store its result, the message goes stale when a field changes.
- What the user has seen is state: `touched` for each field, and `submitted`. Use them to decide when to show an error.
- Submit is an event. Call `event.preventDefault()`, block a double submit with `pending`, keep the values on failure, and reset on success.
- Use `<form>`, `<label htmlFor>` and a real submit button. Inside a form, a `<button>` with no `type` submits it.

```tsx
validate({ title: "Party", start: "2026-12-10", end: "2026-12-08" });
// { end: "End on or after the start date." }

const errors = validate(values); // in render, not in state
const shown = (field: Field) =>
  touched[field] || submitted ? errors[field] : undefined;
```

---

Most screens have a form somewhere. Forms look easy, so people start typing at once. Twenty minutes later, they have six `useState` calls, an error that will not go away, and a button that sends the request twice.

The values the user types are the state. Everything else is an opinion about those values: "this field is wrong", "this form has changed", "you can submit now". Opinions are calculations. Store the values, and compute the opinions on each render.

This essay builds one form to show it: a "create event" form with a title, a start date and an end date.

## Controlled inputs, and where the values live

A **controlled** input shows a value from state, and each keystroke asks React to change it. The [state reading](/read/state) covers the pattern. The question here is the shape of the state.

The first idea is one `useState` for each field:

```tsx
const [title, setTitle] = useState("");
const [start, setStart] = useState("");
const [end, setEnd] = useState("");
```

For fields that never act together, this is fine. But form fields usually do act together. You validate, send and clear them together, and each of those jobs must list every field.

One object keeps them as one value:

```tsx
type EventValues = { title: string; start: string; end: string };
type Field = keyof EventValues;
const EMPTY: EventValues = { title: "", start: "", end: "" };

const [values, setValues] = useState(EMPTY);

function update(field: Field, value: string) {
  setValues((v) => ({ ...v, [field]: value }));
}
```

Now "clear the form" is `setValues(EMPTY)`, and a typo such as `update("tilte", …)` is a type error.

The state reading suggests splitting an object where one field changes often. That advice is about cost, and copying three short strings is cheap. The gain is that the form has one value.

## Errors are derived, not stored

Write the rules as a plain function outside the component. It takes the values and returns a message for each field that is wrong:

```tsx
type Errors = Partial<Record<Field, string>>;

function validate(v: EventValues): Errors {
  const errors: Errors = {};
  if (!v.title.trim()) errors.title = "Give the event a title.";
  if (!v.start) errors.start = "Choose a start date.";
  if (!v.end) errors.end = "Choose an end date.";
  else if (v.end < v.start) errors.end = "End on or after the start date.";
  return errors;
}
```

A date input gives its value as a `"YYYY-MM-DD"` string. Strings in that format sort in date order, so `<` compares the dates with no parsing.

The function has no React in it, so you can test it with plain values. The common mistake is to call it once, on submit, and store the result:

```tsx
const [errors, setErrors] = useState<Errors>({});

function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
  event.preventDefault();
  setErrors(validate(values));
}
```

Trace it. The user picks dates in the wrong order, submits, then fixes the start date:

| Step                     | `start`    | `end`      | `errors.end` (state) | Correct message |
| ------------------------ | ---------- | ---------- | -------------------- | --------------- |
| 1. Pick both dates       | 2026-12-10 | 2026-12-08 | (none)               | (none yet)      |
| 2. Submit                | 2026-12-10 | 2026-12-08 | "End on or after…"   | "End on or…"    |
| 3. Change start to 12-05 | 2026-12-05 | 2026-12-08 | "End on or after…"   | (none)          |

In step 3, the dates are in order, but the error stays. The stored errors are a copy of an old calculation, and nothing told the copy that `start` changed.

The usual patch is "clear a field's error when that field changes". That fails here too. The user changed `start`, but the error is on `end`. A rule that reads two fields breaks every patch that thinks in one field.

The fix is to delete the state and call the function in render:

```tsx
const errors = validate(values);
```

Now the error is right in every render. This is the rule from [the essay on where state lives](/essays/where-state-lives) again: two things that must agree will drift apart, so keep one and derive the other. A derived value must not go in an effect either. [The essay on effects](/essays/effects-are-for-syncing) traces why that costs an extra render with a wrong value.

## When to show an error is a small piece of state

Derived errors have one problem. On the first render, every field is empty, so every field is wrong. Nobody wants a form that opens covered in red.

So the form needs one more fact, and only the user can supply it: has the person finished with this field yet? That is new information, so it is state. Two small pieces cover most designs:

```tsx
const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
const [submitted, setSubmitted] = useState(false);

const errors = validate(values);
const shown = (field: Field) =>
  touched[field] || submitted ? errors[field] : undefined;
```

A field is touched when it loses focus: `onBlur={() => setTouched((t) => ({ ...t, title: true }))}`. A submit sets `submitted` to true, so an error shows on a field the user skipped.

`errors` says what is wrong. `touched` and `submitted` say what the user has seen. No message is stored, so none can go stale.

Other opinions follow the same pattern. "Is the form valid?" is `Object.keys(errors).length === 0`. "Has the user changed anything?" compares the values with where they started:

```tsx
const FIELDS: Field[] = ["title", "start", "end"];
const dirty = FIELDS.some((field) => values[field] !== EMPTY[field]);
```

Use `dirty` to turn on a "Discard" button, or to warn before the user leaves.

## Submit is an event, with a pending state

Sending the form is something the user did, so it goes in the submit handler, not in an effect. While the request runs, the form needs to know, so `pending` is state:

```tsx
async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
  event.preventDefault();
  if (pending) return;
  setSubmitted(true);
  if (Object.keys(errors).length > 0) return;

  setPending(true);
  setFailed(false);
  try {
    await onCreate({ ...values, title: values.title.trim() });
    setValues(EMPTY);
    setTouched({});
    setSubmitted(false);
  } catch {
    setFailed(true);
  } finally {
    setPending(false);
  }
}
```

A few decisions in that handler matter:

- **`event.preventDefault()`** stops the browser from loading a new page and losing the state.
- **Two guards against a double submit.** The button gets `disabled={pending}`, so the user can see that the request has started. The `if (pending) return` line protects the request in code, so a second path to submit cannot start a second request.
- **On failure, keep the values.** A message with `role="alert"` tells the user, and the screen reader, what went wrong. Nobody should have to type the form again.
- **On success, reset.** The values go back to `EMPTY`, and `touched` and `submitted` go back too. If you forget those two, the empty form shows every error at once.

The [state reading](/read/state) shows another way to reset: give the form a new `key`, and React starts it fresh.

## Let the HTML do the work

The browser already knows a lot about forms. Use its elements and you get keyboard and screen reader behavior with no code.

```tsx
<form onSubmit={handleSubmit} noValidate>
  <label htmlFor={`${id}-title`}>Title</label>
  <input
    id={`${id}-title`}
    required
    value={values.title}
    onChange={(e) => update("title", e.target.value)}
    onBlur={() => setTouched((t) => ({ ...t, title: true }))}
    aria-invalid={titleError ? true : undefined}
    aria-describedby={titleError ? `${id}-title-error` : undefined}
  />
  {titleError && <p id={`${id}-title-error`}>{titleError}</p>}
  {/* …the two date fields follow the same shape, with type="date"… */}
  <button type="submit" disabled={pending}>
    {pending ? "Creating…" : "Create event"}
  </button>
</form>;
```

Here `titleError` is `shown("title")`, and `id` comes from `useId()`, so two copies of the form on one page don't share ids. Here is what each part gives you:

- **`<form onSubmit>`** makes Enter in a text field submit the form. The button needs no `onClick`, so Enter and a click run the same code.
- **`<label htmlFor>`** gives the input its accessible name, so a screen reader says "Title, edit text". A click on the label moves focus to the input. A placeholder is not a label: it goes away when the user types.
- **`type`** picks the control. `type="date"` gives a date picker with keyboard support, and `type="email"` gives a phone keyboard with an @ key.
- **`required`** tells assistive technology that the field is required. This form shows its own messages, so `noValidate` stops the browser's popups from competing with them. The `required` attribute is still useful for screen readers.
- **`aria-invalid` and `aria-describedby`** connect the error to the field. A screen reader reads the message when focus moves to the field.

One trap: inside a form, a `<button>` with no `type` is a submit button. A "Discard" button in the same form must say `type="button"`, or a click on it submits the form.

If the codebase has its own input component, read it first. The [components and props reading](/read/components-and-props) shows a wrapper that passes native props through, so `id`, `required` and `aria-*` already work. [The essay on components](/essays/components-are-functions) explains why you should not add a prop for each new need.

## React 19 form actions

React 19 adds another model. You give the form a function as its `action`. React calls it with the form's `FormData`, and `useActionState` tracks the result and the pending state. Here is a short feedback form with a rating and a comment:

```tsx
const [message, formAction, isPending] = useActionState(
  async (_previous: string, formData: FormData) => {
    const rating = Number(formData.get("rating"));
    const comment = String(formData.get("comment") ?? "");
    await sendFeedback(rating, comment);
    return "Thanks for the feedback.";
  },
  "",
);
```

The form uses `<form action={formAction}>`, and the inputs are uncontrolled, with a `name` on each one. After a successful action, React resets the form's uncontrolled fields.

This fits a form with no live rules, where you read the values once, at submit. When errors must update as the user types, you need the values in state anyway. Pick one model for a form, and say why.

## When time is short

In a coding interview, or any time you have a short window to build this or explain it to someone:

- **Write the state first.** List the values, then ask of each new idea, "Can I compute this from the values?" Errors, valid and changed usually can. Touched, submitted and pending usually cannot.
- **Start with the semantic elements.** A `<form>`, a `<label>` for each input and a real submit button take a minute to write.
- **Test the unhappy path by hand.** Submit the empty form, fix one field, and click submit twice fast.

[LST](/q/LST) starts with one input and a button, which is the smallest form there is. [SGN](/q/SGN) is a full form that grows level by level, so plan the state before you write JSX. [NTF](/q/NTF) is a settings page with Save and Cancel, and its description names the hard part.

A form has many opinions. When each one comes from the values, the opinions always agree with each other and with what the user typed.

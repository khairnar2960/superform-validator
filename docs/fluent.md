# Fluent `v` Builder & Standard Schema v1

`superform-validator/fluent` (also re-exported from `superform-validator`) provides a tree-shakeable, Zod-style fluent schema builder with **Standard Schema v1** (`~standard`) support and zero `any` types.

---

## Basic Usage

```ts
import { v, ValidationError, type InferFluent } from 'superform-validator/fluent';

const UserSchema = v.object({
  id: v.string().uuid(),
  email: v.string().trim().lowercase().email(),
  age: v.number({ coerce: true }).int().min(18).max(120),
  role: v.enum(['user', 'admin'] as const).default('user'),
  bio: v.string().max(200).optional(),
});

type User = InferFluent<typeof UserSchema>;

// Throws ValidationError on failure
const user = UserSchema.parse({
  id: '0190f123-4567-7abc-8def-0123456789ab',
  email: '  USER@EXAMPLE.COM ',
  age: '25',
});

// Non-throwing
const result = UserSchema.safeParse({ id: 'bad' });
if (!result.success) {
  console.log(result.issues);
}
```

---

## Primitives & Chainable Methods

### `v.string()`

- **Transforms**: `.trim()`, `.lowercase()`, `.uppercase()`
- **Length**: `.min(n, msg?)`, `.max(n, msg?)`, `.length(n, msg?)`, `.nonempty(msg?)`
- **Formats & Identifiers**: `.email()`, `.url()`, `.urlSecure()`, `.uuid()`, `.ulid()`, `.cuid2()`, `.nanoid()`, `.ip()`, `.ipv4()`, `.ipv6()`, `.jwt()`, `.base64()`, `.hex()`, `.hexColor()`, `.creditCard()`, `.e164()`, `.slug()`
- **Matching**: `.regex(pattern, msg?)`, `.startsWith(prefix, msg?)`, `.endsWith(suffix, msg?)`, `.includes(substr, msg?)`

### `v.number({ coerce?: boolean })`

- **Checks**: `.int()`, `.safe()`, `.finite()`, `.positive()`, `.negative()`, `.min(n)`, `.max(n)`, `.gt(n)`, `.gte(n)`, `.lt(n)`, `.lte(n)`, `.multipleOf(n)`

### `v.boolean({ coerce?: boolean })`

- Accepts `boolean` (or `'true'`/`'false'`/`'1'`/`'0'`/`1`/`0` when `coerce: true`).

### `v.date()`

- Accepts `Date` instances or ISO/parsable date strings/timestamps and normalizes to `Date`.
- **Bounds**: `.min(date, msg?)`, `.max(date, msg?)`

### `v.literal(val)`, `v.enum(values)`, `v.unknown()`

- `v.literal('active')` — exact match against `string | number | boolean | null`.
- `v.enum(['admin', 'user', 'guest'] as const)` — string union enum.
- `v.unknown()` — accepts any value without narrowing.

---

## Collections & Combinators

- **`v.array(itemSchema)`**: `.min(n)`, `.max(n)`, `.nonempty()`
- **`v.object(shape)`**:
  - `.strip()` _(default)_ — strips unknown keys.
  - `.strict()` — fails with `unrecognized_keys` if unknown keys are present.
  - `.passthrough()` — preserves unknown keys in output.
  - `.partial()`, `.pick(keys)`, `.omit(keys)`, `.extend(extraShape)`
- **`v.record(valueSchema)`**: validates `Record<string, V>`.
- **`v.tuple([s1, s2, ...])`**: fixed-length typed tuples.
- **`v.union([s1, s2, ...])`**: tries each branch in order.
- **`v.discriminatedUnion('type', [...])`**: fast O(1) dispatch on a literal discriminator key.

---

## Shared Schema Modifiers

Available on every `BaseSchema`:

- `.optional()` → `T | undefined`
- `.nullable()` → `T | null`
- `.default(value | () => value)` → provides fallback when `input === undefined`
- `.transform((val) => nextVal)` → maps validated output to a new type
- `.refine(predicate, message?, code?)` → sync or async custom check (use `.parseAsync()` / `.safeParseAsync()` for async refinements)

---

## Sync & Async Execution

- `schema.parse(input)` / `schema.safeParse(input)` — synchronous validation.
- `await schema.parseAsync(input)` / `await schema.safeParseAsync(input)` — supports async `.refine(...)`.

---

## Standard Schema v1 (`~standard`)

Every `v` schema implements `StandardSchemaV1` (`~standard.version === 1`, `~standard.vendor === 'superform-validator'`), so it works directly with Standard Schema-compatible tools such as tRPC, TanStack Form, Hono, and React Hook Form:

```ts
const output = await UserSchema['~standard'].validate(payload);
if ('issues' in output) {
  console.error(output.issues);
} else {
  console.log(output.value);
}
```

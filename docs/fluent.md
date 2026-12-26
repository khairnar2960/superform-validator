# Fluent `v` Builder & Standard Schema v1

`superform-validator/fluent` (also exported from `superform-validator`) provides a tree-shakeable, Zod-style fluent schema builder with **Standard Schema v1** (`~standard`) support and zero `any` types.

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

## Object Modes & Utilities

- `schema.strip()` _(default)_: strips unknown keys.
- `schema.strict()`: fails with `unrecognized_keys` if unknown keys are passed.
- `schema.passthrough()`: keeps unknown keys in the output.
- `schema.partial()`, `schema.pick(['email'])`, `schema.omit(['bio'])`, `schema.extend({ ... })`.

## Unions, Tuples, Records & Async Refinements

```ts
const EventSchema = v.discriminatedUnion('type', [
  v.object({ type: v.literal('click'), x: v.number(), y: v.number() }),
  v.object({ type: v.literal('keypress'), key: v.string() }),
]);

const AsyncUsername = v
  .string()
  .min(3)
  .refine(async (name) => !(await checkTaken(name)), 'Username taken');

const checked = await AsyncUsername.safeParseAsync('alice');
```

## Standard Schema v1 (`~standard`)

Every `v` schema implements `StandardSchemaV1` (`~standard.version === 1`, `~standard.vendor === 'superform-validator'`), so you can pass it directly to Standard Schema-compatible routers and form libraries (tRPC, TanStack Form, Hono, React Hook Form).

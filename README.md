# SuperForm Validator

**One zero-dependency validation library for everything**: Laravel-style **string rules**, declarative **object schemas**, and a tree-shakeable Zod-like **fluent builder (`v`)** — with first-party **Native HTML Forms**, **Express.js (`ValidatedRequest`)**, **React hooks (`useForm`, `useController`)**, and **Standard Schema v1** built right in.

[![Run Tests](https://github.com/khairnar2960/superform-validator/actions/workflows/test-runner.yaml/badge.svg)](https://github.com/khairnar2960/superform-validator/actions/workflows/test-runner.yaml)
![npm](https://img.shields.io/npm/v/superform-validator)
![npm unpacked size](https://img.shields.io/npm/unpacked-size/superform-validator)
![npm](https://img.shields.io/npm/l/superform-validator)
![node-current](https://img.shields.io/node/v/superform-validator)
![GitHub Downloads (all assets, all releases)](https://img.shields.io/github/downloads/khairnar2960/superform-validator/total)
![jsDelivr hits (npm)](https://img.shields.io/jsdelivr/npm/hy/superform-validator)
![npm](https://img.shields.io/npm/dy/superform-validator)

---

## Why Switch to SuperForm Validator?

Most projects end up stitching together 3–4 separate packages (`zod` + `@hookform/resolvers` + `express-zod-middleware` + custom DOM/masking helpers). **SuperForm Validator replaces them with one cohesive, zero-dependency, 100% type-safe package:**

| Feature                                                  | **SuperForm v3** |   **Zod**    | **Valibot**  |   **Yup**    | **ValidatorJS** |
| -------------------------------------------------------- | :--------------: | :----------: | :----------: | :----------: | :-------------: |
| **Fluent Builder (`v.string().email()`)**                |        ✅        |      ✅      |      ✅      |      ✅      |       ❌        |
| **String Rules (`'require\|email\|cast::lower'`)**       |        ✅        |      ❌      |      ❌      |      ❌      |       ✅        |
| **Object Schemas (`{ require: true, email: true }`)**    |        ✅        |      ❌      |      ❌      |      ❌      |       ❌        |
| **100% Type Inference (Zero `any` in `src/`)**           |        ✅        |      ✅      |      ✅      |      ⚠️      |       ❌        |
| **Standard Schema v1 (`~standard`)**                     |        ✅        |      ✅      |      ✅      |      ✅      |       ❌        |
| **Pre/Post Processors (`trim`, `cast`, `case`, `math`)** |   ✅ Built-in    |  ⚠️ Manual   |  ⚠️ Manual   |  ⚠️ Manual   |       ❌        |
| **First-Party Express (`ValidatedRequest`)**             |  ✅ `./express`  | ❌ 3rd-party | ❌ 3rd-party | ❌ 3rd-party |       ❌        |
| **First-Party React (`useForm`, `useController`)**       |   ✅ `./react`   | ❌ 3rd-party | ❌ 3rd-party | ❌ 3rd-party |       ❌        |
| **Native HTML Form Live DOM Engine**                     | ✅ `./dom` / UMD |      ❌      |      ❌      |      ❌      |       ❌        |
| **Dual Native ESM + CJS + Browser UMD**                  |        ✅        |      ✅      |      ✅      |      ✅      |       ⚠️        |
| **Zero Runtime Dependencies**                            |        ✅        |      ✅      |      ✅      |      ❌      |       ✅        |

---

## Installation

```bash
npm install superform-validator
```

### Requirements

- **Node.js**: `>= 22.22.2` (tested on Node 22, 24, and 26)
- **React** _(optional, for `superform-validator/react`)_: `react >= 18`, `react-dom >= 18`
- **Express** _(optional, for `superform-validator/express`)_: `@types/express ^5.0.3` (for TypeScript)

### Package Entry Points

| Import Path                          | Use Case                                                                                         |
| ------------------------------------ | ------------------------------------------------------------------------------------------------ |
| `superform-validator`                | Core engine, `InferSchema`, `v` fluent builder, `RuleRegistry`                                   |
| `superform-validator/fluent`         | Tree-shakeable `v` fluent builder & Standard Schema only (~21 KB unminified)                     |
| `superform-validator/express`        | `validateBody`, `validateParams`, `validateQuery`, `withValidated`, `plugin`, `ValidatedRequest` |
| `superform-validator/express/fluent` | Tree-shakeable Express middleware & `withValidatedFluent` for `v` fluent schemas only (~2.1 KB)  |
| `superform-validator/react`          | `useForm`, `useController`, `useValidator`, `validate`                                           |
| `superform-validator/react/fluent`   | Tree-shakeable React `useForm` & `validate` for `v` fluent schemas only (~6.6 KB)                |
| `superform-validator/dom`            | Native HTML `<form>` live validator (`init`)                                                     |

---

## Quick Start

### 1. Fluent `v` Builder (Tree-Shakeable & Standard Schema v1)

```ts
import { v, type InferFluent } from 'superform-validator/fluent';

const UserSchema = v.object({
  email: v.string().trim().lowercase().email(),
  age: v.number({ coerce: true }).int().min(18),
  role: v.enum(['user', 'admin'] as const).default('user'),
});

type User = InferFluent<typeof UserSchema>;
// { email: string; age: number; role: 'user' | 'admin' }

const user = UserSchema.parse({ email: '  ALICE@Example.COM ', age: '24' });
// -> { email: 'alice@example.com', age: 24, role: 'user' }
```

### 2. String & Object Schemas with `InferSchema<T>`

```ts
import { parseSchema, validate, type InferSchema } from 'superform-validator';

const signupSchema = {
  email: 'require|email|case::lower',
  age: 'require|integer|minInt(18)|cast::integer',
  bio: 'string|maxLength(200)',
} as const;

type Signup = InferSchema<typeof signupSchema>;
// { email: string; age: number; bio?: string }

const result = await validate(parseSchema(signupSchema), {
  email: 'USER@EXAMPLE.COM',
  age: '21',
});
```

### 3. Express.js with Typed `withValidated` & `ValidatedRequest`

Works with both string/object schemas and fluent `v` schemas:

```ts
import express from 'express';
import { validateBody, validateParams, withValidated } from 'superform-validator/express';

const paramsSchema = { id: 'require|integer|cast::integer' } as const;
const bodySchema = {
  email: 'require|email|case::lower',
  age: 'require|integer|cast::integer',
} as const;

const app = express();
app.use(express.json());

app.put(
  '/users/:id',
  validateParams(paramsSchema),
  validateBody(bodySchema),
  withValidated<{ params: typeof paramsSchema; body: typeof bodySchema }>((req, res) => {
    const id = req.validated.params.id; // number
    const email = req.validated.body.email; // string
    const age = req.validated.body.age; // number
    res.json({ id, email, age });
  }),
);
```

### 4. React Hooks (`useForm`, `useController`, `useValidator`)

```tsx
import { useForm } from 'superform-validator/react';

const schema = {
  email: 'require|email',
  age: 'require|integer|cast::integer',
} as const;

export function SignupForm() {
  const { register, handleSubmit, errors } = useForm(schema, {
    initialValues: { email: '', age: '' },
  });

  return (
    <form
      onSubmit={handleSubmit((data) => {
        // data is typed: { email: string; age: number }
        console.log(data.email, data.age);
      })}
    >
      <input {...register('email')} />
      {errors.email && <span>{errors.email}</span>}
      <input {...register('age')} />
      {errors.age && <span>{errors.age}</span>}
      <button type="submit">Submit</button>
    </form>
  );
}
```

### 5. Native HTML Forms (CDN / Browser UMD)

```html
<script src="https://cdn.jsdelivr.net/npm/superform-validator@latest/dist/form-validator.min.js"></script>
<script>
  const validator = FormValidator.init('#myForm', {
    email: 'require|email',
    password: 'require|strongPassword',
  });
  validator.enableLiveValidation(['blur', 'change']);
</script>
```

---

## Built-in Capabilities (177+ Rules & Processors)

- **139 Validation Rules**: `field` (`requireIf`, `match`, `atLeastOne`, `onlyOne`, `allOrNone`), `string` (`email`, `url`, `uuid`, `ulid`, `cuid2`, `nanoid`, `ip`/`ipv4`/`ipv6`, `jwt`, `base64`, `hex`, `hexColor`, `creditCard`, `e164`, `strongPassword`, `slug`, `json`, `pincode`, `pan`, `ifsc`), `number`/`integer`/`float` (`safe`, `finite`, `even`, `odd`, `gt`/`gte`/`lt`/`lte`, `latitude`/`longitude`), `boolean` (`strict`, `truthy`, `falsy`), `date`/`time`/`datetime` (`iso`, `before`, `after`, `between`, `past`, `future`), `array` (`unique`, `of`, `minItems`, `maxItems`), `object` (`hasKeys`, `onlyKeys`, `deepIncludes`, `isPlain`), and `file` (`minFiles`, `maxFiles`, `minFileSize`, `maxFileSize`, `fileAccepts`, `imageOnly`).
- **38 Pre/Post Processors**: `trim`, `case` (`camel`, `kebab`, `snake`, `pascal`, `lower`, `upper`, `capitalize`), `cast` (`integer`, `float`, `boolean`, `string`, `toJson`, `fromJson`), and `math` (`ceil`, `floor`, `round`, `toFixed`).
- **Template Error Formatter**: `ErrorFormatter.format('@{user.name || "Guest" | capitalize}', data)`.

---

## Documentation & Examples

- [API Reference](./docs/api-reference.md)
- [Fluent `v` Builder & Standard Schema](./docs/fluent.md)
- [Migrating from v2 to v3](./docs/migration-v3.md)
- [Express.js Integration Guide](./docs/express.md)
- [React Hooks Guide](./docs/react.md) & [React Examples](./docs/react-examples.md)
- [HTML Form Validator](./docs/html-form.md)
- [Custom Rule Registration](./docs/custom-rules.md)
- [Error Formatter Guide](./docs/error-formatter.md)
- [Complete Rules & Processors Reference](./docs/rules-and-processors.md)
- [Contributing Guide](./CONTRIBUTING.md)
- Runnable examples in [`examples/`](./examples)

---

If **SuperForm Validator** saves you boilerplate or replaces multiple validation packages in your stack, please consider giving it a **Star** on GitHub!

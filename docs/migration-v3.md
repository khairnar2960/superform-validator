# Migrating from v2.x to v3.0.0

## 1. Minimum Node.js Version (`>= 22.22.2`)

`superform-validator` v3 drops support for EOL Node.js 18 and 20 and targets **Node.js 22.22.2+, 24.x, and 26.x**.

## 2. TypeScript Improvements & Breaking Type Changes

- **Zero `any` in public APIs**: Unknown input values are typed as `unknown` instead of `any` (`validateField`, `InvalidCallback`, `Core` type guards).
- **`ReactValidationResult<T>` is now a discriminated union**:
  ```ts
  const res = await validate(schema, values);
  if (res.valid) {
    // res.validated is guaranteed defined and strongly typed
    console.log(res.validated);
  } else {
    // res.errors is guaranteed defined
    console.log(res.errors);
  }
  ```
- **Express `ValidatedRequest` & `InferSchema<T>`**:
  - Use `as const` on string/object schemas to infer `req.validated.body`, `req.validated.params`, and `req.validated.query`.
  - Chaining `validateParams()` + `validateBody()` now **merges** `req.validated` instead of overwriting previous keys.

## 3. New Tree-Shakeable Entry Points

| Entry Point                          | Purpose                                                        |
| ------------------------------------ | -------------------------------------------------------------- |
| `superform-validator/fluent`         | Zod-like `v` fluent builder + Standard Schema v1 (`~standard`) |
| `superform-validator/express/fluent` | Lightweight Express middleware for `v` schemas (~1.7 KB)       |
| `superform-validator/react/fluent`   | Lightweight React hooks for `v` schemas (~4.7 KB)              |
| `superform-validator/dom`            | Standalone HTML `<form>` live validator (`init`)               |

All entry points now ship proper **dual ESM (`.js` / `.d.ts`) and CJS (`.cjs` / `.d.cts`)** builds.

## 4. Stricter Rules & Security Hardening

- **`ip` / `ipv4` / `ipv6`**: IPv4 now enforces `0–255` octets; IPv6 uses a linear-time parser (fixes ReDoS and rejects invalid strings like `a:1`).
- **DOM `Validator.renderErrors()`**: Renders error messages via `textContent` instead of `innerHTML` (prevents DOM XSS) and escapes CSS selectors.
- **Prototype-pollution & depth guards**: `ErrorFormatter`, React `setAt`/`unsetAt`, `parseSchema`, and `validate` block `__proto__`/`constructor`/`prototype` keys and enforce recursion depth limits (`MAX_VALIDATION_DEPTH = 32`, `MAX_FLUENT_DEPTH = 64`).

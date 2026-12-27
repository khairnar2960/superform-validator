# API Reference

Complete reference of all public entry points and exports in `superform-validator` v3.

---

## Entry Points

| Import Path                          | Environment               | Purpose                                                                                          |
| :----------------------------------- | :------------------------ | :----------------------------------------------------------------------------------------------- |
| `superform-validator`                | Node / Browser / Bundlers | Core engine, `RuleRegistry`, functional helpers, `v` fluent builder, TypeScript inference        |
| `superform-validator/fluent`         | Node / Browser / Bundlers | Tree-shakeable `v` fluent builder & `StandardSchemaV1` only                                      |
| `superform-validator/express`        | Express.js (Node)         | `validateBody`, `validateParams`, `validateQuery`, `withValidated`, `plugin`, `ValidatedRequest` |
| `superform-validator/express/fluent` | Express.js (Node)         | Tree-shakeable fluent-only middleware & `withValidatedFluent`                                    |
| `superform-validator/react`          | React 18+ / 19+           | `useForm`, `useValidator`, `useController`, `validate`, `InferSchema`                            |
| `superform-validator/react/fluent`   | React 18+ / 19+           | Tree-shakeable fluent-only `useForm` & `validate`                                                |
| `superform-validator/dom`            | Browser                   | `init` and `createDomRegistry` for HTML `<form>` validation                                      |

---

## Core (`superform-validator`)

### Schema Compilation & Validation

- `parseSchema(rawSchema, registry?)` — Compiles a `RawSchema` (`Record<string, SchemaField | string>`) into a `ParsedSchema`. Uses `defaultRegistry` unless a custom `RuleRegistry` is provided.
- `validate(parsedSchema, data)` — Asynchronously validates `data` against `parsedSchema`, returning `Promise<Record<string, ValidationResponse>>`.
- `validateField(field, rules, value, data, customMessages?)` — Validates a single field with its compiled rules.
- `runFluentValidation(schema, data)` — Runs a fluent `BaseSchema` and returns `UnifiedValidationResult<T>`.

### Tree-Shakeable Registry & Custom Rules

- `createRegistry(items?)` — Creates an isolated `RuleRegistry` instance populated with the given `BaseRule | Processor` items.
- `defineRule(type, ...functions)` — Creates a `BaseRule` from one or more `RuleFunctionSchema` definitions without subclassing.
- `defineProcessor(type, isPreprocessor, ...functions)` — Creates a `Processor` without subclassing.
- `registerRule(schema, type?)` — Registers a custom rule on `defaultRegistry`.
- `RuleRegistry`, `defaultRegistry`, `BaseRule`, `Processor`

### Type Utilities

- `InferSchema<T>` — Infers the validated TypeScript output type from a `RawSchema` (`as const`) or fluent `BaseSchema`.
- `InferFieldType<T>` — Infers the type of a single `SchemaField` or rule string.
- `InferFluent<T>` — Infers the output type of a fluent `BaseSchema`.
- `AnySchema`, `RawSchema`, `FieldRule`, `ParsedSchema`, `SchemaField`, `RuleName`, `SchemaRuleNames`

---

## Express (`superform-validator/express`)

- `validateBody(schema, options?)` — Middleware validating `req.body` (accepts `RawSchema` or fluent `BaseSchema`).
- `validateParams(schema, options?)` — Middleware validating `req.params`.
- `validateQuery(schema, options?)` — Middleware validating `req.query`.
- `withValidated<TSchemas>(handler)` — Wraps a typed route handler (`(req: ValidatedRequest<TSchemas>, res, next) => ...`) into an Express `RequestHandler` with async error forwarding.
- `plugin` — Middleware attaching `req.validate`, `req.validateBody`, `req.validateParams`, `req.validateQuery`.
- `ValidatedRequest<TSchemas>` — Typed Express `Request` whose `req.validated` matches `TSchemas`.

## Express Fluent (`superform-validator/express/fluent`)

- `validateBody(schema, options?)`, `validateParams(schema, options?)`, `validateQuery(schema, options?)` — Tree-shakeable middleware accepting fluent `BaseSchema`s only.
- `withValidatedFluent<TSchemas>(handler)` — Typed `RequestHandler` wrapper for `ValidatedFluentRequest<TSchemas>`.
- `ValidatedFluentRequest<TSchemas>`

---

## React (`superform-validator/react` & `superform-validator/react/fluent`)

- `useForm(schema, options?)` — Full form state hook (`values`, `errors`, `validated`, `touched`, `control`, `register`, `setFieldValue`, `handleChange`, `handleBlur`, `handleSubmit`, `unregister`, `watch`, `reset`).
- `useValidator(schema)` — Lightweight validation hook (`errors`, `validated`, `validate`).
- `useController({ name, control })` — Controlled-input adapter (`field`, `fieldState`).
- `validate(schema, values)` — Imperative async validation returning `ReactValidationResult<T>`.

---

## DOM (`superform-validator/dom`)

- `init(form, schema, onValid?, onError?, options?)` — Attaches live validation and submit handling to an `HTMLFormElement` or CSS selector.
- `createDomRegistry()` — Creates the minimal browser-oriented `RuleRegistry` (excluding server/non-DOM rule groups).

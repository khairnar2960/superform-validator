# Contributing to SuperForm Validator

Thank you for contributing to `superform-validator`!

## Prerequisites

- **Node.js**: `>= 22.22.2` (CI tests on Node `22.x`, `24.x`, and `26.x`).
- **npm**: `npm ci` to install dependencies cleanly.

## Development Workflow

```bash
npm ci
npm run type:check     # tsc --noEmit
npm run lint           # eslint . (no `any` allowed in src/)
npm run format:check   # prettier --check .
npm run build          # builds ESM, CJS, UMD, and .d.ts/.d.cts bundles
npm run check:pkg      # validates package.json exports via publint & attw
npm test -- --run      # runs Vitest suite
```

## Coding Standards

- Keep `src/` strictly typed with **zero `any`** (`@typescript-eslint/no-explicit-any: "error"`).
- Keep `"sideEffects": false` intact: do not mutate global state at module load time outside `rule-registry.ts`.
- Add unit tests in `tests/` for every new rule, processor, bug fix, or security fix.
- Format code with `npm run format` before committing.

## Commit Conventions

Use [Conventional Commits](https://www.conventionalcommits.org/):

- `feat(scope): ...` — new feature or rule
- `fix(scope): ...` — bug or security fix
- `docs: ...` — documentation or example updates
- `test: ...` — test additions or coverage improvements
- `refactor(scope): ...` — internal refactor without behavior change
- `ci(scope): ...` — GitHub Actions or tooling updates

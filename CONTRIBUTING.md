# Contributing to GoldenRoute AI

GoldenRoute is an academic emergency facility recommendation prototype built on the MIT-licensed Studio Admin UI foundation.

Keep changes focused, factual and safe. Do not add real patient data, real dispatch behavior or clinical claims.

## Before changing code

1. Read `AGENTS.md`.
2. Read the relevant `docs/goldenroute` phase report.
3. Inspect the closest existing route and local component before editing.
4. Preserve the existing Studio Admin visual styling, layout and light/dark theme switcher.
5. Do not modify recommendation policy unless the requested change explicitly requires it.
6. Do not regenerate benchmark evidence unless explicitly requested.

## Local setup

```powershell
npm install
npm run dev
```

Open `http://localhost:3000`.

On Windows, `npm.cmd` can be used in place of `npm`.

## Project structure

- `src/app/(main)/dashboard` — dashboard routes
- `src/app/(main)/dashboard/<screen>/_components` — route-local components
- `src/lib/goldenroute` — recommendation, routing, readiness and operational logic
- `src/stores/goldenroute` — shared Zustand provider and store
- `src/data/goldenroute` — fictional fixtures and scenarios
- `src/tests/goldenroute` — regression suite
- `docs/goldenroute` — architecture, phase, benchmark and QA documentation

Keep feature code close to its owning route. Do not move route-specific code into shared directories preemptively.

## Validation

Run the smallest relevant check first:

```powershell
npm.cmd run test:goldenroute
npx.cmd tsc --noEmit
npm.cmd run lint
npm.cmd run check
npm.cmd run build
```

Do not run `check:fix` or repository-wide formatting unless explicitly requested.

## Change guidelines

- Use TypeScript strict types and existing `@/` imports.
- Preserve existing component and state patterns.
- Keep server pages small and move browser-dependent behavior into client components.
- Use semantic theme tokens and existing UI primitives.
- Add focused tests for behavior that is newly introduced or fixed.
- Do not weaken tests or alter benchmark evidence to make a check pass.
- Do not add dependencies without a demonstrated need.
- Do not commit secrets or real patient information.

## Attribution and license

The original Studio Admin template is MIT licensed and attributed to Mohammed Arham Khan in `LICENSE`. Preserve the license notice and copyright in copies or substantial portions of the software.

GoldenRoute-specific changes must not claim sole authorship of inherited template code.

## What changes

One paragraph. The problem, then the smallest change that solves it.

## Plan line

`docs/plans/<plan>.md` step, for example `security WS2-T4 (S6)`.

## Gate

The command and its number. A result without a number is not a gate.

```
node tests/run.mjs  ->  ? node, ? pytest, still tree
```

## Audit

What already existed, and what this change adds. Delete this section only when the change adds no
behavior.

## Checklist

- [ ] `pnpm lint` passes.
- [ ] `pnpm test` passes, and the runner reported a still tree.
- [ ] Every commit is signed off (`git commit -s`).
- [ ] A schema change carries a fixture that would fail on regression.
- [ ] `docs/plans/plan-of-plans.md` moved in the same commit as the tick, when a plan line moved.

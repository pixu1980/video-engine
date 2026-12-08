# ui plan

- **Role**: ui v2
- **Date**: 2026-12-08
- **Audit date**: 2026-12-08

Status: `in-progress`.

Writing: STE100~80. Short sentences, active voice, one idea per sentence, same word for the same thing. Keep about 20% natural tone. Keep findings and summaries short and actionable.

Steps re-derived from the open findings in [the review](../reviews/ui.md) on every run, worst
first, grouped into one workstream per severity. Mark an executed step or sub-step with `[x]` -
the next sync keeps the mark while its finding stays open. This file is deleted by the run that
finds nothing open.

## Dependency graph

```
WS1 - low
```

Depends on: -

Feeds: -

Shared files: -

### WS1 - low

- [ ] **WS1-T1 - Step 1 - U8 (low)**: The page calls itself /monitor while the server answers /. The route does not exist, so the name is a claim the server does not keep.
  - [ ] **WS1-T1.1 - 1.1**: Serve the same page at `/monitor`, or drop the path word from the brand and the title.
  - [ ] **WS1-T1.2 - 1.2**: Assert the chosen name in a test, so the page and the server agree by construction.

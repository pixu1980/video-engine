# 015: One lawful-basis vocabulary for briefs and sources

- **Date**: 2026-12-07
- **Status**: accepted
- **Tags**: privacy, licensing, schema
- **Author**: Emiliano Pisu <emiliano.pisu@webidoo.com>

## Context

A source record now has to say why its excerpt may be used (privacy item F5, commit b7b8139). The brief schema
already carried a list of reasons since the schema batch (`schemas/brief.schema.json:86`), and the source schema
needed the same answers. Writing a second, slightly different list would have produced a dialect: a brief that
validates with `quoted-short` and a fetcher that refuses it, with a message naming neither.

The question a vocabulary cannot answer by itself is also the one that matters legally: who chooses. A default
value, or a license inferred from a URL, would be this code making a legal claim on a person's behalf.

## Decision

The vocabulary is these six values, and no others:

| Value | Meaning |
| --- | --- |
| `public-domain` | the work is out of copyright, and the source says so |
| `cc-license` | a Creative Commons license, named in the record's `license` |
| `quoted-short` | a short quotation for commentary, with the source cited |
| `own-material` | the person made it, or owns it |
| `consent` | the rights holder gave permission, recorded in `license` or the notes |
| `not-applicable` | no third-party material is involved |

`lawfulBasis` has **no default** in either schema, and the value is never derived from the URL. `license` carries
the license as the page states it, not a slug this project invented.

The vocabulary lives in two schemas and in one refusal list, and `tests/node/lawful-basis-vocabulary.test.mjs`
fails when any of the three drifts from the others. That test exists because the alternative, three copies that
agree today, is how a seventh value gets added to one of them.

## Consequences

- A new basis is a change to this ADR, to both schemas and to `tools/fetch-source.mjs`, in one commit, and the
  test says so before a person has to.
- A source fetched before the rule has no basis, and that is not a bug to paper over: `tools/brief-compile.mjs`
  refuses a brief whose source carries a URL without one, which is the moment a render would start using it.
- The refusal happens before the network is touched, so the message a person reads is the reason they can act on.

## What this is not

This is a vocabulary and a refusal, not legal advice. It records the answer a person gave; it does not decide
whether the answer is correct.

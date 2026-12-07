# Governance

One maintainer, decisions written down, and no rule that exists only in someone's memory.

## Maintainer

Emiliano Pisu ([@pixu1980](https://github.com/pixu1980)) is the maintainer. The role covers merge rights, the
release tag, and the final word when two changes cannot both land.

A second maintainer is added when a contributor has landed three changes that needed no rewrite, and the
addition is recorded as an entry in the decisions folder like any other decision.

## How decisions are made

A change that alters a contract, a boundary, a dependency or a layout is a decision, and it goes in
[`docs/adr/`](docs/adr/ADR.md) before the code lands. Smaller changes do not need one.

1. Open an issue or a draft pull request. State the problem and the smallest change that solves it.
2. If the change is structural, add an ADR: context, the decision, the consequences. One page is enough.
3. The maintainer reviews the pull request. Review covers three things: the audit of what already existed,
   the gate that proves the change, and the blast radius.
4. Approval is a review comment and a merge. Silence is not approval.

An ADR that a later change contradicts is superseded, not edited: a new file names the old one and says why.
The index in [`docs/adr/ADR.md`](docs/adr/ADR.md) is the list, and a test fails when a file is missing from it.

## Proposing a decision

Write the ADR in the same pull request as the change, and put the number in the filename. A decision that only
exists in a conversation is lost with the conversation, which is the reason this file exists.

## Conflicts

The maintainer decides when a contributor and the maintainer disagree, and the decision is recorded as an ADR
so that the next person can see the reasoning rather than guess at it.

## Funding

There is no funding program, no sponsor, and no donor channel today. A donation is never a condition for a
review, a merge, or a decision: work is accepted on its merits, and nothing here changes when money appears.
If that ever changes, it changes in this section, in a commit, and with an ADR.

## Trademarks

Other projects' names are used to refer to those projects and to nothing else. The rules, the state of the
committed examples and the takedown path are in [TRADEMARKS.md](TRADEMARKS.md).

## Conduct

Participation is covered by [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), which names the address to report to.

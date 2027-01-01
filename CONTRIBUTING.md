# Contributing to Meaning, Man and Model

Start with the entry README and identify the exact source revision your change
uses. Keep research claims, machine-readable evidence, tooling and presentation
changes distinguishable so each can receive the right review.

## Code, data and design boundaries

Reusable analysis, validators, schemas and reviewed datasets are candidates for
public contributions. Keep them usable without access to the owner's private
MMM design library. Do not add unpublished brand specifications, design tokens,
component kits, templates, prompts, drafts, private working notes, correspondence,
raw acquired archives, credentials or personal records to a public change.

Some presentation code, styles and design notes are already public here. Do not
claim that removing a current file makes its prior history private. A proposed
move, removal or change of licence needs an explicit owner decision and a review
of existing publication and licence scope.

Follow the existing per-entry licences and third-party asset terms. There is no
blanket licence grant in this guide. Do not attach a new project-wide licence to
third-party materials or treat public visibility as reuse permission.

For data changes, retain source URLs, publisher, access/review dates, units,
record IDs, uncertainty and provenance. A working link is not verification of a
claim or current legal status. Keep original evidence distinct from derived
analysis and planned observations. Do not silently refresh approval hashes or
upgrade unreviewed records to verified.

## Local checks

Node.js 22 or later is required for the checks below. These Node commands use
built-in modules; no package installation is required. Entry III also requires
`unzip` for inspection of the existing frozen DOCX package. Run commands from
the named entry directory.

Entry II — `02-virality-without-an-industry`:

```sh
node tools/build-site.mjs
node tools/prepare-article.mjs
node --test tests/*.test.mjs
node tools/verify-site.mjs
```

Entry III — `03-pakistan-ai-policy-observatory`:

```sh
node --test tools/*.test.mjs
node tools/build_html_report.mjs
node tools/verify_outputs.mjs
node tools/build_html_report.mjs
```

The final Entry III build incorporates the regenerated verification summary.
Inspect generated changes before committing. These commands do not refresh
external evidence or rebuild the frozen Word/Excel research outputs. Live link
checks, asset acquisition and frozen-artifact regeneration are separate tasks.
The workflow does not run browser E2E or install a browser; report manual/browser
verification separately when a presentation change needs it.

## Submitting a change

Use a focused feature branch and pull request. Describe the user-visible or
research problem, files/data affected, evidence and limitations, and exact
checks run. Preserve existing work outside the change. Request human review
before adding production dependencies, altering publication boundaries, or
changing release/security controls.

CI checks are evidence for review, not automatic authorization to merge, publish,
deploy, change repository visibility or licence material. This workflow publishes
no artifacts and has no production deployment step. Report vulnerabilities using
[SECURITY.md](SECURITY.md), not a public issue containing sensitive details.

# Register provenance

`policies.json` and `content-schema.md` in this folder are byte-identical
imports from the PakTechPolicy repository.

- Source repo: `PakTechPolicy` (upstream source repository)
- Branch: `reconcile/dead-links-onto-main`
- Commit: `613e727`
- Source paths: `data/policies.json`, `docs/content-schema.md`
- Import date: 2026-10-10 (previous imports: `fix/dead-source-links` @ `710ab9b`, 2026-10-10; `feat/pak-tech-policy-v1` @ `0e8c6ea`, 2026-10-09)
- sha256 of `policies.json`: `cd7a6f4eb1dc297087545aa23936b4fcc4a3f5277f8dd38bc316c4a1b663d588`
- sha256 of `content-schema.md`: `5e9102dcbe4ddfc4ee8981d26c3e381991eb94d31b36f96d950944913ca9172b`
- Records: 51 total, 41 Verified, 10 Unverified (12 domains)
- `last_verified`: 36 records 2026-07-25, 15 records 2026-10-10

## 2026-10-10 reconciliation with GitHub main

`613e727` merges the dead-link repairs (`710ab9b`) onto PakTechPolicy's GitHub
`main`. The only register change against the `710ab9b` import is GitHub main's
downgrade of `sindh-transparency-rti-act-2016`: `status` and `verification`
are now `Unverified`, with a `verification_note` explaining that both official
Sindh document endpoints failed direct retrieval in the 26 July 2026 release
audit. That moves the register from 42 Verified / 9 Unverified to
41 Verified / 10 Unverified. `content-schema.md` is re-imported from the same
commit; it now documents `verification_note` (plus upstream-only indicator and
official-source contracts that this repository does not use).

## 2026-10-10 source repair

Upstream repaired the 26 register URLs (29 citations) that failed the
9 October 2026 link audit (`intermediate/living_link_health_2026-10-09.md`).
Counted by citation: 1 kept, 10 replaced with live official copies, 17
replaced with Internet Archive captures of the original official URLs, and 1
left on a record already Unverified (Punjab RTI).
Records whose sources were re-opened carry `last_verified: 2026-10-10`. That
date re-checks the links only: no `status` or `verification` value changed,
and legal status was last checked on 2026-07-25. The page states both dates.
See PakTechPolicy `research/source-remediation-2026-10-10.md` and
`research/access-protection-allowlist.json` at `710ab9b`. The re-run audit is
`intermediate/living_link_health_2026-10-10.md`.

## Rule

Edits land upstream in PakTechPolicy first, then are re-imported here with a
new commit, sha256 and counts in this file. Do not hand-edit
`policies.json` in PDP-2026.

Validate with `node tools/register_contract.mjs` (prints `REGISTER_OK records=N`)
and `node --test tools/*.test.mjs`.

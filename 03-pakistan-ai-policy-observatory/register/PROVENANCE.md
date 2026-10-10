# Register provenance

`policies.json` and `content-schema.md` in this folder are byte-identical
imports from the PakTechPolicy repository.

- Source repo: `PakTechPolicy` (upstream source repository)
- Branch: `fix/dead-source-links`
- Commit: `710ab9b`
- Source paths: `data/policies.json`, `docs/content-schema.md`
- Import date: 2026-10-10 (previous import: `feat/pak-tech-policy-v1` @ `0e8c6ea`, 2026-10-09)
- sha256 of `policies.json`: `87014d2bda1b8c3b55fea332814c94548a13d2a0c06b47b0849f5c205938c68f`
- `content-schema.md`: unchanged upstream between `0e8c6ea` and `710ab9b`; byte-identical
- Records: 51 total, 42 Verified, 9 Unverified (12 domains)
- `last_verified`: 36 records 2026-07-25, 15 records 2026-10-10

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

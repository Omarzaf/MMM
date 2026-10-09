# Register provenance

`policies.json` and `content-schema.md` in this folder are byte-identical
imports from the PakTechPolicy repository.

- Source repo: `PakTechPolicy` (upstream source repository)
- Branch: `feat/pak-tech-policy-v1`
- Commit: `0e8c6ea`
- Source paths: `data/policies.json`, `docs/content-schema.md`
- Import date: 2026-10-09
- sha256 of `policies.json`: `4bbf5e9d8041b39789ca13fa7db032de109d76b432d4c34e81425ecd4475f18f`
- Records: 51 total, 42 Verified, 9 Unverified (12 domains)

## Rule

Edits land upstream in PakTechPolicy first, then are re-imported here with a
new commit, sha256 and counts in this file. Do not hand-edit
`policies.json` in PDP-2026.

Validate with `node tools/register_contract.mjs` (prints `REGISTER_OK records=N`)
and `node --test tools/*.test.mjs`.

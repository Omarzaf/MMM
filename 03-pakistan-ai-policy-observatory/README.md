# III — Pakistan AI & tech policy: on paper, and what runs

## TL;DR

- Start with four findings and a five-scene visual story; Research and sources opens the full evidence.
- This is the locally prepared 9 October edition from source commit `4e6c624`; publication is pending.
- HTML is living. The Word report, Excel workbook and original-window data remain frozen.

Open [`index.html`](index.html) locally; its data links resolve to files beside it. The [live entry](https://meaning-man-and-model.vercel.app/pakistan-ai-policy-observatory.html) is a separate publication state.

> **Local living-edition update — publication pending.** Includes the 51-instrument register, 16 retrospective events, 8 watchlist follow-ups, 8 Punjab events and 7 promises, alongside the unchanged original 52-record / 111-source evidence package. Source CI and internal planning files are excluded. The imported register and its schema remain byte-identical to upstream.
>
> Rebuild with `node tools/build_html_report.mjs`, run `node tools/verify_outputs.mjs`, then rebuild once more to incorporate the verification count. Run tests with `node --test tools/*.test.mjs`. The source passed 100 tests and 59 output checks. The register is the reconciled upstream import (`613e727`): 41 Verified, 10 Unverified. The 10 October URL audit is still not clean: three register URLs could not be reached. See [the access report](intermediate/living_link_health_2026-10-10.md); the [9 October report](intermediate/living_link_health_2026-10-09.md) is kept as history.
>
> This copy has not been pushed or deployed. Rebuilding must reproduce its committed HTML.

---

# PDP 2026

Source-bounded research on Pakistan's AI and technology policy: the instruments on paper beside the evidence of what runs. The HTML is a living edition updated through 2026-10-09; the verified monitoring window remains 2026-08-18–2026-09-03 UTC.

The source repository was recorded as private on 2026-09-03. The files below are the candidate publication package, not a live public release.

## What this project is

- A verified evidence package built from a supplied briefing corpus plus independent source review.
- A separation of research stages: discovery provenance, independently assessed evidence, lifecycle status, confidence, unresolved issues, and forward checks.
- A local-first publication package with reproducible artifacts and explicit release gates.

## What this project is not

- The briefing corpus is not treated as independent corroboration.
- Missing briefing intervals are not treated as evidence that no event occurred.
- A repository copy is not permission to republish third-party source material.
- A future public release is not authorized until the human approval gates below are completed.

## Deliverables

- `index.html` — the interactive HTML edition and GitHub Pages entrypoint, in the Meaning, Man and Model design system. No external scripts, stylesheets or data; the only remote asset is the Newsreader / IBM Plex Mono webfont from Google Fonts, which degrades to the declared local Georgia / system-mono stack offline.
- `pakistan-ai-policy-observatory.html` — a redirect to `index.html`, kept so existing links to the named artifact keep resolving.
- `outputs/01a0653c-96d7-7c92-918b-3975d6716164/Pakistan_AI_Policy_and_Digital_Infrastructure_Verified_15-Day_Monitoring_Report_2026-08-18_to_2026-09-03_UTC.docx`
- `outputs/01a0653c-96d7-7c92-918b-3975d6716164/Pakistan_AI_Policy_Monitor_Evidence_Register_and_Coverage_Log_2026-08-18_to_2026-09-03.xlsx`

Machine-readable evidence, source, exclusion, watchlist, briefing, and coverage registers live under `intermediate/`. Reproducibility and verification utilities live under `tools/`.

## Living edition — 9 October 2026

The combined Entry III adds a searchable **51-instrument register**, **16 retrospective events** from 3 September to 9 October and **8 watchlist follow-ups**, plus a Punjab Office of AI lane with **8 events and 7 promises**. The original evidence ledger and its coverage gaps remain intact. The reading guide explains why an instrument on paper, a reported event, and evidence of delivery are different claims.

| Living input | Boundary |
| --- | --- |
| [Register](register/policies.json), [provenance](register/PROVENANCE.md) and [schema](register/content-schema.md) | Byte-identical PakTechPolicy import at commit `613e727` (10 October 2026 source repair reconciled with upstream main, which marks the Sindh RTI Act Unverified); changes land upstream first. Legal status was last checked upstream on 25 July 2026, not reverified for this edition; source links for 15 records were re-checked upstream on 10 October 2026. |
| [Backfill](intermediate/backfill_2026-09-03_to_2026-10-09.json) and [research notes](intermediate/backfill_notes.md) | Retrospective backfill, not continuous monitoring. Nine of sixteen events have Low confidence; blocked sources and coverage limits remain visible. |
| [Punjab lane](intermediate/punjab_ai_office.json) and [research notes](intermediate/punjab_notes.md) | Press evidence, including state media; official provincial pages were unavailable. Promises retain attribution and separate delivery status. Unverified handles remain unlinked. |

The DOCX and XLSX downloads stay **frozen at the 18 August–3 September edition**. Only the HTML contains these additions. Existing section anchors are preserved; section numerals now run II–XIII beneath the reading guide, so older citations by numeral need their heading checked.

For the living edition, run only the Node commands below from the repository root (Node.js 22 or later; developed locally with Node 24). The second build incorporates the regenerated verification summary:

```bash
node tools/build_html_report.mjs
node tools/verify_outputs.mjs
node tools/build_html_report.mjs
node --test tools/*.test.mjs
```

The research view also carries the six explanatory figures first drawn for the original window: an orrery of all 52 records above the ledger, what each rung stands on and the procurement corridor beside the ladder, the field of view beside the observed window, the verification calendar over the watchlist, and the source hierarchy in method. Each is computed from the dataset and described in text.

The reader keeps one short scene visible at a time, opens plotted marks at their exact evidence dossiers, and paginates research results in groups of 12. Mobile navigation, browser Back and a no-JavaScript full-text fallback preserve access to the underlying record. The source-access view uses the dated 10 October audit; it makes no live requests.

The verifier runs register, backfill and Punjab contracts, validates cross-references, and checks every rendered record anchor, counts, retrospective labels, coverage caveats, month-only dates, unverified disclosures, promise statuses and attribution, and embedded scripts. Negative fixtures exercise these gates. CI runs the entire Node test suite.

For an explicitly requested live audit of the new material:

```bash
node tools/check_link_health.mjs --living-only --output tmp/link-health/living-2026-10-10.json
```

The extractor covers primary and secondary register URLs, backfill event and watchlist follow-up sources, Punjab actor/handle URLs, events, promise sources and delivery evidence. It checks each exact living URL once and retains every dataset, record ID and field path in the report (152 unique URLs across 201 citation occurrences in this edition). `--include-living` adds the frozen source register; without either flag, the command audits the original 111 sources. These options use the existing URL safety, DNS/redirect and WAF policy checks. Reachability does not establish source quality, current legal status or delivery; WAF and network failures need review.

All work remains local unless separately approved. Pushing, hosting or deployment, changing visibility, renaming the repository, archival submissions, restarting daily briefs, and rebuilding frozen Office artifacts are separate human gates.

## For students

Use this repository as an evidence observatory rather than a news feed. Start with the interactive report for orientation, then move into the repository when you need to test a claim, analyse the data, reproduce an artifact, or cite the work. The central reading rule is that verified facts, source claims, lifecycle stage, confidence, and unresolved issues remain separate.

### A five-minute route

1. Open [`index.html`](index.html) for the four findings and five-scene visual story. Choose **Research and sources** for the register, implementation, updates, Punjab or methods.
2. Search or filter the evidence ledger, expand one evidence dossier, and follow its source IDs to the source register.
3. Compare the verified facts with the source claim, confidence basis, and unresolved issues. High confidence applies to the narrow claim being assessed; it is not proof of impact or future delivery.
4. Check the coverage tables before drawing conclusions from an apparent absence. Missing briefing intervals are unknown, not evidence that nothing happened.

### Repository map

| Path | What it is for |
| --- | --- |
| [`README.md`](README.md) | Scope, deliverables, build instructions, licensing, and publication gates. |
| [`intermediate/`](intermediate/) | Canonical reviewed data, source provenance, coverage gaps, exclusions, and reproducibility notes. |
| [`tools/`](tools/) | Deterministic builders, audits, and verification utilities. |
| [`outputs/`](outputs/) | Frozen 18 August–3 September DOCX report and XLSX audit workbook. |
| [`register/`](register/) | Imported policy instruments, upstream provenance and content contract. |
| [`CITATION.cff`](CITATION.cff) | Pre-release citation metadata for the monitoring package. |

### Data access

| File | Best use |
| --- | --- |
| [`research_dataset.json`](intermediate/research_dataset.json) | Canonical nested model for code, APIs, or deeper analysis. |
| [`evidence_register.csv`](intermediate/evidence_register.csv) | Analysis-ready event and baseline rows. |
| [`source_register.csv`](intermediate/source_register.csv) | Assessed sources, URLs, availability, and evidentiary limitations. |
| [`briefing_units.csv`](intermediate/briefing_units.csv) and [`coverage_gaps.csv`](intermediate/coverage_gaps.csv) | Monitoring coverage, provenance, and missingness. |
| [`watchlist.csv`](intermediate/watchlist.csv) | Named triggers and future verification tasks. |
| [XLSX audit workbook](outputs/01a0653c-96d7-7c92-918b-3975d6716164/Pakistan_AI_Policy_Monitor_Evidence_Register_and_Coverage_Log_2026-08-18_to_2026-09-03.xlsx) | Filterable, reader-facing audit layer over the reviewed files. |

For reuse, preserve the split-license boundary: original research content and derived dataset structure are licensed under CC BY 4.0, original code under `tools/` and `.github/` is MIT-licensed, and third-party source pages, documents, and trademarks remain under their own terms. Until a frozen public release is approved, cite this as a pre-release research artifact using [`CITATION.cff`](CITATION.cff).

## Evidence boundary

The reviewed dataset contains 36 in-period or verification-discovered events, 16 baseline or context records, and 111 assessed sources. The supplied corpus contains 14 briefing units against a nominal 1,440 intervals at a 15-minute cadence. Coverage gaps are documented and never interpreted as proof of inactivity.

Every record keeps these fields distinct:

- `source_claims` captures what a source says.
- `verified_facts` captures what survived direct assessment.
- `status_stage` captures lifecycle position rather than promotional language.
- `confidence` attaches to the stated claim, not to eventual delivery.
- `unresolved_issues` and `forward_implications` remain visible rather than silently harmonized away.

## Rebuild the frozen artifacts (separate manual task)

These commands regenerate the original monitoring package. They are not needed for the living HTML edition above and are outside the current consolidation scope. Prerequisites are Node.js 22 or later, Python 3.11+, Pandoc, and native Excel for the workbook formula-cache step. After approval to rebuild the frozen edition, run from the repository root:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt

node tools/audit_dataset.mjs
node tools/prepare_briefings.mjs
node tools/build_research_dataset.mjs
node tools/build_html_report.mjs
python tools/build_report.py
python tools/build_workbook.py
```

Open the rebuilt workbook in native Excel, calculate it, and save it locally. Then sanitize Excel's optional save-path metadata and run every offline gate:

```bash
source .venv/bin/activate
python tools/sanitize_workbook_metadata.py
node tools/verify_outputs.mjs
python tools/verify_workbook.py --require-cached-formulas
node --test tools/*.test.mjs
```

The workbook is generated with OpenPyXL 3.1.5 and recalculated in native Excel so formula caches can be independently checked. Do not treat a newly generated workbook as complete until the cached-formula verifier passes. The optional `tools/render_workbook_previews.py` visual-QA helper additionally requires Pillow 11.3.0; it is not part of the rebuild or CI gate.

Optional live link audit:

```bash
node tools/check_link_health.mjs --output tmp/link-health/latest.json
```

That command performs network requests and writes an ignored machine report under `tmp/`. It should be run only when a human wants a fresh publication-readiness check. The matching GitHub Actions workflow is manual-only (`workflow_dispatch`); it has no recurring schedule.

See `intermediate/REPRODUCIBILITY.md` for the refresh sequence and methodological limits.

## License boundary

This repository uses split licensing:

- `LICENSE` applies CC BY 4.0 to the authored report text, derived dataset structure, observatory copy, and other original public-facing research content in this repository.
- `tools/LICENSE` applies MIT to original code under `tools/`.
- `.github/LICENSE` applies MIT to original GitHub Actions workflow code under `.github/`.
- Third-party source materials, scraped pages, publisher trademarks, and linked external documents are excluded from both grants unless their own upstream terms say otherwise.

When the repository is private, these licenses describe intended publication scope; they do not by themselves authorize a visibility change or redistribution of sensitive material.

## Publication checklist

1. Push the feature branch and open a pull request while the repository is still private.
2. Re-run the local rebuild and verification commands above.
3. Run the live link-health checker and manually review any hard-broken or transient failures before trusting the result.
4. Review the source and rights boundary one more time, especially for third-party material and mutable government pages.
5. Decide the GitHub Pages entrypoint and verify the final public-facing HTML path.
6. Approve repository visibility change.
7. Approve GitHub Pages enablement.
8. Approve release tag creation and GitHub Release publication.
9. Approve DOI minting and update `CITATION.cff` with the frozen release version, release date, and public URL.

## Human approval gates

- Changing repository visibility from private to public.
- Enabling GitHub Pages or any other external hosting.
- Creating a release tag or release artifact intended for distribution.
- Minting a DOI or registering the work with an external archival service.
- Redistributing third-party source material or any sensitive derivative not already cleared for publication.

## Current status

The consolidated living edition was prepared locally on 2026-10-09. Publication, repository visibility, deployment and scheduled monitoring remain separate approval gates; finished local artifacts do not imply a public release. The DOCX/XLSX and original evidence model retain the frozen 18 August–3 September window.

## Link audit — 10 October 2026

After the repaired register (`710ab9b`) was imported, the [re-run audit](intermediate/living_link_health_2026-10-10.md) checked the same 152 distinct URLs: 146 healthy, 3 allowlisted access-protection responses (SECP, HTTP 403), 0 HTTP 404s, 0 other HTTP errors and 3 network failures. All three failures are register URLs: the PTA telecom framework PDF (a TLS certificate-chain error in Node; curl received HTTP 200) and the Punjab and KP RTI Act PDFs (timeouts). The page names each one. The command exits 0 because it counts network failures as transient, so this is still not a fully clean result. `www.sbp.org.pk` was added to the access-protection allowlist after upstream browser confirmation on 2026-10-10; `www.commerce.gov.pk` was not. To make the page use a newer snapshot, change `LINK_AUDIT_PATH` in `tools/html/living_data.mjs`.

## Link audit — 9 October 2026 (history)

The [complete living-edition audit](intermediate/living_link_health_2026-10-09.md) checked 152 distinct URLs: 123 healthy, 3 allowlisted access-protection responses, 11 HTTP 404s, 12 other HTTP errors and 3 network failures. All failures are in the imported register. The audit returned exit code 1; it is not a clean publication-readiness result. The register was unchanged at the time, pending upstream source review. HTTP access does not establish current legal status or claim accuracy.

## Local implementation handoff

Tasks 5 and 6 and the final local review are recorded in the [9 October completion report](docs/reviews/2026-10-09-living-entry-completion.md), including verification evidence, worktree revisions and remaining publication gates.

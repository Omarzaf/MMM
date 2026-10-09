# Punjab Office of AI lane: notes (retrospective backfill, Feb to 9 Oct 2026)

Dataset: `intermediate/punjab_ai_office.json`. It has an `actor` block, 8
events (`PB-001`..`PB-008`) and 7 promises (`PP-001`..`PP-007`). The window is
2026-02-01 to 2026-10-09. Every record is labelled
`provenance: "retrospective backfill"`.

Validation: `validateLiving(dataset, contractFromResearchDataset(research, { idPrefix: "PB" }))`
and `validatePromises(dataset.promises)` both return `[]`. The test
"committed Punjab lane passes the contract" in `tools/living_contract.test.mjs`
runs both checks. It also confirms that every backfill id referenced exists.
The CLI in `living_contract.mjs` is hard-coded to the backfill and was not used.

This lane was compiled in one pass on 2026-10-09 from web search, and each
cited page was then opened directly. **If an item is missing, that does not
mean nothing happened.**

## Source situation

- `punjab.gov.pk`, `dgpr.punjab.gov.pk`, `ai.punjab.gov.pk` and
  `aioffice.punjab.gov.pk` did not respond (curl status 000).
  `cm.punjab.gov.pk` responded, but it is a stale site that still links former
  chief ministers. It had no Office of AI material.
- No website for the office itself was found. No establishing notification for
  the office was found either.
- As a result, **every source is press**. APP and Radio Pakistan are state
  media and are typed `press` with a `type_detail`, following the backfill
  convention. Ali Mustafa Dar's signed column in The Nation is typed `press`,
  with `type_detail` saying it is written by the office's head.
- The Express Tribune story 2597313 and the ProPakistani and Business Recorder
  pages returned 403 and were not cited. Other outlets carrying the same items
  were cited instead.

## Confidence (same rubric and convention as the backfill)

- **Medium:** PB-002 and PB-006. In each, a state-broadcaster report of the
  government's own meeting agrees with other newspaper reports, but no
  operative document was opened.
- **Low:** PB-001, 003, 004, 005, 007 and 008. These rest on private press or
  a single report.
- **Lifecycle:** IN_SPAN_DEVELOPMENT 7, CONTRADICTED_OR_UNRESOLVED 1 (PB-006:
  the reports disagree on whether Vision 2029 was launched and whether the
  Delivery Unit is established).
- **Taxonomy:** AI_GOVERNANCE 4 (001, 002, 003, 006),
  FUNDING_INVESTMENT_PARTNERSHIP 2 (004, 007), PROCUREMENT_PROGRAM_DELIVERY 1
  (005), WORKFORCE_RESEARCH_EDUCATION 1 (008).
- **Dates:** All events have `day` precision. PB-003 and PB-007 use the report
  or dateline date, and the record says so. PB-001, 002, 004, 005, 006 and 008
  use the meeting day. Each of these was derived from the article's weekday
  ("on Thursday") and checked against the calendar. All promises have `month`
  precision (`YYYY-MM-01`), following the backfill convention.

## Promises

Promises PP-001..PP-007 are dated milestones reported from the Chief
Minister's roadmap approval meeting in Lahore on 12 Mar 2026 (PB-002). The
outlets attribute them as follows; no outlet ties a specific date to a named
speaker:

- The News and The Nation attribute the dates to the roadmap's
  "implementation timeline". The News lists March to August only. September
  to November come from The Nation (and Sabah News) alone.
- Sabah News says Adviser Ali Dar "presented the schedule".
- PP-002 (155 more schools in April) is attributed to "officials" (The
  Nation) or "it was informed" (Sabah News). Its `made_by` therefore says
  officials, not Dar.
- The other six use `made_by`: the roadmap implementation timeline, approved
  by the Chief Minister, with the Sabah attribution noted.

Statuses:

| Id | Promised | Status |
|---|---|---|
| PP-001 | AI Roadmap Manifesto, Mar 2026 | Not evidenced as of 2026-10-09 |
| PP-002 | AI taught in 155 more schools, Apr 2026 | Not evidenced as of 2026-10-09 |
| PP-003 | International launch of AI Delivery Unit, Jun 2026 | Partly evidenced |
| PP-004 | AI Governance Policy, Jul 2026 | Not evidenced as of 2026-10-09 |
| PP-005 | Global Tech Partnership and Citizen Portal, Aug 2026 | Not evidenced as of 2026-10-09 |
| PP-006 | Health Board App, Sep 2026 | Not evidenced as of 2026-10-09 |
| PP-007 | AI-based smog systems, Oct 2026 (month not over) | Not evidenced as of 2026-10-09 |

These were not tracked as promises:

- The November 2026 Kissan AI Board, because it is not yet due.
- The 2029 "most AI-enabled province in South Asia" goal, because it is long
  dated.
- The undated items: AI Technical Advisory Board, Bank of Punjab data centre,
  Huawei's 1,000 master trainers and 100,000 jobs.

## Prior leads, one by one

- **"~15 events Feb–Sep 2026":** 8 kept. The following were seen but **not
  carried** because they are meetings or courtesy calls with no decision,
  instrument or launch:
  - 29 Apr networking event with Pak Launch (The Nation, 30 Apr)
  - 2 May RCCI visit, used only as promise evidence for PP-003
  - 16 Jun visit to the Punjab Safe Cities Authority (APP)
  - 3 Jul meeting with Google for Education (APP)
  - 14 Sep agriculture AI review (APP; The Nation, 15 Sep)
  - 23 Sep meeting with barristers (Daily Pakistan)
- **Bank of Punjab MoU, 10 Apr 2026:** confirmed with a corrected date. The
  signing was **9 Apr 2026** (Profit says "on Thursday"; Dunya's page was
  updated on 9 Apr). It is now PB-004, with Low confidence. Neither the MoU text
  nor a Bank of Punjab release was found.
- **Teacher AI training for 160k teachers, 26 Sep 2026:** confirmed as PB-008
  (The Nation, 27 Sep, says "Saturday"; TechJuice agrees). It is a School
  Education Department / PECTAA / PMIU-PESRP / UNICEF initiative with the Office
  of AI taking part, not an Office of AI programme alone.
- **Roadmap promises (June ADU, July AI Governance Policy, August citizen
  portal):** all three confirmed as *promises* (Radio Pakistan, 12 Mar; The
  News and The Nation, 13 Mar). Delivery: ADU partly evidenced; policy and
  portal not evidenced. Four further dated milestones reported from the same
  meeting were added: PP-001, 002, 006 and 007. The outlets attribute the
  dates to the roadmap timeline or to "officials", not to Dar by name.
- **Head reported as Ali Mustafa Dar:** confirmed. He was appointed 9 Feb 2026
  as Adviser to the CM on AI and Special Initiatives (Geo, 9 Feb; Khaleej Times,
  11 Feb, which quotes the notification). In his own column (The Nation, 28 Jul)
  he writes that the CM entrusted him in February with leading the Office of AI.
- **Handles @AIOfficePunjab and @alimdar82:** **Unverified**. They were seen
  only in search-result titles and URLs. No official page linking them could
  be opened. The Rill browser could not be launched from this session, so the
  accounts were not read. They are recorded in `actor.unverified_handles`, and
  `official_handles` is empty.

## Relationship to the backfill

BF-002 (5 Sep 2026: PIFTAC and "AI Hub Punjab") stays in the backfill and is
not duplicated. It is referenced from `actor.related_backfill_ids`. No source
opened links the AI Hub to the Office of AI.

## Inconsistencies kept visible

- The AI Delivery Unit's status is described differently over time:
  - "approved" (20 Mar)
  - "expected to be launched next month" (The Nation's own wording,
    published 2 May, reporting Dar's RCCI visit)
  - staff joined "a few weeks ago" (28 Jul)
  - "being established" (11 Aug)
  - "established" (15 Aug)
  - "proposal" reviewed with Huawei (28 Aug)
- On the Huawei data centres, APP's single report gives both "six data
  centres, including a sovereign one" and a "four-tier data centre".
- Pakistan Today's 15 Aug headline says Vision 2029 was "launched". Its body,
  Radio Pakistan, The Nation and the Tribune describe a launch still being
  prepared.

## Queries (as run)

- Punjab Office of Artificial Intelligence 2026
- Punjab AI roadmap Ali Dar AI Delivery Unit June governance policy July citizen portal August
- "Office of AI" Punjab official website ai.punjab.gov.pk
- Punjab 160,000 teachers AI curriculum training launch September 2026 Ali Dar Rana Sikandar
- punjab.gov.pk "Ali Dar" artificial intelligence
- Ali Mustafa Dar appointed adviser chief minister Punjab artificial intelligence notification February 2026
- "Bank of Punjab" "Office of AI" MoU AI Data Center Financial Data Warehouse Nawaz Sharif IT City
- Punjab "AI Delivery Unit" launched July 2026 Maryam Nawaz inaugurates
- Punjab "AI Governance Policy" 2026 approved OR draft OR cabinet
- Punjab "AI Roadmap Manifesto" launch
- Punjab citizen portal AI launched August 2026 Independence Day "Global Tech Partnership"
- Punjab "Health Board" app AI launched OR "smog bot" OR "Kissan AI" 2026 Ali Dar
- Punjab AI subject taught 155 schools 2026

## Link health

The check ran on 2026-10-09T20:10:29Z. It used the repo module
`tools/link_health.mjs` (`runLinkHealthCheck` with
`intermediate/link_health_policy.json`). The lane's unique source URLs were
passed in as a synthetic `sources` list, the same way as for the backfill.

- 21 unique URLs: **21 healthy**, 0 allowlisted WAF, 0 hard-broken, 0 HTTP
  errors, 0 transient.
- A healthy result shows only that a URL is reachable. It does not show what
  the page says. The content of every cited URL was read during research.

# Living-edition link audit — 10 October 2026

Read-only GET checks of all 152 distinct URLs (201 citations) cited by the register, backfill, watchlist follow-ups and Punjab lane, re-run after the repaired PakTechPolicy register (commit `710ab9b`) was imported. This audit measures HTTP access, not the truth of a claim, current legal status, or independent corroboration.

Command: `node tools/check_link_health.mjs --living-only --timeout-ms 12000 --concurrency 8 --output tmp/link-health/living-2026-10-10.json`

Snapshot: [`living_link_health_2026-10-10.json`](living_link_health_2026-10-10.json). SHA-256: `59e394788dd105b28fb05817ff0d445c30c6815873db65a4647d067afbcafa3a`. The [9 October snapshot](living_link_health_2026-10-09.md) is kept unchanged as history.

| Result | 9 Oct | 10 Oct |
| --- | ---: | ---: |
| HTTP healthy | 123 | 146 |
| Allowlisted access protection | 3 | 3 |
| HTTP 404 | 11 | 0 |
| Other HTTP errors (403/500) | 12 | 0 |
| Network failures | 3 | 3 |

The command returned exit code 0: the checker counts only hard-broken and HTTP-error URLs as failures. Three register URLs still could not be reached, so this is not a fully clean result, and the page says so on the register section and on each affected card.

## What changed

- Upstream replaced 24 of the 26 URLs that failed on 9 October: some with live official copies, the rest with existing Internet Archive captures of the exact original URLs (16 distinct archive URLs are now cited). All 24 replacements returned HTTP 200 in this run. See PakTechPolicy `research/source-remediation-2026-10-10.md` at `710ab9b`.
- The other two were left as they were: the PTA telecom framework PDF (upstream fetched it with curl on 10 October) and the Punjab RTI Act, whose record was already Unverified.
- `intermediate/link_health_policy.json` now allowlists HTTP 403 from `www.sbp.org.pk`. Its `www.secp.gov.pk` entry, which already covered 403, now cites the same confirmation. Upstream opened the cited SBP and SECP pages in a browser on 2026-10-10 (`research/access-protection-allowlist.json` at `710ab9b`). SBP URLs returned HTTP 200 in this run, so the new entry was not used. `www.commerce.gov.pk` is **not** allowlisted, because its Cloudflare human check was never passed. No register URL on that host remains; upstream cites archive captures instead.
- One URL that was healthy on 9 October timed out in this run (`kp-rti-act-2013`, KP code portal).

## Still failing

| Access result | Referencing register records | URL |
| --- | --- | --- |
| UNABLE_TO_VERIFY_LEAF_SIGNATURE | `national-cyber-security-framework-for-telecom-2022` | https://ntcert.pta.gov.pk/sops/national_cs_framework_for_telecom_07-07-2022.pdf |
| ETIMEDOUT | `punjab-transparency-rti-act-2013` | https://lah.punjab.gov.pk/system/files/RIGHT%20TO%20INFORMATION%20ACT%202013.pdf |
| ETIMEDOUT | `kp-rti-act-2013` | https://kpcode.kp.gov.pk/uploads/THE_KHYBER_PAKHTUNKHWA_RIGHT_TO_INFORMATION_ACT_2013.pdf |

A follow-up `curl` from the same network, with a 20-second limit, timed out on both Punjab and KP URLs. It received HTTP 200 (`application/pdf`, 689,344 bytes) from the PTA URL. The PTA failure is therefore a TLS certificate-chain problem in Node's client, not a missing document. The audit records it as it happened and does not reclassify it.

## Allowlisted access protection

- https://www.secp.gov.pk/document/draft-cloud-adoption-guidelines-for-incorporated-companies/ — Received expected bot-protection status 403 for www.secp.gov.pk.
- https://www.secp.gov.pk/media-center/press-releases/secp-issues-draft-cloud-adoption-guidelines-for-companies/ — Received expected bot-protection status 403 for www.secp.gov.pk.
- https://www.secp.gov.pk/laws/guidelines/ — Received expected bot-protection status 403 for www.secp.gov.pk.

## Disposition

The register is byte-identical to upstream `710ab9b`. On 10 October upstream re-opened the cited sources for 15 records and set `last_verified: 2026-10-10`. That confirms the links, not legal status: upstream changed no `verification` or `status` value, and the other 36 records keep 25 July 2026. Every backfill and Punjab-lane URL returned a healthy response in this run. A successful HTTP response can still be a generic landing page or a changed document. An archive capture shows what the original official URL served at capture time, not that the publisher still hosts it.

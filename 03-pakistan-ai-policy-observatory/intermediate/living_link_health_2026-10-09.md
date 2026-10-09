# Living-edition link audit — 9 October 2026

Read-only GET checks of all 152 distinct URLs (201 citations) introduced by the register, backfill, watchlist follow-ups and Punjab lane. This audit measures HTTP access, not the truth of a claim, current legal status, or independent corroboration.

Command: `node tools/check_link_health.mjs --living-only --timeout-ms 12000 --concurrency 8 --output tmp/link-health/living-2026-10-09.json`

Snapshot: [`living_link_health_2026-10-09.json`](living_link_health_2026-10-09.json). SHA-256: `370b34757c03a3df3fdd746340e641f212ac29924a2aae9b80b54bff02e1a99a`.

| Result | URLs |
| --- | ---: |
| HTTP healthy | 123 |
| Allowlisted access protection | 3 |
| HTTP 404 | 11 |
| Other HTTP errors (403/500) | 12 |
| Network failures | 3 |

The command returned exit code 1 because hard-broken and HTTP-error URLs remain. All 26 failures are in the imported register; every cited backfill and Punjab URL returned a healthy response in this run. Three additional register URLs met the pre-existing allowlisted access-protection policy; that classification is not source verification.

## Disposition

The register remains byte-identical to upstream commit `0e8c6ea`; legal statuses still carry the original upstream verification dates. No source URL was silently replaced, no evidence rating was upgraded, and no failed URL was reclassified as healthy. Future corrections must land upstream, be checked against the actual instrument, and be re-imported with new provenance. Public release requires review of the failures below. A successful HTTP response can still be a generic landing page or changed document.

## Failed URLs

| Access result | Referencing register records | URL |
| --- | --- | --- |
| 404 | `wasl-reference-architecture-2026` | https://standards.pda.gov.pk/dnp-d.002ra.html |
| 403 | `wasl-reference-architecture-2026` | https://standards.pda.gov.pk/ |
| 500 | `national-ai-policy-2025` | https://www.moitt.gov.pk/SliderDetail/NWIyMzEwYzktYTIwYy00ZTk0LWI5ODUtYjg5NjZmYTYyMTg2 |
| 404 | `personal-data-protection-bill-2023` | https://moitt.gov.pk/SiteImage/Misc/files/Final%20Draft%20Personal%20Data%20Protection%20Bill%20May%202023.pdf |
| 500 | `personal-data-protection-bill-2023` | https://moitt.gov.pk/Detail/YjVmNzU0MWMtYzBkMC00Yjg5LTk1ODktOTJiODYzZTY5ZWRk |
| 403 | `software-development-export-strategy-2023-2027` | https://www.commerce.gov.pk/remit/ |
| 403 | `software-development-export-strategy-2023-2027` | https://www.commerce.gov.pk/wp-content/uploads/2024/05/Software-Development-Export-Strategy-Pakistan-3_web-1.pdf |
| UNABLE_TO_VERIFY_LEAF_SIGNATURE | `national-cyber-security-framework-for-telecom-2022` | https://ntcert.pta.gov.pk/sops/national_cs_framework_for_telecom_07-07-2022.pdf |
| 404 | `removal-blocking-online-content-rules-2021`, `removal-blocking-online-content-rules-2020`, `citizens-protection-online-harm-rules-2020` | https://www.moitt.gov.pk/SiteImage/Misc/files/Final%20Draft%20Rules%20-%20RULES%20FOR%20REMOVAL%20AND%20BLOCKING%20OF%20UNLAWFUL%20ONLINE%20CONTENT%20%28PROCEDURE%2C%20OVERSIGHT%2C%20AND%20SAFEGUARDS%29%20RULES%2C%202020.pdf |
| 500 | `removal-blocking-online-content-rules-2021` | https://moitt.gov.pk/Detail/MTBmMGQ3NDItOWM2Mi00N2M0LWE1ZGUtMjRlNWJlOGYwZGU0 |
| 404 | `removal-blocking-online-content-rules-2021` | https://moitt.gov.pk/SiteImage/Downloads/MoITT-YB-21-22.pdf |
| 404 | `balochistan-rti-act-2021` | https://dpr.gob.pk/wp-content/uploads/2023/11/BALOCHISTAN-right-to-information-act-2021.pdf |
| 403 | `import-export-ecommerce-rules-2021` | https://www.commerce.gov.pk/wp-content/uploads/2021/03/SRO14-2021_opt.pdf |
| 403 | `import-export-ecommerce-rules-2021` | https://www.commerce.gov.pk/sros/ |
| ETIMEDOUT | `import-export-ecommerce-rules-2021` | https://www.pcp.gov.pk/SiteImage/Downloads/29%2821%29Ex%20Gaz-II.pdf |
| 404 | `public-private-right-of-way-policy-directive-2020` | https://moitt.gov.pk/SiteImage/Misc/files/ROW%20Policy%20Directive%20.pdf |
| 500 | `public-private-right-of-way-policy-directive-2020`, `telecommunications-policy-2015` | https://moitt.gov.pk/Detail/ZTA5MTI4ZWUtMzdhMS00ZDRhLWE0YmUtZjJjNThhYTdjNzdl |
| 500 | `public-private-right-of-way-policy-directive-2020` | https://moitt.gov.pk/NewsDetail/YWU1NWUwNjUtOWEzNS00MzQzLTgzZGQtYTZmZDc4NjdiNmUy |
| 404 | `removal-blocking-online-content-rules-2020` | https://moitt.gov.pk/SiteImage/Misc/files/Corrected%20Version%20of%20Rules.pdf |
| 404 | `citizens-protection-online-harm-rules-2020` | https://moitt.gov.pk/SiteImage/Misc/files/CP%20%28Against%20Online%20Harm%29%20Rules%2C%202020.pdf |
| 403 | `ecommerce-policy-pakistan-2019` | https://www.commerce.gov.pk/wp-content/uploads/2019/11/e-Commerce_Policy_of_Pakistan_Print.pdf |
| 403 | `ecommerce-policy-pakistan-2019` | https://www.commerce.gov.pk/ecommerce-policy-2019/ |
| 404 | `telecommunications-policy-2015` | https://moitt.gov.pk/SiteImage/Misc/files/ECC%20Approval%20of%20Telecom%20Policy%202015%20.pdf |
| 404 | `broadband-quality-of-service-regulations-2014` | https://moitt.gov.pk/SiteImage/Misc/files/2_%20Broadband%20Quality%20of%20Service%20Regulations%2C%202014.pdf |
| ETIMEDOUT | `punjab-transparency-rti-act-2013` | https://lah.punjab.gov.pk/system/files/RIGHT%20TO%20INFORMATION%20ACT%202013.pdf |
| 404 | `pakistan-telecommunication-rules-2000` | https://moitt.gov.pk/SiteImage/Misc/files/Pakistan%20telecom%20rules.pdf |

## Allowlisted access protection

- https://www.secp.gov.pk/document/draft-cloud-adoption-guidelines-for-incorporated-companies/ — Received expected bot-protection status 403 for www.secp.gov.pk.
- https://www.secp.gov.pk/media-center/press-releases/secp-issues-draft-cloud-adoption-guidelines-for-companies/ — Received expected bot-protection status 403 for www.secp.gov.pk.
- https://www.secp.gov.pk/laws/guidelines/ — Received expected bot-protection status 403 for www.secp.gov.pk.

# Meaning, Man and Model

## TL;DR

- Browse entries I–IV and their supporting sources; Basmati is maintained in a separate project.
- This branch contains prepared local reader updates, not proof of a new public release.
- Start with each entry’s summary, then follow figures into data and methods.

A series by Umar Zafar. I build projects with AI, and write about what happens along the way: where the model is useful, where it isn't, and what that says about the people using it.

This repository holds every published entry and the research behind it, one folder per entry, so anyone can check the work. Each folder has the article as published, the data and sources it rests on, and the code that produced its figures, where there is any.

## Entries

| No. | Entry | Kind | Read it | Folder |
| --- | --- | --- | --- | --- |
| I | The Makkah Pact: Can a Treaty Deter War Without Starting One? | Essay | [live](https://meaning-man-and-model.vercel.app/makkah-pact.html) | [`01-makkah-pact/`](01-makkah-pact/) |
| II | Virality without an industry | Project | [live](https://meaning-man-and-model.vercel.app/virality-without-an-industry.html) | [`02-virality-without-an-industry/`](02-virality-without-an-industry/) |
| III | Pakistan’s AI policy is becoming infrastructure. Almost none of it can be shown to run. | Project | [live](https://meaning-man-and-model.vercel.app/pakistan-ai-policy-observatory.html) | [`03-pakistan-ai-policy-observatory/`](03-pakistan-ai-policy-observatory/) |
| IV | Code Donation: the situation of Pakistan’s open-source community | Essay | [live](https://umarzafar.vercel.app/code-donation.html) | [`04-code-donation/`](04-code-donation/) |

- **I — The Makkah Pact.** A game-theory reading of the Saudi–Pakistani–Turkish defence agreement, and why deterrence needs room to fail. The folder holds the essay and the two background research reports it drew on.
- **II — Virality without an industry.** Pakistan can now measure musical reach far better than it can measure musicians' livelihoods. The folder holds the research design: codebooks, a proposition matrix, a source map, an annotated bibliography, and the interview, fieldwork and ethics protocols. It also holds the code that builds the page.
- **III — Pakistan AI & tech policy: on paper, and what runs.** The local living edition, updated 9 October 2026, combines a 51-instrument policy register with the original 52-record / 111-source evidence package, 16 retrospective events and 8 watchlist follow-ups, plus 8 Punjab Office of AI events and 7 promises. It includes the datasets, generator and 59 offline output checks. The Word report and Excel workbook remain the frozen 18 Aug–3 Sep edition. The register is the repaired upstream import of 10 October 2026, reconciled with upstream main (41 Verified, 10 Unverified). The [10 October source-access audit](03-pakistan-ai-policy-observatory/intermediate/living_link_health_2026-10-10.md) still records three unreachable register URLs. This update is staged locally; the live link is not the living edition until publication is separately approved.
- **IV — Code Donation.** Pakistan built every input to an open-source economy except the one that pays for it. The folder holds the essay, a 140-economy panel, the figure scripts and the original research memo.

## Entry V — Basmati

Basmati has a seven-scene story and a separate research view. Its source is maintained in the separate Basmati project; the recorded public route is [Basmati](https://umarzafar.vercel.app/basmati.html). This repository does not contain that source package.

## How to review an entry

1. Read the entry's `README.md` first. It lists every file and what it is for.
2. Read the article. Use the live link, or open the HTML in the entry's `article/` folder in a browser. Entry III's article is its `index.html`.
3. Check a claim against its data. Each entry keeps its sources and datasets beside the article, and the READMEs point to the file behind each figure.
4. Reproduce it, if you want. The entries with code say how to rebuild their outputs and run their checks.

Corrections and challenges are welcome as GitHub issues. Please name the entry, the claim, and the evidence you think contradicts it.

## Licensing and rights

- **Entry III** carries explicit licences. Its research content and derived data are under CC BY 4.0 ([`03-pakistan-ai-policy-observatory/LICENSE`](03-pakistan-ai-policy-observatory/LICENSE)), and its code in `tools/` is under MIT ([`tools/LICENSE`](03-pakistan-ai-policy-observatory/tools/LICENSE)).
- **Entries I, II and IV** do not have a licence yet. They are published here to be read, checked and cited; all other rights are reserved by the author until a licence is added.
- **Third-party material** keeps its own terms. That covers the government pages, reports, datasets and photographs that the entries cite or show. Photograph credits and licences for Entry II are in [`assets/hiphop-pakistan/manifest.json`](02-virality-without-an-industry/assets/hiphop-pakistan/manifest.json).

## What is not in this repository

Drafts of entries that have not been published, and internal design, QA and planning notes, are left out.

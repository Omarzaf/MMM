// SPDX-License-Identifier: MIT
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadLiving } from "./html/living_data.mjs";
import { checkLivingContracts, checkLivingOutput } from "./living_output_checks.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const research = JSON.parse(readFileSync(path.join(ROOT, "intermediate/research_dataset.json"), "utf8"));
const living = loadLiving(ROOT, research);
const html = readFileSync(path.join(ROOT, "index.html"), "utf8");
const failures = (input) => checkLivingOutput(input, living, { searchCutoffUtc: research.report.search_cutoff_utc }).filter((check) => !check.passed);
const fails = (input, pattern) => assert.ok(failures(input).some((check) => pattern.test(check.name)), JSON.stringify(failures(input)));

test("living output gates pass the built page", () => assert.deepEqual(failures(html), []));

test("record gates reject missing and duplicate anchors even when ids remain in prose", () => {
  for (const id of [`reg-${living.register[0].id}`, "BF-001", `followup-${living.backfill.watchlist_followups[0].watch_id}`, "PB-001", "PP-001"]) {
    assert.ok(html.includes(`id="${id}"`), `fixture is missing ${id}`);
    fails(html.replace(`id="${id}"`, 'id="removed-record"'), /record anchors/);
    fails(`${html}<article id="${id}">duplicate</article>`, /record anchors/);
  }
});

test("month-only dates cannot regress to first-of-month precision", () => {
  const record = living.backfill.events.find((event) => event.date_precision === "month");
  const marker = `id="${record.id}"`;
  const start = html.indexOf(marker);
  const end = html.indexOf("</article>", start);
  const card = html.slice(start, end);
  const changed = card.replace(`datetime="${record.date.slice(0, 7)}"`, `datetime="${record.date}"`);
  fails(html.slice(0, start) + changed + html.slice(end), /month precision/);
});

test("provenance and coverage caveats remain gates", () => {
  fails(html.replaceAll('data-provenance="retrospective backfill"', 'data-provenance="live"'), /retrospective provenance/);
  fails(html.replaceAll("Coverage caveat", "Coverage"), /retrospective provenance/);
});

test("counts, unverified disclosures, statuses and external scripts fail independently", () => {
  fails(html.replace('data-register-count="51"', 'data-register-count="50"'), /living counts/);
  fails(html.replaceAll("Unverified. Current status could not be established", "Status confirmed"), /unverified register/);
  const promise = living.punjab.promises[0];
  const start = html.indexOf(`id="${promise.id}"`);
  const end = html.indexOf("</article>", start);
  const card = html.slice(start, end).replace(`>${promise.status}</span>`, '>Delivered</span>');
  fails(html.slice(0, start) + card + html.slice(end), /promise status/);
  fails(`${html}<script src="https://example.org/runtime.js"></script>`, /scripts embedded/);
});

test("living contract check reports a loader failure instead of a hard-coded pass", () => {
  const ok = checkLivingContracts(() => living);
  assert.equal(ok.check.passed, true);
  assert.equal(ok.living, living);
  assert.match(ok.check.detail, new RegExp(`${living.register.length} instruments`));
  const bad = checkLivingContracts(() => { throw new Error("Living-edition data failed its contracts:\nregister: broken"); });
  assert.equal(bad.check.passed, false);
  assert.equal(bad.living, null);
  assert.match(bad.check.detail, /register: broken/);
});

test("the reader TL;DR must name the retrospective backfill", () => {
  const tldr = html.match(/<div class="tldr">[\s\S]*?<\/div>/)[0];
  fails(html.replace(tldr, tldr.replaceAll("retrospective backfill", "retrospective update")), /TL;DR/);
});

test("the reader hero must keep the search cutoff and the census disclaimer", () => {
  fails(html.replace("Search cutoff — 03 Sep 2026 · 04:15 UTC", "Search cutoff — 03 Sep 2026"), /hero disclosures/);
  fails(html.replace("Status — source-bounded, not a census", "Status — complete"), /hero disclosures/);
});

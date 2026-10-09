// SPDX-License-Identifier: MIT
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadLiving } from "./html/living_data.mjs";
import { checkLivingOutput } from "./living_output_checks.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const research = JSON.parse(readFileSync(path.join(ROOT, "intermediate/research_dataset.json"), "utf8"));
const living = loadLiving(ROOT, research);
const html = readFileSync(path.join(ROOT, "index.html"), "utf8");
const failures = (input) => checkLivingOutput(input, living).filter((check) => !check.passed);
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

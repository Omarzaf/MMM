// SPDX-License-Identifier: MIT
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { esc } from "./html/format.mjs";
import { loadLiving } from "./html/living_data.mjs";
import { backfillSection, livingStats, punjabSection, registerSection } from "./html/living_sections.mjs";

const root = new URL("../", import.meta.url);
const research = JSON.parse(fs.readFileSync(new URL("intermediate/research_dataset.json", root)));
const living = loadLiving(fileURLToPath(root), research);
const stats = livingStats(living);
const ctx = { num: "I", figNo: "01", asOf: living.asOf, ledgerIds: living.ledgerIds,
  watchIds: living.watchIds, dotFor: () => "", confidenceMark: () => "" };
const linkAudit = JSON.parse(fs.readFileSync(new URL("intermediate/living_link_health_2026-10-09.json", root)));
const registerHtml = (register) => registerSection(register, stats, { ...ctx, provenance: "test fixture", linkAudit });

test("register search covers provisions and escapes record text", () => {
  const register = structuredClone(living.register);
  register[0].key_provisions = ['Unique provision <script>alert("x")</script>'];
  register[0].title = 'A title <img src=x onerror="alert(1)">';
  const html = registerHtml(register);
  const article = html.match(new RegExp(`<article[^>]+id="reg-${register[0].id}"[^>]*>`))[0];
  assert.match(article, /data-search="[^"]*unique provision &lt;script&gt;/);
  assert.doesNotMatch(html, /<script>|<img/);
});

test("source links reject executable schemes in secondary sources and actor metadata", () => {
  const register = structuredClone(living.register);
  register[0].secondary_sources = ["javascript:alert(1)"];
  assert.throws(() => registerHtml(register), /HTTP\(S\)/);
  const punjab = structuredClone(living.punjab);
  punjab.actor.official_website = "data:text/html,unsafe";
  assert.throws(() => punjabSection(punjab, stats, ctx), /HTTP\(S\)/);
  punjab.actor.official_website = null;
  punjab.actor.head.sources[0].url = "javascript:alert(1)";
  assert.throws(() => punjabSection(punjab, stats, ctx), /HTTP\(S\)/);
});

test("month-only backfill dates never acquire an invented day in rendered cards", () => {
  const html = backfillSection(living.backfill, stats, ctx);
  for (const event of living.backfill.events.filter((event) => event.date_precision === "month")) {
    const card = html.match(new RegExp(`<article[^>]+id="${event.id}"[\\s\\S]*?</article>`))[0];
    assert.match(card, /<time datetime="2026-09">September 2026<\/time>/);
    assert.doesNotMatch(card, /datetime="2026-09-01"|>1 September 2026</);
    assert.match(card, /retrospective backfill/);
  }
});

test("Punjab uncertainty, attribution and unverified handles stay explicit", () => {
  const html = punjabSection(living.punjab, stats, ctx);
  assert.match(html, /press or state media; none is the office’s own channel/);
  assert.match(html, /Not evidenced as of 2026-10-09/);
  assert.match(html, /Partly evidenced/);
  for (const handle of living.punjab.actor.unverified_handles) {
    assert.ok(html.includes(handle.handle));
    assert.doesNotMatch(html, new RegExp(`href="[^"]*${handle.handle.replace(/^@/, "")}`));
  }
  for (const promise of living.punjab.promises) {
    const card = html.match(new RegExp(`<article[^>]+id="${promise.id}"[\\s\\S]*?</article>`))[0];
    assert.ok(card.includes(esc(promise.made_by)));
  }
});

test("SVG text escapes dynamic identifiers and status descriptions", () => {
  const punjab = structuredClone(living.punjab);
  punjab.events[0].id = "PB-<script>";
  punjab.promises[0].status = "Untrusted <script>";
  const html = punjabSection(punjab, stats, ctx);
  assert.match(html, /PB-&lt;script&gt;/);
  assert.match(html, /Untrusted &lt;script&gt;/);
  assert.doesNotMatch(html, /<script>/);
});

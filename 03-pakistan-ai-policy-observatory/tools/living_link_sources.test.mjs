// SPDX-License-Identifier: MIT
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { collectLivingSources, loadLivingSources } from "./living_link_sources.mjs";
import { runLinkHealthCheck, validatePolicy } from "./link_health.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const url = (name) => `https://example.org/${name}`;
const source = (name) => ({ url: url(name), publisher: "Publisher", title: name });
function fixture() {
  return {
    register: [{ id: "act", primary_source_url: url("primary"), secondary_sources: [url("secondary")] }],
    backfill: {
      events: [{ id: "BF-001", sources: [source("event")] }],
      watchlist_followups: [{ watch_id: "W001", sources: [source("followup")] }],
    },
    punjab: {
      actor: { official_website: url("website"), head: { sources: [source("head")] }, official_handles: [{ url: url("handle") }], unverified_handles: [{ handle: "@unknown" }] },
      events: [{ id: "PB-001", sources: [source("punjab")] }],
      promises: [{ id: "PP-001", promise_sources: [source("promise")], evidence_sources: [source("evidence")] }],
    },
  };
}

test("living link audit covers every lane and retains source-file record paths", () => {
  const sources = collectLivingSources(fixture());
  assert.deepEqual(sources.map((s) => s.url), ["primary", "secondary", "event", "followup", "website", "head", "handle", "punjab", "promise", "evidence"].map(url));
  assert.equal(sources.length, 10);
  assert.deepEqual(sources.find((s) => s.url === url("followup")).references, [{
    dataset: "intermediate/backfill_2026-09-03_to_2026-10-09.json", record_id: "W001", field_path: "watchlist_followups[0].sources[0].url",
  }]);
  assert.equal(sources.find((s) => s.url === url("head")).references[0].record_id, "actor");
  assert.ok(sources.every((s) => !s.url.includes("@unknown")));
});

test("repeated URLs are probed once while every citation remains inspectable", () => {
  const input = fixture();
  input.punjab.promises[0].evidence_sources.push(source("event"));
  const sources = collectLivingSources(input);
  const shared = sources.find((s) => s.url === url("event"));
  assert.equal(sources.length, 10);
  assert.deepEqual(shared.references.map((r) => r.record_id), ["BF-001", "PP-001"]);
  assert.deepEqual(collectLivingSources(input), sources);
  input.register.reverse();
  assert.equal(collectLivingSources(input).find((s) => s.url === url("event")).source_id, shared.source_id);
});

test("malformed URL fields survive extraction and missing datasets fail closed", () => {
  const input = fixture();
  input.register[0].primary_source_url = "not a URL";
  input.register[0].secondary_sources = ["javascript:alert(1)"];
  const urls = collectLivingSources(input).map((s) => s.url);
  assert.ok(urls.includes("not a URL"));
  assert.ok(urls.includes("javascript:alert(1)"));
  delete input.punjab;
  assert.throws(() => collectLivingSources(input), /Missing living dataset: punjab/);
});

test("all committed living URLs are audited, including register secondary sources", () => {
  const sources = loadLivingSources(ROOT);
  const allUrlStrings = new Set();
  for (const file of ["register/policies.json", "intermediate/backfill_2026-09-03_to_2026-10-09.json", "intermediate/punjab_ai_office.json"]) {
    const raw = readFileSync(path.join(ROOT, file), "utf8");
    for (const match of raw.matchAll(/"(https?:[^"\n]+)"/g)) allUrlStrings.add(JSON.parse(`"${match[1]}"`));
  }
  assert.deepEqual(new Set(sources.map((s) => s.url)), allUrlStrings);
  assert.ok(sources.some((s) => s.references.some((r) => r.field_path.includes("secondary_sources"))));
  assert.ok(sources.some((s) => s.references.some((r) => r.field_path.startsWith("actor.head.sources"))));
});

test("existing checker probes every collected URL offline and preserves references", async () => {
  const sources = collectLivingSources(fixture());
  const requested = [];
  const report = await runLinkHealthCheck({
    policy: validatePolicy({ waf_allowlist: [] }), sources,
    lookupImpl: async () => [{ address: "93.184.216.34", family: 4 }],
    fetchImpl: async (target) => { requested.push(target); return new Response("ok", { status: 200 }); },
    checkedAtUtc: "2026-10-09T00:00:00.000Z",
  });
  assert.equal(report.summary.healthy, sources.length);
  assert.deepEqual(new Set(requested), new Set(sources.map((s) => s.url)));
  assert.deepEqual(report.results.map((s) => s.references), sources.map((s) => s.references));
});

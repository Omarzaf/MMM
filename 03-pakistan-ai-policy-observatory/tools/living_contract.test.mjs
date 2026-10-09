// SPDX-License-Identifier: MIT
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  validateLiving,
  validatePromises,
  contractFromResearchDataset,
  PROMISE_STATUSES,
} from "./living_contract.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RESEARCH = JSON.parse(
  fs.readFileSync(path.join(ROOT, "intermediate", "research_dataset.json"), "utf8"),
);
const CONTRACT = contractFromResearchDataset(RESEARCH, { idPrefix: "BF" });

const SOURCE = {
  url: "https://pkcert.gov.pk/advisory/26/18.pdf",
  publisher: "National CERT Pakistan",
  title: "NCA-18 advisory",
  type: "official",
  access_date: "2026-10-09",
  opened: true,
};

const BASE = {
  window: { from: "2026-09-03", to: "2026-10-09" },
  provenance: "retrospective backfill",
  generated: "2026-10-09",
  events: [
    {
      id: "BF-001",
      date: "2026-10-01",
      date_precision: "day",
      title: "National CERT GenAI advisory",
      summary: "National CERT issued an advisory on the safe and secure use of generative AI tools.",
      taxonomy: "AI_GOVERNANCE",
      lifecycle: "IN_SPAN_DEVELOPMENT",
      confidence: "High",
      sources: [SOURCE],
      unresolved_issues: "Uptake and enforcement are not evidenced.",
      provenance: "retrospective backfill",
    },
    {
      id: "BF-002",
      date: "2026-09-01",
      date_precision: "month",
      title: "Handbook circulated",
      summary: "A cybersecurity handbook for public-sector staff was reported during September 2026.",
      taxonomy: "CYBERSECURITY",
      lifecycle: "IN_SPAN_DEVELOPMENT",
      confidence: "Medium",
      sources: [{ ...SOURCE, type: "press", publisher: "Dawn" }],
      unresolved_issues: "",
      provenance: "retrospective backfill",
    },
  ],
  watchlist_followups: [
    {
      watch_id: "W004",
      topic: "Sovereign National AI Infrastructure RFP",
      trigger: "2026-09-21 15:00 PKT",
      trigger_in_window: true,
      status: "Partly evidenced",
      finding: "Deadline extended to 5 October; no award published.",
      related_event_ids: ["BF-001"],
      sources: [SOURCE],
      provenance: "retrospective backfill",
    },
  ],
};

function fixture(mutate) {
  const dataset = structuredClone(BASE);
  mutate?.(dataset);
  return dataset;
}

function assertFails(dataset, pattern, contract = CONTRACT) {
  const errors = validateLiving(dataset, contract);
  assert.ok(
    errors.some((error) => pattern.test(error)),
    `expected an error matching ${pattern}; got ${JSON.stringify(errors)}`,
  );
}

test("contract is read from the Observatory research dataset", () => {
  assert.ok(CONTRACT.taxonomy.includes("AI_GOVERNANCE"));
  assert.ok(CONTRACT.lifecycle.includes("IN_SPAN_DEVELOPMENT"));
  assert.deepEqual([...CONTRACT.confidence].sort(), ["High", "Low", "Medium"]);
  assert.equal(CONTRACT.idPrefix, "BF");
});

test("a valid fixture passes", () => {
  assert.deepEqual(validateLiving(fixture(), CONTRACT), []);
});

test("non-object input and missing contract are rejected", () => {
  assert.ok(validateLiving(null, CONTRACT).length > 0);
  assert.ok(validateLiving([], CONTRACT).length > 0);
  assert.throws(() => validateLiving(fixture(), {}), /taxonomy/);
});

test("window and top-level provenance label", () => {
  assertFails(fixture((d) => (d.window.from = "3 Sep")), /window\.from must be YYYY-MM-DD/);
  assertFails(fixture((d) => (d.window = { from: "2026-10-09", to: "2026-09-03" })), /window\.from must not be after/);
  assertFails(fixture((d) => (d.provenance = "live")), /provenance must be "retrospective backfill"/);
  assertFails(fixture((d) => (d.generated = "today")), /generated must be YYYY-MM-DD/);
});

test("events must be a non-empty array", () => {
  assertFails(fixture((d) => (d.events = [])), /events must be a non-empty array/);
  assertFails(fixture((d) => delete d.events), /events must be a non-empty array/);
});

test("ids use the configured prefix and are unique", () => {
  assertFails(fixture((d) => (d.events[0].id = "PB-001")), /id must match BF-###/);
  assertFails(fixture((d) => (d.events[0].id = "BF-1")), /id must match BF-###/);
  assertFails(fixture((d) => (d.events[1].id = "BF-001")), /duplicate id/);
  const punjab = { ...CONTRACT, idPrefix: "PB" };
  const ok = fixture((d) => {
    d.events.forEach((e, i) => (e.id = `PB-00${i + 1}`));
    d.watchlist_followups = [];
  });
  assert.deepEqual(validateLiving(ok, punjab), []);
  assertFails(fixture(), /id must match PB-###/, punjab);
});

test("missing required event field is reported", () => {
  for (const key of ["title", "summary", "taxonomy", "lifecycle", "confidence", "sources", "unresolved_issues", "date_precision"]) {
    assertFails(fixture((d) => delete d.events[0][key]), new RegExp(`missing ${key}`));
  }
});

test("dates are ISO and inside the window", () => {
  assertFails(fixture((d) => (d.events[0].date = "2026-13-01")), /date must be YYYY-MM-DD/);
  assertFails(fixture((d) => (d.events[0].date = "2026-09-02")), /outside window/);
  assertFails(fixture((d) => (d.events[0].date = "2026-10-10")), /outside window/);
  assertFails(fixture((d) => (d.events[0].date_precision = "week")), /invalid date_precision/);
  assertFails(fixture((d) => (d.events[1].date = "2026-09-15")), /month-precision date must use day 01/);
  assertFails(fixture((d) => (d.events[1].date = "2026-08-01")), /outside window/);
});

test("controlled taxonomy, lifecycle and confidence", () => {
  assertFails(fixture((d) => (d.events[0].taxonomy = "ROBOTS")), /invalid taxonomy/);
  assertFails(fixture((d) => (d.events[0].lifecycle = "DONE")), /invalid lifecycle/);
  assertFails(fixture((d) => (d.events[0].confidence = "Certain")), /invalid confidence/);
});

test("event provenance label is required on every record", () => {
  assertFails(fixture((d) => (d.events[0].provenance = "live briefing")), /provenance must be "retrospective backfill"/);
});

test("summary and title must carry content", () => {
  assertFails(fixture((d) => (d.events[0].title = "  ")), /title is empty/);
  assertFails(fixture((d) => (d.events[0].summary = "Short.")), /summary is too short/);
});

test("sources: at least one, https, typed, dated and opened", () => {
  assertFails(fixture((d) => (d.events[0].sources = [])), /at least one source/);
  assertFails(fixture((d) => (d.events[0].sources[0].url = "http://pkcert.gov.pk/a.pdf")), /url must be a valid HTTPS URL/);
  assertFails(fixture((d) => (d.events[0].sources[0].url = "not a url")), /url must be a valid HTTPS URL/);
  assertFails(fixture((d) => (d.events[0].sources[0].type = "blog")), /type must be official or press/);
  assertFails(fixture((d) => (d.events[0].sources[0].opened = false)), /opened must be true/);
  assertFails(fixture((d) => delete d.events[0].sources[0].opened), /opened must be true/);
  assertFails(fixture((d) => (d.events[0].sources[0].access_date = "9 Oct")), /access_date must be YYYY-MM-DD/);
  assertFails(fixture((d) => (d.events[0].sources[0].publisher = "")), /publisher is empty/);
});

test("watchlist follow-ups are optional but validated when present", () => {
  assert.deepEqual(validateLiving(fixture((d) => delete d.watchlist_followups), CONTRACT), []);
  assertFails(fixture((d) => (d.watchlist_followups = {})), /watchlist_followups must be an array/);
  assertFails(fixture((d) => (d.watchlist_followups[0].watch_id = "X1")), /watch_id must match W###/);
  assertFails(fixture((d) => d.watchlist_followups.push(structuredClone(d.watchlist_followups[0]))), /duplicate watch_id/);
  assertFails(fixture((d) => (d.watchlist_followups[0].status = "Done")), /invalid status/);
  assertFails(fixture((d) => (d.watchlist_followups[0].related_event_ids = ["BF-099"])), /unknown related event BF-099/);
  assertFails(fixture((d) => (d.watchlist_followups[0].sources = [])), /at least one source/);
  assertFails(fixture((d) => (d.watchlist_followups[0].sources[0].opened = false)), /opened must be true/);
  assertFails(fixture((d) => (d.watchlist_followups[0].provenance = "")), /provenance must be "retrospective backfill"/);
  assertFails(fixture((d) => (d.watchlist_followups[0].finding = "")), /finding is empty/);
});

const BACKFILL_FILE = path.join(ROOT, "intermediate", "backfill_2026-09-03_to_2026-10-09.json");

test("committed backfill dataset passes the contract", { skip: !fs.existsSync(BACKFILL_FILE) && "backfill dataset not yet written" }, () => {
  const file = BACKFILL_FILE;
  const dataset = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.deepEqual(validateLiving(dataset, CONTRACT), []);
  assert.deepEqual(dataset.window, { from: "2026-09-03", to: "2026-10-09" });
  const watchIds = new Set(dataset.watchlist_followups.map((f) => f.watch_id));
  const inWindow = RESEARCH.watchlist.filter((w) => {
    const date = String(w.date_or_trigger).slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= "2026-09-03" && date <= "2026-10-09";
  });
  assert.ok(inWindow.length > 0);
  for (const item of inWindow) assert.ok(watchIds.has(item.watch_id), `missing follow-up for ${item.watch_id}`);
});

test("idPrefix must be uppercase letters only", () => {
  assert.throws(() => validateLiving(fixture(), { ...CONTRACT, idPrefix: "B.F" }), /idPrefix/);
  assert.throws(() => validateLiving(fixture(), { ...CONTRACT, idPrefix: "bf" }), /idPrefix/);
  assert.throws(() => validateLiving(fixture(), { ...CONTRACT, idPrefix: ".*" }), /idPrefix/);
});

test("window may open in February for the Punjab lane", () => {
  const punjab = { ...CONTRACT, idPrefix: "PB" };
  const ok = fixture((d) => {
    d.window = { from: "2026-02-01", to: "2026-10-09" };
    d.events.forEach((e, i) => (e.id = `PB-00${i + 1}`));
    d.events[0].date = "2026-02-09";
    d.events[1].date = "2026-02-01";
    delete d.watchlist_followups;
  });
  assert.deepEqual(validateLiving(ok, punjab), []);
  assertFails(fixture((d) => {
    d.window = { from: "2026-02-01", to: "2026-10-09" };
    d.events.forEach((e, i) => (e.id = `PB-00${i + 1}`));
    d.events[0].date = "2026-01-31";
  }), /outside window/, punjab);
});

const PROMISE = {
  id: "PP-001",
  promise: "The AI Governance Policy will be introduced in July.",
  made_by: "Provincial Adviser on AI Ali Dar, briefing Chief Minister Maryam Nawaz Sharif",
  made_where: "Roadmap approval meeting chaired by the Chief Minister, Lahore",
  made_on: "2026-03-12",
  made_on_precision: "day",
  promised_date: "2026-07-01",
  promised_date_precision: "month",
  status: "Not evidenced as of 2026-10-09",
  finding: "No published policy, notification or launch report was found.",
  promise_sources: [{ ...SOURCE, type: "press", publisher: "The News" }],
  evidence_sources: [],
  provenance: "retrospective backfill",
};

function promises(mutate) {
  const list = [structuredClone(PROMISE), { ...structuredClone(PROMISE), id: "PP-002", status: "Partly evidenced", evidence_sources: [structuredClone(SOURCE)] }];
  mutate?.(list);
  return list;
}

function assertPromiseFails(list, pattern) {
  const errors = validatePromises(list);
  assert.ok(errors.some((e) => pattern.test(e)), `expected ${pattern}; got ${JSON.stringify(errors)}`);
}

test("promise status enum is exactly the three spec values", () => {
  assert.deepEqual(PROMISE_STATUSES, ["Evidenced", "Partly evidenced", "Not evidenced as of 2026-10-09"]);
});

test("valid promises pass", () => {
  assert.deepEqual(validatePromises(promises()), []);
});

test("promises must be a non-empty array of objects", () => {
  assert.ok(validatePromises({}).some((e) => /promises must be a non-empty array/.test(e)));
  assert.ok(validatePromises([]).some((e) => /promises must be a non-empty array/.test(e)));
  assertPromiseFails(promises((l) => (l[0] = "x")), /must be an object/);
});

test("promise ids are PP-### and unique", () => {
  assertPromiseFails(promises((l) => (l[0].id = "PB-001")), /id must match PP-###/);
  assertPromiseFails(promises((l) => (l[1].id = "PP-001")), /duplicate id/);
});

test("promise status is controlled", () => {
  assertPromiseFails(promises((l) => (l[0].status = "Not evidenced")), /invalid status/);
  assertPromiseFails(promises((l) => (l[0].status = "Delivered")), /invalid status/);
});

test("promise is attributed to who made it, where and when", () => {
  for (const key of ["promise", "made_by", "made_where"]) {
    assertPromiseFails(promises((l) => (l[0][key] = " ")), new RegExp(`${key} is empty`));
    assertPromiseFails(promises((l) => delete l[0][key]), new RegExp(`missing ${key}`));
  }
  assertPromiseFails(promises((l) => (l[0].made_on = "March 2026")), /made_on must be YYYY-MM-DD/);
  assertPromiseFails(promises((l) => (l[0].promised_date = "July")), /promised_date must be YYYY-MM-DD/);
  assertPromiseFails(promises((l) => (l[0].promised_date_precision = "quarter")), /invalid promised_date_precision/);
  assertPromiseFails(promises((l) => (l[0].promised_date = "2026-07-15")), /month-precision promised_date must use day 01/);
});

test("promise needs an opened https source for the promise itself", () => {
  assertPromiseFails(promises((l) => (l[0].promise_sources = [])), /at least one source/);
  assertPromiseFails(promises((l) => (l[0].promise_sources[0].opened = false)), /opened must be true/);
  assertPromiseFails(promises((l) => (l[0].promise_sources[0].url = "http://x.pk")), /HTTPS/);
});

test("evidenced statuses need evidence sources; finding and provenance required", () => {
  assertPromiseFails(promises((l) => (l[1].evidence_sources = [])), /evidence source required/);
  assertPromiseFails(promises((l) => (l[0].evidence_sources = {})), /evidence_sources must be an array/);
  assertPromiseFails(promises((l) => (l[1].evidence_sources[0].opened = false)), /opened must be true/);
  assertPromiseFails(promises((l) => (l[0].finding = "")), /finding is empty/);
  assertPromiseFails(promises((l) => (l[0].provenance = "live")), /provenance must be "retrospective backfill"/);
});

test("promise made_on_precision is required and controlled", () => {
  assertPromiseFails(promises((l) => delete l[0].made_on_precision), /missing made_on_precision/);
  assertPromiseFails(promises((l) => (l[0].made_on_precision = "week")), /invalid made_on_precision/);
  assertPromiseFails(promises((l) => (l[0].made_on_precision = "month")), /month-precision made_on must use day 01/);
});

test("promise related_event_ids are checked against known event ids when given", () => {
  const known = { eventIds: ["PB-001", "PB-002"] };
  const ok = promises((l) => l.forEach((p) => (p.related_event_ids = ["PB-002"])));
  assert.deepEqual(validatePromises(ok, known), []);
  const bad = promises((l) => (l[0].related_event_ids = ["PB-099"]));
  assert.ok(validatePromises(bad, known).some((e) => /unknown related event PB-099/.test(e)));
  const notArray = promises((l) => (l[0].related_event_ids = "PB-002"));
  assert.ok(validatePromises(notArray, known).some((e) => /related_event_ids must be an array/.test(e)));
});

const PUNJAB_FILE = path.join(ROOT, "intermediate", "punjab_ai_office.json");

test("committed Punjab lane passes the contract", { skip: !fs.existsSync(PUNJAB_FILE) && "Punjab lane not yet written" }, () => {
  const dataset = JSON.parse(fs.readFileSync(PUNJAB_FILE, "utf8"));
  const punjab = contractFromResearchDataset(RESEARCH, { idPrefix: "PB" });
  assert.deepEqual(validateLiving(dataset, punjab), []);
  assert.deepEqual(validatePromises(dataset.promises, { eventIds: dataset.events.map((e) => e.id) }), []);
  assert.ok(fs.readFileSync(PUNJAB_FILE, "utf8").endsWith("\n"), "dataset file must end with a newline");
  assert.deepEqual(dataset.window, { from: "2026-02-01", to: "2026-10-09" });
  const backfill = JSON.parse(fs.readFileSync(BACKFILL_FILE, "utf8"));
  const bfIds = new Set(backfill.events.map((e) => e.id));
  for (const id of dataset.actor.related_backfill_ids ?? []) assert.ok(bfIds.has(id), `unknown backfill id ${id}`);
  for (const event of dataset.events) {
    for (const id of event.see_also ?? []) assert.ok(bfIds.has(id), `${event.id}: unknown see_also ${id}`);
  }
});

// SPDX-License-Identifier: MIT
import assert from "node:assert/strict";
import test from "node:test";
import { byChrono, chronoKey, esc, formatDate, periodEnd, roman, slugify, words } from "./html/format.mjs";

test("formatDate respects precision and never renders a month placeholder as day 1", () => {
  assert.equal(formatDate("2016-08-18", "day"), "18 August 2016");
  assert.equal(formatDate("2026-09-01", "month"), "September 2026");
  assert.equal(formatDate("2026-01-01", "year"), "2026");
  assert.doesNotMatch(formatDate("2026-09-01", "month"), /\b1\b/);
  assert.throws(() => formatDate("2026-9-1", "day"));
  assert.throws(() => formatDate("2026-09-01", "week"));
});

test("chronoKey places imprecise dates after the dated records of their period", () => {
  const rows = [
    { id: "BF-003", date: "2026-09-01", p: "month" },
    { id: "BF-013", date: "2026-10-01", p: "day" },
    { id: "BF-009", date: "2026-09-24", p: "day" },
    { id: "BF-001", date: "2026-09-04", p: "day" },
  ];
  const sorted = rows.sort(byChrono((r) => r.date, (r) => r.p, (r) => r.id)).map((r) => r.id);
  assert.deepEqual(sorted, ["BF-001", "BF-009", "BF-003", "BF-013"]);
  assert.ok(chronoKey("2026-01-01", "year") > chronoKey("2026-12-31", "day"));
  assert.ok(chronoKey("2026-01-01", "year") < chronoKey("2027-01-01", "day"));
});

test("periodEnd covers the whole month or year", () => {
  assert.equal(periodEnd("2026-09-01", "month"), "2026-09-30");
  assert.equal(periodEnd("2024-02-01", "month"), "2024-02-29");
  assert.equal(periodEnd("2026-01-01", "year"), "2026-12-31");
  assert.equal(periodEnd("2026-10-05", "day"), "2026-10-05");
});

test("small helpers", () => {
  assert.equal(esc('<a href="x">&</a>'), "&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;");
  assert.equal(slugify("Cybercrime & online speech"), "cybercrime-online-speech");
  assert.equal(words(51), "fifty-one");
  assert.equal(words(16), "sixteen");
  assert.equal(words(120), "120");
  assert.equal(roman(13), "XIII");
});

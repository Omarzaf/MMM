// SPDX-License-Identifier: MIT
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { validateRegister } from "./register_contract.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REGISTER = JSON.parse(
  fs.readFileSync(path.join(ROOT, "register", "policies.json"), "utf8"),
);

function fixture(mutate) {
  const records = structuredClone(REGISTER);
  mutate(records);
  return records;
}

function assertFails(records, pattern) {
  const errors = validateRegister(records);
  assert.ok(
    errors.some((error) => pattern.test(error)),
    `expected an error matching ${pattern}; got ${JSON.stringify(errors)}`,
  );
}

const firstVerified = (records) => records.find((r) => r.verification === "Verified");
const firstUnverified = (records) => records.find((r) => r.verification === "Unverified");

test("imported register passes with 51 records", () => {
  assert.equal(REGISTER.length, 51);
  assert.deepEqual(validateRegister(REGISTER), []);
});

test("non-array input is rejected", () => {
  assert.ok(validateRegister({}).length > 0);
});

test("record count must be 40-60", () => {
  assertFails(REGISTER.slice(0, 39), /40.60/);
  assertFails([...REGISTER, ...REGISTER.slice(0, 10).map((r) => ({ ...r, id: `${r.id}-x` }))], /40.60/);
  const [message] = validateRegister(REGISTER.slice(0, 39)).filter((e) => /requires/.test(e));
  assert.equal(message, "register requires 40–60 records; found 39");
});

test("missing required field is reported", () => {
  assertFails(fixture((r) => delete r[0].summary), /missing summary/);
  assertFails(fixture((r) => delete r[0].date_precision), /missing date_precision/);
});

test("unique ids and slug format", () => {
  assertFails(fixture((r) => (r[1].id = r[0].id)), /duplicate id/);
  assertFails(fixture((r) => (r[0].id = "Bad_ID")), /lowercase slug/);
});

test("controlled domains, type, status, verification", () => {
  assertFails(fixture((r) => (r[0].domains = ["Made up"])), /invalid domain/);
  assertFails(fixture((r) => (r[0].domains = [])), /domains must be a non-empty array/);
  assertFails(fixture((r) => (r[0].type = "Memo")), /invalid type/);
  assertFails(fixture((r) => (r[0].status = "Active")), /invalid status/);
  assertFails(fixture((r) => (r[0].verification = "Maybe")), /invalid verification/);
});

test("Unverified verification and Unverified status must align both ways", () => {
  assertFails(
    fixture((r) => (firstUnverified(r).status = "In force")),
    /Unverified verification requires Unverified status/,
  );
  assertFails(
    fixture((r) => (firstVerified(r).status = "Unverified")),
    /Unverified status requires Unverified verification/,
  );
});

test("ISO dates and precision rules", () => {
  assertFails(fixture((r) => (r[0].date_enacted = "2016-13-40")), /date_enacted must be YYYY-MM-DD/);
  assertFails(fixture((r) => (r[0].date_enacted = "18 Aug 2016")), /date_enacted must be YYYY-MM-DD/);
  assertFails(fixture((r) => (r[0].last_verified = "yesterday")), /last_verified must be YYYY-MM-DD/);
  assertFails(fixture((r) => (r[0].date_precision = "decade")), /invalid date_precision/);
  assertFails(
    fixture((r) => ((r[0].date_precision = "month"), (r[0].date_enacted = "2016-08-18"))),
    /month-precision date must use day 01/,
  );
  assertFails(
    fixture((r) => ((r[0].date_precision = "year"), (r[0].date_enacted = "2016-08-01"))),
    /year-precision date must use 01-01/,
  );
});

test("last_amended null rules", () => {
  assertFails(
    fixture((r) => ((r[0].last_amended = null), (r[0].last_amended_precision = "day"))),
    /last_amended_precision must be null when last_amended is null/,
  );
  assertFails(
    fixture((r) => ((r[0].last_amended = "2020-01-05"), (r[0].last_amended_precision = null))),
    /invalid last_amended_precision/,
  );
  assertFails(fixture((r) => (r[0].last_amended = "nope")), /last_amended must be null or YYYY-MM-DD/);
  assertFails(
    fixture((r) => ((r[0].last_amended = "2020-03-05"), (r[0].last_amended_precision = "month"))),
    /month-precision amendment must use day 01/,
  );
  assertFails(
    fixture((r) => ((r[0].last_amended = "2020-03-01"), (r[0].last_amended_precision = "year"))),
    /year-precision amendment must use 01-01/,
  );
});

test("primary and secondary sources must be HTTPS", () => {
  assertFails(
    fixture((r) => (r[0].primary_source_url = "http://example.gov.pk/a")),
    /primary_source_url must be a valid HTTPS URL/,
  );
  assertFails(fixture((r) => (r[0].primary_source_url = "")), /primary_source_url must be a valid HTTPS URL/);
  assertFails(
    fixture((r) => (r[0].secondary_sources = ["http://example.com/x"])),
    /secondary source must be a valid HTTPS URL/,
  );
});

test("related ids must exist and arrays must be arrays", () => {
  assertFails(fixture((r) => (r[0].related = ["no-such-record"])), /unknown related id no-such-record/);
  assertFails(fixture((r) => (r[0].related = "x")), /related must be an array/);
  assertFails(fixture((r) => (r[0].key_provisions = [])), /key_provisions must be a non-empty array/);
  assertFails(fixture((r) => (r[0].affects = [])), /affects must be a non-empty array/);
});

test("text fields and controversy shape", () => {
  assertFails(fixture((r) => (r[0].title = " ")), /title is empty/);
  assertFails(fixture((r) => (r[0].summary = "short")), /summary is too short/);
  assertFails(fixture((r) => (r[0].controversy = 5)), /controversy must be null or a string/);
});

test("malformed records return validation errors instead of throwing", () => {
  for (const value of [null, "instrument", 42, [], false]) {
    assertFails(fixture((records) => (records[0] = value)), /must be an object/);
  }
});

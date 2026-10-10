// SPDX-License-Identifier: MIT
// Small, pure formatting helpers for the living edition of index.html.
// Everything here is deterministic: no clocks, no locale-dependent output.

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export const esc = (value = "") =>
  String(value).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export const slugify = (value) =>
  String(value ?? "")
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** Label an existing controlled code such as IN_SPAN_DEVELOPMENT for display. */
export const codeLabel = (value) =>
  String(value || "Uncategorised").replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

/**
 * Render an ISO date at the precision the source establishes:
 * day → "18 August 2016", month → "September 2026", year → "2016".
 * A month- or year-precision placeholder (YYYY-MM-01, YYYY-01-01) never
 * renders as a day.
 */
export function formatDate(iso, precision = "day") {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? ""));
  if (!match) throw new Error(`formatDate: not an ISO date: ${iso}`);
  const [, year, month, day] = match;
  if (precision === "year") return year;
  if (precision === "month") return `${MONTHS[Number(month) - 1]} ${year}`;
  if (precision === "day") return `${Number(day)} ${MONTHS[Number(month) - 1]} ${year}`;
  throw new Error(`formatDate: unknown precision ${precision}`);
}

const SHORT_MONTHS = MONTHS.map((m) => m.slice(0, 3));

/** "2026-09-03T04:15:00Z" → "03 Sep 2026 · 04:15 UTC", the verified-snapshot cutoff label. */
export function utcStamp(value) {
  const d = new Date(value);
  if (Number.isNaN(d.valueOf())) throw new Error(`utcStamp: not a date: ${value}`);
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(d.getUTCDate())} ${SHORT_MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()} · ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;
}

/** "2026-09-03" → "3 Sep"; a compact day label for ranges in reader chrome. */
export function shortDate(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ""));
  if (!match) throw new Error(`shortDate: not an ISO date: ${iso}`);
  return `${Number(match[3])} ${SHORT_MONTHS[Number(match[2]) - 1]}`;
}

/** Only an HTTP(S) URL without credentials may become a source link. */
export function sourceHref(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error("Source links require an HTTP(S) URL without credentials"); }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("Source links require an HTTP(S) URL without credentials");
  }
  return esc(value);
}

/** A short note for dates the source does not establish to the day. */
export const precisionNote = (precision) =>
  precision === "month" ? "Day not established" : precision === "year" ? "Month and day not established" : "";

/**
 * Chronological sort key that respects precision. A record known only to the
 * month or year sorts after every day-dated record in that month or year, so a
 * month placeholder such as 2026-09-01 is never read as 1 September.
 */
export function chronoKey(iso, precision = "day") {
  const value = String(iso);
  if (precision === "year") return `${value.slice(0, 4)}-13`;
  if (precision === "month") return `${value.slice(0, 7)}-32`;
  return value;
}

/** Last ISO day covered by a date at its precision. */
export function periodEnd(iso, precision = "day") {
  const [year, month] = String(iso).split("-").map(Number);
  if (precision === "year") return `${year}-12-31`;
  if (precision === "month") return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  return String(iso);
}

export const byChrono = (getDate, getPrecision, getId) => (a, b) => {
  const ka = chronoKey(getDate(a), getPrecision(a));
  const kb = chronoKey(getDate(b), getPrecision(b));
  if (ka !== kb) return ka < kb ? -1 : 1;
  const ia = getId(a), ib = getId(b);
  return ia < ib ? -1 : ia > ib ? 1 : 0;
};

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

/** Spell a whole number below 100 in words ("fifty-one"); larger numbers stay numeric. */
export function words(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 99) return String(value);
  if (n < 20) return ONES[n];
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? `-${ONES[n % 10]}` : ""}`;
}

export const capitalise = (value) => String(value).replace(/^./, (c) => c.toUpperCase());

const ROMAN = [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
export function roman(value) {
  let n = Number(value), out = "";
  for (const [size, glyph] of ROMAN) while (n >= size) { out += glyph; n -= size; }
  return out;
}

/**
 * Split the register's upstream `last_verified` dates into what each one checked.
 * The earliest date is the register-wide legal-status check. A later date marks
 * a record whose cited sources upstream re-opened afterwards (PakTechPolicy's
 * 10 October 2026 source repair changed links and dates, never a status or
 * verification label), so it re-checks the links, not legal status.
 */
export function registerChecks(register) {
  const dates = register.map((r) => r.last_verified).sort();
  const statusDate = dates[0];
  const linkRechecks = [...new Set(dates.filter((d) => d > statusDate))]
    .map((date) => ({ date, count: dates.filter((d) => d === date).length }));
  return { statusDate, linkRechecks };
}

/** "source links for 15 records were re-checked on 10 October 2026" (joined with "; "), or "". */
export function linkRecheckPhrase(linkRechecks, dateFormat = (iso) => formatDate(iso, "day")) {
  return linkRechecks.map(({ date, count }) =>
    `source links for ${count} ${count === 1 ? "record were" : "records were"} re-checked on ${dateFormat(date)}`).join("; ");
}

/** Per-record check label: legal status date, plus a later link re-check when there is one. */
export function recordCheckLabel(record, statusDate, dateFormat = (iso) => formatDate(iso, "day")) {
  return record.last_verified > statusDate
    ? `legal status last checked upstream ${dateFormat(statusDate)}; source links re-checked ${dateFormat(record.last_verified)}`
    : `legal status last checked upstream ${dateFormat(record.last_verified)}`;
}

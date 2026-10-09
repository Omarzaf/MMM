// SPDX-License-Identifier: MIT
// Validator for the living-edition datasets that extend the 18 Aug–3 Sep 2026
// Observatory window: the retrospective backfill (BF-###) and, via idPrefix,
// the Punjab Office of AI lane (PB-###) with its promise tracker (PP-###).
// Controlled vocabularies are read from intermediate/research_dataset.json so
// no new codes can be introduced here.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const RESEARCH_PATH = path.join(ROOT, "intermediate", "research_dataset.json");
const BACKFILL_PATH = path.join(ROOT, "intermediate", "backfill_2026-09-03_to_2026-10-09.json");

export const PROVENANCE_LABEL = "retrospective backfill";
export const PRECISIONS = ["day", "month"];
export const SOURCE_TYPES = ["official", "press"];
export const AS_OF = "2026-10-09";
export const FOLLOWUP_STATUSES = [
  "Outcome evidenced",
  "Partly evidenced",
  `No outcome evidenced as of ${AS_OF}`,
  "Target superseded",
];
export const PROMISE_STATUSES = ["Evidenced", "Partly evidenced", `Not evidenced as of ${AS_OF}`];
export const MIN_SUMMARY_LENGTH = 40;

const EVENT_REQUIRED = [
  "id", "date", "date_precision", "title", "summary", "taxonomy", "lifecycle",
  "confidence", "sources", "unresolved_issues", "provenance",
];
const PROMISE_REQUIRED = [
  "id", "promise", "made_by", "made_where", "made_on", "made_on_precision", "promised_date", "promised_date_precision",
  "status", "finding", "promise_sources", "evidence_sources", "provenance",
];
const FOLLOWUP_REQUIRED = [
  "watch_id", "topic", "trigger", "status", "finding", "related_event_ids", "sources", "provenance",
];

function isIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ""))) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function isHttpsUrl(value) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function lastDayOfMonth(isoFirst) {
  const [year, month] = isoFirst.split("-").map(Number);
  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
}

/** Build the contract options from the Observatory research dataset. */
export function contractFromResearchDataset(research, { idPrefix, provenance = PROVENANCE_LABEL } = {}) {
  return {
    taxonomy: [...research.taxonomy],
    lifecycle: [...research.lifecycle_values],
    confidence: Object.keys(research.confidence_rubric),
    idPrefix,
    provenance,
  };
}

function checkSources(label, sources, errors) {
  if (!Array.isArray(sources) || sources.length === 0) {
    errors.push(`${label}: at least one source is required`);
    return;
  }
  sources.forEach((source, index) => {
    const where = `${label} source ${index + 1}`;
    if (!isPlainObject(source)) {
      errors.push(`${where}: must be an object`);
      return;
    }
    if (!isHttpsUrl(source.url)) errors.push(`${where}: url must be a valid HTTPS URL`);
    if (!String(source.publisher ?? "").trim()) errors.push(`${where}: publisher is empty`);
    if (!SOURCE_TYPES.includes(source.type)) errors.push(`${where}: type must be official or press`);
    if (!isIsoDate(source.access_date)) errors.push(`${where}: access_date must be YYYY-MM-DD`);
    if (source.opened !== true) errors.push(`${where}: opened must be true`);
  });
}

function checkProvenance(label, value, expected, errors) {
  if (value !== expected) errors.push(`${label}: provenance must be "${expected}"`);
}

/**
 * Validate a living-edition dataset. Returns a list of error strings (empty when valid).
 * options: { taxonomy: string[], lifecycle: string[], confidence: string[], idPrefix: string,
 *            provenance?: string }
 */
export function validateLiving(dataset, options = {}) {
  const { taxonomy, lifecycle, confidence, idPrefix } = options;
  const provenance = options.provenance ?? PROVENANCE_LABEL;
  if (!Array.isArray(taxonomy) || !Array.isArray(lifecycle) || !Array.isArray(confidence) || !idPrefix) {
    throw new Error("validateLiving requires taxonomy, lifecycle, confidence and idPrefix options");
  }
  if (!/^[A-Z]+$/.test(idPrefix)) throw new Error("idPrefix must be uppercase letters only");
  if (!isPlainObject(dataset)) return ["dataset must be an object"];

  const errors = [];
  const window = isPlainObject(dataset.window) ? dataset.window : {};
  const windowOk = isIsoDate(window.from) && isIsoDate(window.to);
  if (!isIsoDate(window.from)) errors.push("window.from must be YYYY-MM-DD");
  if (!isIsoDate(window.to)) errors.push("window.to must be YYYY-MM-DD");
  if (windowOk && window.from > window.to) errors.push("window.from must not be after window.to");
  checkProvenance("dataset", dataset.provenance, provenance, errors);
  if (!isIsoDate(dataset.generated)) errors.push("generated must be YYYY-MM-DD");

  const events = dataset.events;
  if (!Array.isArray(events) || events.length === 0) {
    errors.push("events must be a non-empty array");
  }
  const idPattern = new RegExp(`^${idPrefix}-\\d{3}$`);
  const ids = new Set();
  for (const [index, event] of (Array.isArray(events) ? events : []).entries()) {
    if (!isPlainObject(event)) {
      errors.push(`event ${index + 1}: must be an object`);
      continue;
    }
    const label = event.id || `event ${index + 1}`;
    for (const key of EVENT_REQUIRED) {
      if (!(key in event)) errors.push(`${label}: missing ${key}`);
    }
    if (!idPattern.test(event.id ?? "")) errors.push(`${label}: id must match ${idPrefix}-###`);
    if (ids.has(event.id)) errors.push(`${label}: duplicate id`);
    ids.add(event.id);

    if (!isIsoDate(event.date)) {
      errors.push(`${label}: date must be YYYY-MM-DD`);
    } else if ("date_precision" in event && !PRECISIONS.includes(event.date_precision)) {
      errors.push(`${label}: invalid date_precision`);
    } else if (event.date_precision === "month" && !event.date.endsWith("-01")) {
      errors.push(`${label}: month-precision date must use day 01`);
    } else if (windowOk) {
      // A month-precision date covers its whole month; it must overlap the window.
      const start = event.date;
      const end = event.date_precision === "month" ? lastDayOfMonth(event.date) : event.date;
      const inside = event.date_precision === "month"
        ? end >= window.from && start <= window.to
        : start >= window.from && start <= window.to;
      if (!inside) errors.push(`${label}: date ${event.date} outside window ${window.from}..${window.to}`);
    }

    if ("taxonomy" in event && !taxonomy.includes(event.taxonomy)) errors.push(`${label}: invalid taxonomy`);
    if ("lifecycle" in event && !lifecycle.includes(event.lifecycle)) errors.push(`${label}: invalid lifecycle`);
    if ("confidence" in event && !confidence.includes(event.confidence)) errors.push(`${label}: invalid confidence`);
    if ("title" in event && !String(event.title ?? "").trim()) errors.push(`${label}: title is empty`);
    if ("summary" in event && String(event.summary ?? "").trim().length < MIN_SUMMARY_LENGTH) {
      errors.push(`${label}: summary is too short`);
    }
    if ("unresolved_issues" in event && typeof event.unresolved_issues !== "string") {
      errors.push(`${label}: unresolved_issues must be a string`);
    }
    if ("sources" in event) checkSources(label, event.sources, errors);
    if ("provenance" in event) checkProvenance(label, event.provenance, provenance, errors);
  }

  if ("watchlist_followups" in dataset) {
    const followups = dataset.watchlist_followups;
    if (!Array.isArray(followups)) {
      errors.push("watchlist_followups must be an array");
    } else {
      const watchIds = new Set();
      followups.forEach((followup, index) => {
        if (!isPlainObject(followup)) {
          errors.push(`follow-up ${index + 1}: must be an object`);
          return;
        }
        const label = followup.watch_id || `follow-up ${index + 1}`;
        for (const key of FOLLOWUP_REQUIRED) {
          if (!(key in followup)) errors.push(`${label}: missing ${key}`);
        }
        if (!/^W\d{3}$/.test(followup.watch_id ?? "")) errors.push(`${label}: watch_id must match W###`);
        if (watchIds.has(followup.watch_id)) errors.push(`${label}: duplicate watch_id`);
        watchIds.add(followup.watch_id);
        if (!FOLLOWUP_STATUSES.includes(followup.status)) errors.push(`${label}: invalid status`);
        if ("finding" in followup && !String(followup.finding ?? "").trim()) errors.push(`${label}: finding is empty`);
        if (!Array.isArray(followup.related_event_ids)) {
          errors.push(`${label}: related_event_ids must be an array`);
        } else {
          for (const id of followup.related_event_ids) {
            if (!ids.has(id)) errors.push(`${label}: unknown related event ${id}`);
          }
        }
        if ("sources" in followup) checkSources(label, followup.sources, errors);
        checkProvenance(label, followup.provenance, provenance, errors);
      });
    }
  }
  return errors;
}

/**
 * Validate a promise tracker (PP-###). Each promise is attributed (who, where, when),
 * cites at least one opened HTTPS source for the promise itself, and carries one of
 * PROMISE_STATUSES; "Evidenced" and "Partly evidenced" need at least one evidence source.
 * options.eventIds, when given, is the list of event ids that related_event_ids may cite.
 */
export function validatePromises(promises, { provenance = PROVENANCE_LABEL, eventIds } = {}) {
  if (!Array.isArray(promises) || promises.length === 0) return ["promises must be a non-empty array"];
  const errors = [];
  const ids = new Set();
  promises.forEach((promise, index) => {
    if (!isPlainObject(promise)) {
      errors.push(`promise ${index + 1}: must be an object`);
      return;
    }
    const label = promise.id || `promise ${index + 1}`;
    for (const key of PROMISE_REQUIRED) {
      if (!(key in promise)) errors.push(`${label}: missing ${key}`);
    }
    if (!/^PP-\d{3}$/.test(promise.id ?? "")) errors.push(`${label}: id must match PP-###`);
    if (ids.has(promise.id)) errors.push(`${label}: duplicate id`);
    ids.add(promise.id);
    for (const key of ["promise", "made_by", "made_where", "finding"]) {
      if (key in promise && !String(promise[key] ?? "").trim()) errors.push(`${label}: ${key} is empty`);
    }
    if ("made_on" in promise && !isIsoDate(promise.made_on)) {
      errors.push(`${label}: made_on must be YYYY-MM-DD`);
    } else if ("made_on_precision" in promise) {
      if (!PRECISIONS.includes(promise.made_on_precision)) {
        errors.push(`${label}: invalid made_on_precision`);
      } else if (promise.made_on_precision === "month" && !String(promise.made_on).endsWith("-01")) {
        errors.push(`${label}: month-precision made_on must use day 01`);
      }
    }
    if ("related_event_ids" in promise || eventIds) {
      if (!Array.isArray(promise.related_event_ids)) {
        errors.push(`${label}: related_event_ids must be an array`);
      } else if (eventIds) {
        const known = new Set(eventIds);
        for (const id of promise.related_event_ids) {
          if (!known.has(id)) errors.push(`${label}: unknown related event ${id}`);
        }
      }
    }
    if ("promised_date" in promise) {
      if (!isIsoDate(promise.promised_date)) {
        errors.push(`${label}: promised_date must be YYYY-MM-DD`);
      } else if (!PRECISIONS.includes(promise.promised_date_precision)) {
        errors.push(`${label}: invalid promised_date_precision`);
      } else if (promise.promised_date_precision === "month" && !promise.promised_date.endsWith("-01")) {
        errors.push(`${label}: month-precision promised_date must use day 01`);
      }
    }
    if (!PROMISE_STATUSES.includes(promise.status)) errors.push(`${label}: invalid status`);
    if ("promise_sources" in promise) checkSources(`${label} promise`, promise.promise_sources, errors);
    if ("evidence_sources" in promise) {
      if (!Array.isArray(promise.evidence_sources)) {
        errors.push(`${label}: evidence_sources must be an array`);
      } else if (promise.evidence_sources.length > 0) {
        checkSources(`${label} evidence`, promise.evidence_sources, errors);
      } else if (promise.status === "Evidenced" || promise.status === "Partly evidenced") {
        errors.push(`${label}: at least one evidence source required for status ${promise.status}`);
      }
    }
    checkProvenance(label, promise.provenance, provenance, errors);
  });
  return errors;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const research = JSON.parse(fs.readFileSync(RESEARCH_PATH, "utf8"));
  const file = process.argv[2] ? path.resolve(process.argv[2]) : BACKFILL_PATH;
  const prefix = process.argv[3] ?? "BF";
  const dataset = JSON.parse(fs.readFileSync(file, "utf8"));
  const errors = validateLiving(dataset, contractFromResearchDataset(research, { idPrefix: prefix }));
  if (errors.length > 0) {
    for (const error of errors) console.error(error);
    process.exit(1);
  }
  const followups = Array.isArray(dataset.watchlist_followups) ? dataset.watchlist_followups.length : 0;
  console.log(`LIVING_OK prefix=${prefix} events=${dataset.events.length} followups=${followups}`);
}

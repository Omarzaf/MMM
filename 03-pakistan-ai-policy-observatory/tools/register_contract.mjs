// SPDX-License-Identifier: MIT
// Validator for register/policies.json. Ported from PakTechPolicy
// tools/verify.mjs and tools/release-contract.mjs @ 0e8c6ea (release mode),
// tightened so Unverified verification and Unverified status align both ways.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const REGISTER_PATH = path.join(ROOT, "register", "policies.json");

export const DOMAINS = [
  "Cybercrime & online speech",
  "Data protection & privacy",
  "Telecom regulation",
  "Internet governance & access",
  "National digital strategy",
  "Cybersecurity",
  "Cloud & data localisation",
  "AI & emerging tech",
  "Fintech & digital payments",
  "IT industry & exports",
  "E-commerce",
  "Access to information",
];
export const TYPES = [
  "Act", "Bill", "Ordinance", "Rules", "Policy", "Regulation", "Directive", "Framework", "Guideline",
];
export const STATUSES = [
  "In force", "Draft", "Proposed", "Amended", "Repealed", "Lapsed", "Unverified",
];
export const VERIFICATIONS = ["Verified", "Unverified"];
export const PRECISIONS = ["day", "month", "year"];
export const MIN_RECORDS = 40;
export const MAX_RECORDS = 60;

const REQUIRED = [
  "id", "title", "short_name", "domains", "type", "issuing_body", "status",
  "date_enacted", "date_precision", "last_amended", "last_amended_precision",
  "summary", "key_provisions", "affects", "related", "primary_source_url",
  "secondary_sources", "controversy", "last_verified", "verification",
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

function checkPrecision(label, errors, name, date, precision, datePhrase) {
  if (!PRECISIONS.includes(precision)) {
    errors.push(`${label}: invalid ${name}`);
    return;
  }
  if (precision === "month" && !String(date).endsWith("-01")) {
    errors.push(`${label}: month-precision ${datePhrase} must use day 01`);
  }
  if (precision === "year" && !String(date).endsWith("-01-01")) {
    errors.push(`${label}: year-precision ${datePhrase} must use 01-01`);
  }
}

export function validateRegister(records) {
  if (!Array.isArray(records)) return ["register must be an array"];
  const errors = [];
  if (records.length < MIN_RECORDS || records.length > MAX_RECORDS) {
    errors.push(`register requires ${MIN_RECORDS}–${MAX_RECORDS} records (40-60); found ${records.length}`);
  }

  const ids = new Set();
  records.forEach((record, index) => {
    const label = record?.id || `record ${index + 1}`;
    if (record === null || typeof record !== "object" || Array.isArray(record)) {
      errors.push(`${label}: must be an object`);
      return;
    }
    for (const key of REQUIRED) {
      if (!(key in record)) errors.push(`${label}: missing ${key}`);
    }
    if (ids.has(record.id)) errors.push(`${label}: duplicate id`);
    ids.add(record.id);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(record.id ?? "")) {
      errors.push(`${label}: id must be a lowercase slug`);
    }

    if (!Array.isArray(record.domains) || record.domains.length === 0) {
      errors.push(`${label}: domains must be a non-empty array`);
    }
    for (const domain of Array.isArray(record.domains) ? record.domains : []) {
      if (!DOMAINS.includes(domain)) errors.push(`${label}: invalid domain ${domain}`);
    }
    if (!TYPES.includes(record.type)) errors.push(`${label}: invalid type`);
    if (!STATUSES.includes(record.status)) errors.push(`${label}: invalid status`);
    if (!VERIFICATIONS.includes(record.verification)) errors.push(`${label}: invalid verification`);
    if (record.verification === "Unverified" && record.status !== "Unverified") {
      errors.push(`${label}: Unverified verification requires Unverified status`);
    }
    if (record.status === "Unverified" && record.verification !== "Unverified") {
      errors.push(`${label}: Unverified status requires Unverified verification`);
    }

    if (!isIsoDate(record.date_enacted)) errors.push(`${label}: date_enacted must be YYYY-MM-DD`);
    checkPrecision(label, errors, "date_precision", record.date_enacted, record.date_precision, "date");
    if (!isIsoDate(record.last_verified)) errors.push(`${label}: last_verified must be YYYY-MM-DD`);

    if (record.last_amended === null) {
      if (record.last_amended_precision !== null) {
        errors.push(`${label}: last_amended_precision must be null when last_amended is null`);
      }
    } else {
      if (!isIsoDate(record.last_amended)) {
        errors.push(`${label}: last_amended must be null or YYYY-MM-DD`);
      }
      checkPrecision(label, errors, "last_amended_precision", record.last_amended, record.last_amended_precision, "amendment");
    }

    if (!isHttpsUrl(record.primary_source_url)) {
      errors.push(`${label}: primary_source_url must be a valid HTTPS URL`);
    }
    if (!Array.isArray(record.secondary_sources)) {
      errors.push(`${label}: secondary_sources must be an array`);
    } else {
      for (const url of record.secondary_sources) {
        if (!isHttpsUrl(url)) errors.push(`${label}: secondary source must be a valid HTTPS URL`);
      }
    }
    if (!Array.isArray(record.related)) errors.push(`${label}: related must be an array`);
    for (const key of ["key_provisions", "affects"]) {
      if (!Array.isArray(record[key]) || record[key].length === 0) {
        errors.push(`${label}: ${key} must be a non-empty array`);
      }
    }
    if (record.controversy !== null && typeof record.controversy !== "string") {
      errors.push(`${label}: controversy must be null or a string`);
    }
    for (const key of ["title", "short_name", "issuing_body"]) {
      if (!String(record[key] ?? "").trim()) errors.push(`${label}: ${key} is empty`);
    }
    if (String(record.summary ?? "").trim().length < 60) errors.push(`${label}: summary is too short`);
  });

  for (const record of records) {
    if (record === null || typeof record !== "object" || Array.isArray(record)) continue;
    for (const relatedId of Array.isArray(record.related) ? record.related : []) {
      if (!ids.has(relatedId)) errors.push(`${record.id}: unknown related id ${relatedId}`);
    }
  }
  return errors;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const records = JSON.parse(fs.readFileSync(REGISTER_PATH, "utf8"));
  const errors = validateRegister(records);
  if (errors.length > 0) {
    for (const error of errors) console.error(error);
    process.exit(1);
  }
  console.log(`REGISTER_OK records=${records.length}`);
}

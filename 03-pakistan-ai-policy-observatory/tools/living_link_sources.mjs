// SPDX-License-Identifier: MIT
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { LIVING_PATHS } from "./html/living_data.mjs";

/** Collect every stored URL, including non-rendered actor and secondary sources.
 * One probe per exact URL retains every file, record and field that cites it.
 * URL-like fields with malformed values are retained for the checker's rejection.
 */
export function collectLivingSources(datasets) {
  const byUrl = new Map();
  for (const [name, file] of Object.entries(LIVING_PATHS)) {
    if (!(name in datasets)) throw new Error(`Missing living dataset: ${name}`);
    function visit(value, fieldPath, recordId, metadata = {}, field = "") {
      if (Array.isArray(value)) {
        value.forEach((item, index) => visit(item, `${fieldPath}[${index}]`, recordId, metadata, field));
        return;
      }
      if (value && typeof value === "object") {
        const id = value.id ?? value.watch_id ?? recordId;
        const context = { ...metadata, ...value };
        for (const [key, child] of Object.entries(value)) {
          visit(child, fieldPath ? `${fieldPath}.${key}` : key, id, context, key);
        }
        return;
      }
      if (typeof value !== "string" || !value.trim()) return;
      const url = value.trim();
      if (!/^https?:\/\//i.test(url) && !/(?:^|_)url$|^official_website$|^secondary_sources$/.test(field)) return;
      const reference = { dataset: file, record_id: recordId ?? "actor", field_path: fieldPath };
      const existing = byUrl.get(url);
      if (existing) {
        existing.references.push(reference);
      } else {
        byUrl.set(url, {
          source_id: `LIVING-${createHash("sha256").update(url).digest("hex").slice(0, 12)}`,
          url,
          publisher: String(metadata.publisher ?? metadata.issuing_body ?? ""),
          document_title: String(metadata.title ?? metadata.promise ?? metadata.topic ?? ""),
          references: [reference],
        });
      }
    }
    visit(datasets[name], "", null);
  }
  return [...byUrl.values()];
}

export function loadLivingSources(root) {
  const datasets = Object.fromEntries(Object.entries(LIVING_PATHS).map(([name, file]) =>
    [name, JSON.parse(readFileSync(path.join(root, file), "utf8"))]));
  return collectLivingSources(datasets);
}

// SPDX-License-Identifier: MIT
// Loads the living-edition inputs and refuses to build if any of them breaks
// its contract. The HTML never renders a dataset its validator rejects.
import fs from "node:fs";
import path from "node:path";
import { validateRegister } from "../register_contract.mjs";
import { AS_OF, contractFromResearchDataset, validateLiving, validatePromises } from "../living_contract.mjs";

const readJson = (root, relative) => JSON.parse(fs.readFileSync(path.join(root, relative), "utf8"));

export const LIVING_PATHS = {
  register: "register/policies.json",
  backfill: "intermediate/backfill_2026-09-03_to_2026-10-09.json",
  punjab: "intermediate/punjab_ai_office.json",
};

/** The dated living link audit the page reports. Older snapshots stay committed as history. */
export const LINK_AUDIT_PATH = "intermediate/living_link_health_2026-10-10.json";

/** Load the dated audit and refuse one whose check date does not match its file name. */
export function loadLinkAudit(root, relative = LINK_AUDIT_PATH) {
  const audit = readJson(root, relative);
  const day = audit?.summary?.checked_at_utc?.slice(0, 10);
  if (!day || !relative.endsWith(`_${day}.json`)) throw new Error(`${relative}: checked_at_utc ${day} does not match the file date`);
  if (!Array.isArray(audit.results) || audit.results.length !== audit.summary.source_count) throw new Error(`${relative}: result count does not match its summary`);
  return audit;
}

export function loadLiving(root, research) {
  const register = readJson(root, LIVING_PATHS.register);
  const backfill = readJson(root, LIVING_PATHS.backfill);
  const punjab = readJson(root, LIVING_PATHS.punjab);

  const failures = [];
  const collect = (name, errors) => errors.forEach((error) => failures.push(`${name}: ${error}`));
  collect(LIVING_PATHS.register, validateRegister(register));
  collect(LIVING_PATHS.backfill, validateLiving(backfill, contractFromResearchDataset(research, { idPrefix: "BF" })));
  collect(LIVING_PATHS.punjab, validateLiving(punjab, contractFromResearchDataset(research, { idPrefix: "PB" })));
  collect(`${LIVING_PATHS.punjab} promises`, validatePromises(punjab.promises, { eventIds: punjab.events.map((e) => e.id) }));

  // Cross-references the page turns into links must resolve.
  const ledgerIds = new Set([...research.events, ...research.baselines].map((r) => r.event_id));
  const watchIds = new Set(research.watchlist.map((w) => w.watch_id));
  const backfillIds = new Set(backfill.events.map((e) => e.id));
  for (const event of backfill.events) {
    for (const ref of event.observatory_refs ?? []) {
      if (!ledgerIds.has(ref) && !watchIds.has(ref)) failures.push(`${event.id}: unknown observatory ref ${ref}`);
    }
  }
  for (const followup of backfill.watchlist_followups ?? []) {
    if (!watchIds.has(followup.watch_id)) failures.push(`${followup.watch_id}: not in the Observatory watchlist`);
  }
  for (const id of punjab.actor?.related_backfill_ids ?? []) {
    if (!backfillIds.has(id)) failures.push(`punjab actor: unknown backfill id ${id}`);
  }

  // The register's upstream branch and commit are read from its provenance note,
  // so the page cannot cite a commit the import record does not name.
  const provenanceText = fs.readFileSync(path.join(root, "register/PROVENANCE.md"), "utf8");
  const branch = provenanceText.match(/^- Branch: `([^`]+)`/m)?.[1];
  const commit = provenanceText.match(/^- Commit: `([0-9a-f]{7,40})`/m)?.[1];
  if (!branch || !commit) failures.push("register/PROVENANCE.md: branch or commit line missing");

  if (failures.length) throw new Error(`Living-edition data failed its contracts:\n${failures.join("\n")}`);
  return { register, backfill, punjab, asOf: AS_OF, ledgerIds, watchIds, registerSource: { branch, commit } };
}

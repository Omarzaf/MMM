// SPDX-License-Identifier: MIT
import { esc, formatDate, utcStamp } from "./html/format.mjs";
import { PROVENANCE_LABEL } from "./living_contract.mjs";

/** Run the living loader and report its validators as a real pass or fail. */
export function checkLivingContracts(load) {
  try {
    const living = load();
    return { living, check: { name: "living dataset contracts", passed: true, detail: `${living.register.length} instruments, ${living.backfill.events.length} backfill events, ${living.punjab.events.length} Punjab events and ${living.punjab.promises.length} promises passed validators and cross-reference checks` } };
  } catch (error) {
    return { living: null, check: { name: "living dataset contracts", passed: false, detail: String(error?.message ?? error) } };
  }
}

/** Check rendered records, labels and dates against validated living inputs. */
export function checkLivingOutput(html, { register, backfill, punjab, asOf }, { searchCutoffUtc } = {}) {
  const checks = [];
  const check = (name, passed, detail) => checks.push({ name, passed: Boolean(passed), detail });
  const articles = new Map([...html.matchAll(/<article\b[^>]*\sid="([^"]+)"[^>]*>[\s\S]*?<\/article>/g)].map((m) => [m[1], m[0]]));
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const families = [
    ["register", register.map((r) => `reg-${r.id}`)],
    ["backfill", backfill.events.map((e) => e.id)],
    ["watchlist follow-up", (backfill.watchlist_followups ?? []).map((f) => `followup-${f.watch_id}`)],
    ["Punjab event", punjab.events.map((e) => e.id)],
    ["Punjab promise", punjab.promises.map((p) => p.id)],
  ];
  for (const [name, expected] of families) {
    const bad = expected.filter((id) => ids.filter((actual) => actual === id).length !== 1 || !articles.has(id));
    check(`HTML ${name} record anchors`, bad.length === 0, bad.length ? `missing, duplicate or non-article: ${bad.join(", ")}` : `${expected.length} records each have one article anchor`);
  }
  const metadata = [
    ["register", register.length], ["register-unverified", register.filter((r) => r.verification === "Unverified").length],
    ["backfill", backfill.events.length], ["followup", (backfill.watchlist_followups ?? []).length],
    ["punjab-event", punjab.events.length], ["promise", punjab.promises.length],
  ];
  check("HTML living counts and cutoff", metadata.every(([name, count]) => html.includes(`data-${name}-count="${count}"`)) && html.includes(`data-living-as-of="${asOf}"`), `${metadata.map(([name, count]) => `${name}=${count}`).join(", ")}; as of ${asOf}`);
  const sections = ["sec-since", "sec-punjab"].map((id) => html.match(new RegExp(`<section id="${id}"[^>]*>([\\s\\S]*?)</section>`))?.[1] ?? "");
  const events = [...backfill.events, ...punjab.events];
  const unlabelled = events.filter((e) => !(articles.get(e.id) ?? "").includes(`data-provenance="${PROVENANCE_LABEL}"`)).map((e) => e.id);
  check("HTML retrospective provenance and caveats", sections.every((s) => s.toLowerCase().includes(PROVENANCE_LABEL) && s.includes("Coverage caveat")) && unlabelled.length === 0, unlabelled.length ? `missing event labels: ${unlabelled.join(", ")}` : "both retrospective sections have coverage caveats; every event retains its provenance");
  const monthEvents = events.filter((e) => e.date_precision === "month");
  const imprecise = monthEvents.filter((e) => !(articles.get(e.id) ?? "").includes(`<time datetime="${e.date.slice(0, 7)}">${formatDate(e.date, "month")}</time>`));
  check("HTML month precision", imprecise.length === 0, imprecise.length ? imprecise.map((e) => e.id).join(", ") : `${monthEvents.length} month-only event dates render without an invented day`);
  const unverified = register.filter((r) => r.verification === "Unverified");
  const hiddenUnverified = unverified.filter((r) => !(articles.get(`reg-${r.id}`) ?? "").includes("Unverified. Current status could not be established"));
  check("HTML unverified register disclosure", hiddenUnverified.length === 0, hiddenUnverified.length ? hiddenUnverified.map((r) => r.id).join(", ") : `${unverified.length} unverified instruments visibly bounded`);
  const mismatchedPromises = punjab.promises.filter((p) => {
    const card = articles.get(p.id) ?? "";
    return !card.includes(`>${esc(p.status)}</span>`) || !card.includes(esc(p.made_by));
  });
  check("HTML promise status and attribution", mismatchedPromises.length === 0, mismatchedPromises.length ? mismatchedPromises.map((p) => p.id).join(", ") : `${punjab.promises.length} promises retain status and attributed speaker`);
  const hero = html.match(/<header class="hero reader-hero">[\s\S]*?<\/header>/)?.[0] ?? "";
  const tldr = hero.match(/<div class="tldr">[\s\S]*?<\/div>/)?.[0] ?? "";
  check("HTML reader TL;DR retrospective label", tldr.includes(PROVENANCE_LABEL), tldr ? `TL;DR ${tldr.includes(PROVENANCE_LABEL) ? "names" : "does not name"} the ${PROVENANCE_LABEL}` : "reader TL;DR missing");
  const disclosures = [searchCutoffUtc ? `Search cutoff — ${utcStamp(searchCutoffUtc)}` : "Search cutoff — ", "Status — source-bounded, not a census"];
  const missingDisclosures = disclosures.filter((text) => !hero.includes(text));
  check("HTML reader hero disclosures", hero && missingDisclosures.length === 0, missingDisclosures.length ? `missing: ${missingDisclosures.join("; ")}` : disclosures.join("; "));
  const externalScripts = [...html.matchAll(/<script\b[^>]*\bsrc\s*=/gi)];
  check("HTML living scripts embedded", externalScripts.length === 0, `${externalScripts.length} script src attributes`);
  return checks;
}

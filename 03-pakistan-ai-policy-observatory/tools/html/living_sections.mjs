// SPDX-License-Identifier: MIT
// Renderers for the living edition of the Observatory page: the reading guide,
// the "On paper" register, the "Since 3 September" retrospective backfill and
// the Punjab Office of AI lane. Pure functions of the validated datasets, so
// the same inputs always produce the same bytes.
import { DOMAINS } from "../register_contract.mjs";
import {
  byChrono, capitalise, codeLabel, esc, formatDate, linkRecheckPhrase, periodEnd, precisionNote, recordCheckLabel,
  registerChecks, shortDate, slugify, sourceHref, words,
} from "./format.mjs";

const BLANK = 'target="_blank" rel="noopener noreferrer"';
const STATUS_ORDER = ["In force", "Amended", "Draft", "Proposed", "Lapsed", "Repealed", "Unverified"];
const MONO = 'font-family="IBM Plex Mono,monospace"';
const SERIF = 'font-family="Newsreader,Georgia,serif"';

/* ---------------------------------------------------------------------------
   Marks. Same line-geometry vocabulary as the ledger: filled, hollow, dashed.
--------------------------------------------------------------------------- */
const svg11 = (body) => `<svg class="cmark" width="11" height="11" viewBox="0 0 12 12" aria-hidden="true">${body}</svg>`;

/** Register status as a point: in force filled, amended ringed, draft hollow, unverified dashed. */
export function statusShape(status, cx, cy, r = 3.4) {
  if (status === "In force") return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="var(--ink-3)"/>`;
  if (status === "Amended") return `<circle cx="${cx}" cy="${cy}" r="${(r * 0.62).toFixed(2)}" fill="var(--ink-3)"/><circle cx="${cx}" cy="${cy}" r="${r + 0.9}" fill="none" stroke="var(--ink-5)" stroke-width="1"/>`;
  if (status === "Unverified") return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--ink-5)" stroke-width="1" stroke-dasharray="1.6 1.6"/>`;
  if (status === "Repealed" || status === "Lapsed") return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--ink-5)" stroke-width="1"/><line x1="${cx - r}" y1="${cy + r}" x2="${cx + r}" y2="${cy - r}" stroke="var(--ink-5)" stroke-width="1"/>`;
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--ink-5)" stroke-width="1"/>`;
}
const statusMark = (status) => svg11(statusShape(status, 6, 6, 4));

/** Outcome of a promise or watch follow-up. Never drawn as a failure mark. */
const outcomeKind = (status) => {
  if (/^(Evidenced|Outcome evidenced)$/.test(status)) return "evidenced";
  if (/^Partly evidenced$/.test(status)) return "partly";
  if (/superseded/i.test(status)) return "superseded";
  return "not-evidenced";
};
export function outcomeShape(status, cx, cy, r = 3.4) {
  const kind = outcomeKind(status);
  if (kind === "evidenced") return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="var(--ink-3)"/>`;
  if (kind === "partly") return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--ink-5)" stroke-width="1"/><path d="M${cx},${cy - r} A${r},${r} 0 0 0 ${cx},${cy + r} Z" fill="var(--ink-3)"/>`;
  if (kind === "superseded") return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--ink-5)" stroke-width="1"/><line x1="${cx - r - 1}" y1="${cy}" x2="${cx + r + 1}" y2="${cy}" stroke="var(--ink-5)" stroke-width="1"/>`;
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--ink-5)" stroke-width="1" stroke-dasharray="1.6 1.6"/>`;
}
const outcomeMark = (status) => svg11(outcomeShape(status, 6, 6, 4));

const dashedRing = '<svg class="cmark" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="5.5" fill="none" stroke="var(--ink-5)" stroke-width="1" stroke-dasharray="2 2"/></svg>';

/* ---------------------------------------------------------------------------
   Shared blocks
--------------------------------------------------------------------------- */
const field = (name, value) => (value ? `<div class="dossier-field"><dt>${name}</dt><dd>${esc(value)}</dd></div>` : "");
const fieldHtml = (name, html) => (html ? `<div class="dossier-field"><dt>${name}</dt><dd>${html}</dd></div>` : "");
const timeTag = (iso, precision) => {
  const machine = precision === "year" ? iso.slice(0, 4) : precision === "month" ? iso.slice(0, 7) : iso;
  return `<time datetime="${machine}">${formatDate(iso, precision)}</time>`;
};
const datedLabel = (iso, precision) =>
  `${timeTag(iso, precision)}${precision === "day" ? "" : ` <span class="mono sm precision">${precisionNote(precision)}</span>`}`;

const sourceList = (sources) => `<ul class="source-list">${sources.map((s) => `<li><a href="${sourceHref(s.url)}" ${BLANK}>${esc(s.publisher)}</a>${s.title ? `<span class="src-title">${esc(s.title)}</span>` : ""}<span class="mono sm">${esc(s.type)}${s.type_detail ? ` · ${esc(s.type_detail)}` : ""}</span></li>`).join("")}</ul>`;

const idLinks = (ids, hrefFor) => ids.map((id) => `<a href="${hrefFor(id)}">${esc(id)}</a>`).join("");

const note = (tag, body) => `<aside class="margin-note"><p class="margin-thought"><span class="mono sm tag">${tag}</span>${body}</p></aside>`;

function backfillBanner(methodNote, lead) {
  return `<div class="living-banner" role="note">
  <p class="living-label">${dashedRing}<span class="mono">Retrospective backfill</span><span class="mono sm faint">Not live monitoring</span></p>
  <p>${lead}</p>
  <p><span class="mono sm">Coverage caveat</span> ${esc(methodNote)}</p>
</div>`;
}

/* ---------------------------------------------------------------------------
   Statistics used by the hero, TL;DR and reading guide
--------------------------------------------------------------------------- */
export function livingStats({ register, backfill, punjab, asOf }) {
  const count = (list, key) => list.reduce((acc, item) => ({ ...acc, [item[key]]: (acc[item[key]] ?? 0) + 1 }), {});
  const checks = registerChecks(register);
  return {
    asOf,
    registerTotal: register.length,
    registerUnverified: register.filter((r) => r.verification === "Unverified").length,
    registerVerified: register.filter((r) => r.verification === "Verified").length,
    registerDomains: new Set(register.flatMap((r) => r.domains)).size,
    registerByStatus: count(register, "status"),
    registerStatusCheckedOn: checks.statusDate,
    registerLinkRechecks: checks.linkRechecks,
    backfillTotal: backfill.events.length,
    backfillByConfidence: count(backfill.events, "confidence"),
    backfillMonthOnly: backfill.events.filter((e) => e.date_precision !== "day").length,
    backfillWindow: backfill.window,
    followupTotal: (backfill.watchlist_followups ?? []).length,
    followupByStatus: count(backfill.watchlist_followups ?? [], "status"),
    punjabEvents: punjab.events.length,
    punjabWindow: punjab.window,
    promiseTotal: punjab.promises.length,
    promiseByStatus: count(punjab.promises, "status"),
  };
}

/* ---------------------------------------------------------------------------
   Part marks and the reading guide
--------------------------------------------------------------------------- */
export const partMark = (label, title, sub) => `<div class="part-mark"><span class="mono lg">${label}</span><p class="part-title">${title}</p><p class="part-sub">${sub}</p></div>`;

export function readingGuide(stats, { ledgerRecords, windowLabel }) {
  const promisesNot = stats.promiseByStatus[`Not evidenced as of ${stats.asOf}`] ?? 0;
  const hinge = '<svg width="40" height="40" viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="12" rx="10" ry="3.6" fill="none" stroke="var(--ink-5)" stroke-width="1" transform="rotate(-28 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="3.6" fill="none" stroke="var(--ink-4)" stroke-width="1" transform="rotate(28 12 12)"/></svg>';
  return `<section class="reading-guide" id="reading-guide" aria-labelledby="reading-guide-title">
  <span class="mono lg">Reading guide</span>
  <h2 id="reading-guide-title">On paper, and what runs</h2>
  <p>This edition holds two records side by side. One is what Pakistan’s state has written down: acts, rules, policies and frameworks, carried from the PakTechPolicy register. The other is what the state could be shown to do: the verified evidence ledger for ${esc(windowLabel)}, extended to ${formatDate(stats.asOf, "day")} by a labelled retrospective backfill and a lane for the Punjab Office of AI. Neither record proves the other.</p>
  <div class="diptych">
    <div class="pane">
      <span class="mono">On paper</span>
      <p class="pane-figure">${capitalise(words(stats.registerTotal))} instruments</p>
      <p>Across ${words(stats.registerDomains)} policy domains, from telecom licensing to AI. What is required, as written.</p>
      <ul>
        <li><span><strong>${stats.registerVerified}</strong> verified against an opened official source</span></li>
        <li><span><strong>${stats.registerUnverified}</strong> carried as Unverified — current status not established</span></li>
      </ul>
      <p class="pane-jump"><a href="#sec-paper">Read the register →</a></p>
    </div>
    <div class="hinge">${hinge}</div>
    <div class="pane">
      <span class="mono">What runs</span>
      <p class="pane-figure">${capitalise(words(ledgerRecords))} verified records</p>
      <p>Placed on a lifecycle ladder and scored for evidence, ${esc(windowLabel)}. Then carried forward.</p>
      <ul>
        <li><span><strong>${stats.backfillTotal}</strong> backfill events and <strong>${stats.followupTotal}</strong> watchlist follow-ups, 3 Sep–9 Oct</span></li>
        <li><span><strong>${stats.punjabEvents}</strong> Punjab Office of AI events and <strong>${stats.promiseTotal}</strong> tracked promises</span></li>
      </ul>
      <p class="pane-jump"><a href="#sec-1">Read the evidence →</a></p>
    </div>
  </div>
  <div class="reading-rules">
    <div class="method-item"><h3>Paper is not practice.</h3><p>An instrument in force records what is required, not whether it is funded, complied with or operated. The register is the claim; the ledger is the test.</p></div>
    <div class="method-item"><h3>Backfill is not monitoring.</h3><p>The original window rests on its briefing units and same-week verification. Everything after 3 September was compiled in one retrospective pass on ${formatDate(stats.asOf, "day")}, labelled as such and drawn with a dashed rule.</p></div>
    <div class="method-item"><h3>Not evidenced is not undone.</h3><p>${capitalise(words(promisesNot))} of ${words(stats.promiseTotal)} Punjab milestones are marked not evidenced. That means no source opened by ${formatDate(stats.asOf, "day")} showed them. It is not a finding that they were missed.</p></div>
    <div class="method-item"><h3>Unverified is a status, not a verdict.</h3><p>${capitalise(words(stats.registerUnverified))} register records carry Unverified because their current status could not be established from an opened official source.</p></div>
  </div>
  <ul class="legend" aria-label="Marks used on this page">
    <li>${svg11('<circle cx="6" cy="6" r="4" fill="var(--ink-3)"/>')}<span class="mono sm">High confidence · in force · evidenced</span></li>
    <li>${svg11('<circle cx="6" cy="6" r="4" fill="none" stroke="var(--ink-5)" stroke-width="1.1"/>')}<span class="mono sm">Medium · draft</span></li>
    <li>${svg11('<circle cx="6" cy="6" r="4" fill="none" stroke="var(--ink-5)" stroke-width="1.1" stroke-dasharray="1.6 1.6"/>')}<span class="mono sm">Low · unverified · not evidenced</span></li>
    <li>${outcomeMark("Partly evidenced")}<span class="mono sm">Partly evidenced</span></li>
    <li><span class="legend-dash" aria-hidden="true"></span><span class="mono sm">Retrospective backfill</span></li>
  </ul>
</section>`;
}

/* ---------------------------------------------------------------------------
   Part one — the register
--------------------------------------------------------------------------- */
function registerFigure(register, figNo) {
  const top = 30, pitch = 30, dotsX = 236, dotPitch = 14;
  const order = (r) => STATUS_ORDER.indexOf(r.status);
  const rows = DOMAINS.map((domain) => {
    const members = register.filter((r) => r.domains.includes(domain))
      .sort((a, b) => order(a) - order(b) || (a.id < b.id ? -1 : 1));
    return { domain, members };
  });
  const points = rows.reduce((sum, row) => sum + row.members.length, 0);
  const height = top + rows.length * pitch + 40;
  const body = rows.map((row, index) => {
    const y = top + index * pitch;
    const unverified = row.members.filter((r) => r.status === "Unverified").length;
    const dots = row.members.map((r, i) => statusShape(r.status, dotsX + i * dotPitch, y)).join("");
    const after = dotsX + row.members.length * dotPitch + 4;
    return `<line x1="0" y1="${y + 13}" x2="700" y2="${y + 13}" stroke="var(--rule-hairline)" stroke-width="1"/>
<text x="0" y="${y + 4}" ${SERIF} font-size="13" fill="var(--ink-3)">${esc(row.domain)}</text>
<text x="212" y="${y + 4}" text-anchor="end" ${MONO} font-size="9.5" letter-spacing="0.08em" fill="var(--ink-4)">${row.members.length}</text>
${dots}${unverified ? `<text x="${after}" y="${y + 3.5}" ${MONO} font-size="8.5" letter-spacing="0.1em" fill="var(--ink-4)">${unverified} UNVERIFIED</text>` : ""}`;
  }).join("\n");
  const legendY = top + rows.length * pitch + 22;
  const legend = [["In force", 0], ["Amended", 92], ["Draft", 188], ["Unverified", 262]]
    .map(([status, x]) => `${statusShape(status, x + 4, legendY - 4)}<text x="${x + 14}" y="${legendY}" ${MONO} font-size="9" letter-spacing="0.1em" fill="var(--ink-4)">${status.toUpperCase()}</text>`).join("");
  return {
    points,
    html: `<figure class="figure-block"><svg viewBox="0 0 700 ${height}" width="100%" role="img" aria-labelledby="figRt figRd">
<title id="figRt">The register by domain and status</title>
<desc id="figRd">${rows.map((row) => `${esc(row.domain)}: ${row.members.length} instruments${row.members.some((r) => r.status === "Unverified") ? `, ${row.members.filter((r) => r.status === "Unverified").length} unverified` : ""}.`).join(" ")}</desc>
${body}
<g>${legend}</g></svg>
    <figcaption><span class="mono sm fig-no">Fig. ${figNo}</span>Each point is one instrument in one domain, marked by its recorded status. An instrument that touches two domains appears in both rows, so ${register.length} instruments make ${points} points. Status is what the instrument’s source says about legal effect; it says nothing about delivery.</figcaption>
  </figure>`,
  };
}

const REGISTER_DATASET = "register/policies.json";

/** Dated audit notes for register source URLs the dated living link audit could not reach. */
export function registerLinkIssues(audit) {
  if (!audit?.results || !audit?.summary?.checked_at_utc) throw new Error("Register link notes require the dated living link audit");
  const day = audit.summary.checked_at_utc.slice(0, 10);
  const label = `${shortDate(day)} ${day.slice(0, 4)} audit`;
  const issues = new Map();
  for (const r of audit.results) {
    if (r.category === "healthy" || !r.references.some((ref) => ref.dataset === REGISTER_DATASET)) continue;
    const what = r.status ? `HTTP ${r.status}` : `network error ${r.error_code}`;
    const note = r.category === "allowlisted-waf"
      ? `Automated check blocked in ${label} (${what}); the publisher’s site may still open in a browser.`
      : r.category === "transient-network"
        ? `Link could not be checked in ${label} (${what}).`
        : `Link not reachable in ${label} (${what}).`;
    issues.set(r.url, note);
  }
  return issues;
}

const linkWarning = (slot, kind, note) => `<span class="link-warning mono sm" data-link-warning="${kind}">${esc(slot)}: ${esc(note)}</span>`;

function instrumentCard(record, byId, linkIssues = new Map(), statusDate = record.last_verified) {
  const domains = record.domains.map(slugify);
  const search = [record.id, record.title, record.short_name, record.type, record.issuing_body, record.status, record.summary, ...record.key_provisions, ...record.domains, ...record.affects]
    .join(" ").toLowerCase();
  const related = (record.related ?? []).filter((id) => byId.has(id));
  const unverified = record.verification === "Unverified";
  const amended = record.last_amended ? `${formatDate(record.last_amended, record.last_amended_precision)}${record.last_amended_precision === "day" ? "" : ` (${precisionNote(record.last_amended_precision).toLowerCase()})`}` : "";
  return `<article class="instrument" id="reg-${esc(record.id)}" data-instrument data-status="${slugify(record.status)}" data-verification="${slugify(record.verification)}" data-domains="|${domains.join("|")}|" data-date="${esc(record.date_enacted)}" data-search="${esc(search)}">
<div class="instrument-date">${datedLabel(record.date_enacted, record.date_precision)}<span class="mono sm faint">${esc(record.type)}</span></div>
<div class="instrument-body">
  <p class="record-kicker">${esc(record.issuing_body)}</p>
  <h3>${esc(record.title)}</h3>
  <p class="status-line">${statusMark(record.status)}<span class="mono sm">${esc(record.status)}</span>${record.short_name && record.short_name !== record.title ? `<span class="mono sm faint">${esc(record.short_name)}</span>` : ""}</p>
  ${unverified ? '<p class="unverified-note">Unverified. Current status could not be established from an opened official source; the record is carried, not confirmed.</p>' : ""}
  <p class="record-change">${esc(record.summary)}</p>
  <p class="domains">${record.domains.map((d) => `<span class="mono sm">${esc(d)}</span>`).join("")}</p>
  <p class="source-links"><a class="primary" href="${sourceHref(record.primary_source_url)}" ${BLANK}>Primary source →</a></p>${linkIssues.has(record.primary_source_url) ? `<p class="link-warnings">${linkWarning("Primary source", "primary", linkIssues.get(record.primary_source_url))}</p>` : ""}
  <details class="dossier"><summary aria-label="Provisions and sources — ${esc(record.title)}"><span>Provisions and sources</span></summary><dl>
    ${fieldHtml("Key provisions", `<ul>${record.key_provisions.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>`)}
    ${field("Affects", record.affects.join(", "))}
    ${field("Last amended", amended)}
    ${field("Controversy or discrepancy", record.controversy)}
    ${fieldHtml("Related instruments", related.length ? `<span class="source-links">${idLinks(related, (id) => `#reg-${esc(id)}`)}</span>` : "")}
    ${fieldHtml("Secondary sources", record.secondary_sources.length ? `<span class="source-links">${record.secondary_sources.map((url, i) => `<a href="${sourceHref(url)}" ${BLANK}>Source ${i + 1}</a>`).join("")}</span>${record.secondary_sources.map((url, i) => linkIssues.has(url) ? linkWarning(`Source ${i + 1}`, "secondary", linkIssues.get(url)) : "").join("")}` : "")}
    ${field("Verification", `${record.verification} — ${recordCheckLabel(record, statusDate)}`)}
    ${field("Verification note", record.verification_note)}
  </dl><p class="mono sm machine-id">${esc(record.id)} · ${esc(record.type)} · register</p></details>
</div>
</article>`;
}

export function registerSection(register, stats, { num, figNo, provenance, linkAudit }) {
  const linkIssues = registerLinkIssues(linkAudit);
  const auditDay = linkAudit.summary.checked_at_utc.slice(0, 10);
  const registerResults = linkAudit.results.filter((r) => r.references.some((ref) => ref.dataset === REGISTER_DATASET));
  const unreachable = registerResults.filter((r) => r.category !== "healthy" && r.category !== "allowlisted-waf");
  const register404 = unreachable.filter((r) => r.status === 404).length;
  const blocked = registerResults.filter((r) => r.category === "allowlisted-waf").length;
  const archived = new Set(register.flatMap((r) => [r.primary_source_url, ...r.secondary_sources]).filter((url) => /^https:\/\/web\.archive\.org\//.test(url))).size;
  const auditLink = `<a href="./intermediate/living_link_health_${esc(auditDay)}.md">${formatDate(auditDay, "day")} link audit</a>`;
  const urls = (n) => `${words(n)} register source ${n === 1 ? "URL" : "URLs"}`;
  const blockedNote = (more) => `${words(blocked)}${more} returned access-protection ${blocked === 1 ? "response" : "responses"} to the automated check`;
  const accessSentence = unreachable.length
    ? `In the ${auditLink}, ${urls(unreachable.length)} could not be reached${register404 ? `, including ${words(register404)} that returned HTTP 404` : ""}${blocked ? `; ${blockedNote(" more")}` : ""}. Each affected card names the link and its response.`
    : blocked
      ? `In the ${auditLink}, every register source URL responded; ${blockedNote("")}. Each affected card names the link and its response.`
      : `In the ${auditLink}, every register source URL responded.`;
  const byId = new Set(register.map((r) => r.id));
  const sorted = [...register].sort(byChrono((r) => r.date_enacted, (r) => r.date_precision, (r) => r.id)).reverse();
  const figure = registerFigure(register, figNo);
  const statuses = STATUS_ORDER.filter((s) => stats.registerByStatus[s]);
  const domainCounts = DOMAINS.map((d) => [d, register.filter((r) => r.domains.includes(d)).length]);
  const rechecks = linkRecheckPhrase(stats.registerLinkRechecks);
  return `<section id="sec-paper">
  <span class="mono num">${num}.</span>
  <h2>What the state has written down</h2>
  <p class="coverage-caveat">${accessSentence} The import carries upstream’s cited sources${archived ? `, ${words(archived)} of them Internet Archive captures of the original official URLs,` : ""} and its historical verification labels; those labels do not establish availability or current legal status on this edition’s date.</p>
  <p>${capitalise(words(stats.registerTotal))} instruments across ${words(stats.registerDomains)} domains: ${statuses.map((s) => `${stats.registerByStatus[s]} ${s.toLowerCase()}`).join(", ")}. They come from the PakTechPolicy register, imported byte-for-byte (${esc(provenance)}) rather than re-researched here, and each links its primary source. Legal status was last checked upstream on ${formatDate(stats.registerStatusCheckedOn, "day")}${rechecks ? `; ${rechecks}, which confirms the links, not legal status` : ""}. This edition did not re-check legal status.</p>
  ${figure.html}
  ${note("On reading the register", "A status records what an instrument’s own source says about legal effect. It is not evidence that anything under it is funded, staffed or running — that is the question Part two asks.")}
  <noscript><p class="mono sm">Filtering is unavailable without JavaScript; all ${register.length} instruments remain readable below.</p></noscript>
  <div class="controls controls-register">
    <div class="field"><label class="mono sm" for="reg-search">Search the register</label><input id="reg-search" type="search" placeholder="Title, body, provision…" autocomplete="off"></div>
    <div class="field"><label class="mono sm" for="reg-domain">Domain</label><select id="reg-domain"><option value="all">All domains</option>${domainCounts.map(([d, n]) => `<option value="${slugify(d)}">${esc(d)} (${n})</option>`).join("")}</select></div>
    <div class="field"><label class="mono sm" for="reg-status">Status</label><select id="reg-status"><option value="all">All statuses</option>${statuses.map((s) => `<option value="${slugify(s)}">${esc(s)} (${stats.registerByStatus[s]})</option>`).join("")}</select></div>
  </div>
  <p class="explorer-count mono sm" aria-live="polite" aria-atomic="true"><span id="reg-count">${register.length}</span> of ${register.length} instruments shown · newest first</p>
  <p class="empty-state" id="reg-empty" hidden>No instrument matches the current filters. <button type="button" id="reg-reset">Clear filters</button></p>
  <div class="instruments">${sorted.map((r) => instrumentCard(r, byId, linkIssues, stats.registerStatusCheckedOn)).join("")}</div>
</section>`;
}

/* ---------------------------------------------------------------------------
   Part three — retrospective backfill and the Punjab lane
--------------------------------------------------------------------------- */
function entryCard(event, { ledgerIds, watchIds, confidenceMark }) {
  const refs = (event.observatory_refs ?? []).map((ref) =>
    ledgerIds.has(ref) ? `<a href="#rec-${esc(ref)}">${esc(ref)}</a>` : watchIds.has(ref) ? `<a href="#watch-${esc(ref)}">${esc(ref)}</a>` : `<span>${esc(ref)}</span>`).join("");
  return `<article class="entry" id="${esc(event.id)}" data-entry data-confidence="${slugify(event.confidence)}" data-precision="${esc(event.date_precision)}" data-provenance="${esc(event.provenance)}">
<div class="record-body">
  <p class="record-kicker">${datedLabel(event.date, event.date_precision)} — ${esc(event.institution ?? "")}</p>
  <h3>${esc(event.title)}</h3>
  <p class="record-change">${esc(event.summary)}</p>
  <details class="dossier"><summary aria-label="Evidence dossier — ${esc(event.title)}"><span>Evidence dossier</span></summary><dl>
    ${field("Verified facts", event.verified_facts)}${field("Source claim", event.source_claims)}${field("Unresolved", event.unresolved_issues)}${field("Confidence basis", event.confidence_reason)}${field("Place", event.geography)}
    ${fieldHtml("Links to the verified window", refs ? `<span class="source-links">${refs}</span>` : "")}
    ${fieldHtml("Sources opened", sourceList(event.sources))}
  </dl><p class="mono sm machine-id">${esc(event.id)} · ${codeLabel(event.taxonomy)} · ${codeLabel(event.lifecycle)} · ${esc(event.provenance)}</p></details>
</div>
<div class="record-marks">
  <span class="mono sm entry-id">${esc(event.id)}</span>
  <span class="mark-row">${confidenceMark(event.confidence)}<span class="mono sm">${esc(event.confidence)}</span></span>
  <span class="mono sm">${codeLabel(event.lifecycle)}</span>
  <span class="mono sm faint">Backfill</span>
</div>
</article>`;
}

const daysBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
const addDays = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const shortMonth = (iso) => ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"][Number(iso.slice(5, 7)) - 1];

function backfillFigure(backfill, { dotFor, figNo }) {
  const { from, to } = backfill.window;
  const span = daysBetween(from, to);
  const x = (iso) => 20 + (Math.min(Math.max(daysBetween(from, iso), 0), span) / span) * 660;
  const axisY = 150;
  const dated = backfill.events.filter((e) => e.date_precision === "day");
  const monthly = backfill.events.filter((e) => e.date_precision !== "day").sort((a, b) => (a.id < b.id ? -1 : 1));
  const order = { High: 0, Medium: 1, Low: 2 };
  const byDay = new Map();
  for (const e of dated) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);
  const stacks = [...byDay.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([day, events]) => {
    const list = [...events].sort((a, b) => order[a.confidence] - order[b.confidence] || (a.id < b.id ? -1 : 1));
    const cx = Number(x(day).toFixed(1));
    const dots = list.map((e, i) => dotFor(e.confidence, cx, Number((axisY - 12 - i * 12).toFixed(1)))).join("");
    const labelY = axisY - 12 - (list.length - 1) * 12 - 9;
    return `${dots}<text x="${cx + 3}" y="${labelY}" transform="rotate(-90 ${cx + 3} ${labelY})" ${MONO} font-size="7.5" letter-spacing="0.06em" fill="var(--ink-4)">${list.map((e) => esc(e.id)).join(" · ")}</text>`;
  }).join("");
  const ticks = [];
  for (let i = 0; i <= span; i++) {
    const day = addDays(from, i);
    const cx = x(day).toFixed(1);
    const dn = Number(day.slice(8, 10));
    const label = i === 0 || i === span || dn % 5 === 0 || dn === 1;
    ticks.push(`<line x1="${cx}" y1="${axisY}" x2="${cx}" y2="${byDay.has(day) ? axisY + 5 : axisY + 3}" stroke="var(--ink-7)" stroke-width="1"/>${label ? `<text x="${cx}" y="${axisY + 18}" text-anchor="middle" ${MONO} font-size="8.5" letter-spacing="0.06em" fill="var(--ink-4)">${String(dn).padStart(2, "0")}</text>` : ""}`);
  }
  const months = [];
  for (let i = 0; i <= span; i++) {
    const day = addDays(from, i);
    if (i === 0 || day.endsWith("-01")) months.push(`<text x="${x(day).toFixed(1)}" y="${axisY + 32}" ${MONO} font-size="8.5" letter-spacing="0.1em" fill="var(--ink-4)">${shortMonth(day)}</text>`);
  }
  const laneTop = axisY + 80;
  const lanes = monthly.map((e, i) => {
    const y = laneTop + i * 26;
    const x1 = x(e.date).toFixed(1), x2 = x(periodEnd(e.date, e.date_precision)).toFixed(1);
    return `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="var(--ink-5)" stroke-width="1" stroke-dasharray="3 3"/><line x1="${x1}" y1="${y - 4}" x2="${x1}" y2="${y + 4}" stroke="var(--ink-5)" stroke-width="1"/><line x1="${x2}" y1="${y - 4}" x2="${x2}" y2="${y + 4}" stroke="var(--ink-5)" stroke-width="1"/>${dotFor(e.confidence, Number(x2) + 12, y)}<text x="${Number(x1) + 6}" y="${y - 6}" ${MONO} font-size="8.5" letter-spacing="0.08em" fill="var(--ink-4)">${esc(e.id)} · ${formatDate(e.date, e.date_precision).toUpperCase()} · DAY NOT ESTABLISHED</text>`;
  }).join("");
  const height = laneTop + monthly.length * 26 + 10;
  return `<figure class="figure-block"><svg viewBox="0 0 700 ${height}" width="100%" role="img" aria-labelledby="figBt figBd">
<title id="figBt">Retrospective backfill events, ${formatDate(from, "day")} to ${formatDate(to, "day")}</title>
<desc id="figBd">${dated.length} events are dated to the day: ${dated.map((e) => `${esc(e.id)} on ${formatDate(e.date, "day")} (${e.confidence})`).join("; ")}. ${monthly.length} are known only to the month: ${monthly.map((e) => `${esc(e.id)}, ${formatDate(e.date, e.date_precision)} (${e.confidence})`).join("; ")}.</desc>
<text x="20" y="14" ${MONO} font-size="9" letter-spacing="0.1em" fill="var(--ink-4)">${backfill.events.length} EVENTS · ${dated.length} DATED TO THE DAY · ${monthly.length} TO THE MONTH ONLY</text>
<line x1="20" y1="${axisY}" x2="680" y2="${axisY}" stroke="var(--ink-5)" stroke-width="1"/>
${stacks}${ticks.join("")}${months.join("")}
<text x="20" y="${laneTop - 26}" ${MONO} font-size="8.5" letter-spacing="0.1em" fill="var(--ink-4)">MONTH ONLY — DRAWN ACROSS THE MONTH, NOT ON ITS FIRST DAY</text>
${lanes}
</svg>
    <figcaption><span class="mono sm fig-no">Fig. ${figNo}</span>Each point is one backfill event, in the ledger’s confidence marks: filled high, hollow medium, dashed low. Events the sources date only to a month are drawn as a dashed span across that month rather than pinned to its first day. The axis is calendar time, not monitoring coverage: no briefings ran in this period.</figcaption>
  </figure>`;
}

function followupCard(f, eventIds) {
  const related = (f.related_event_ids ?? []).filter((id) => eventIds.has(id));
  return `<article class="followup" id="followup-${esc(f.watch_id)}" data-followup data-status="${slugify(f.status)}">
  <p class="followup-head"><a class="mono sm" href="#watch-${esc(f.watch_id)}">${esc(f.watch_id)} ↑</a><span class="mono sm faint">Trigger — ${esc(f.trigger)}${f.trigger_in_window === false ? " · not inside 3 Sep–9 Oct" : ""}</span></p>
  <h3>${esc(f.topic)}</h3>
  <p class="status-line">${outcomeMark(f.status)}<span class="mono sm">${esc(f.status)}</span></p>
  <p>${esc(f.finding)}</p>
  ${related.length ? `<p class="source-links"><span class="mono sm">Related</span>${idLinks(related, (id) => `#${esc(id)}`)}</p>` : ""}
  <details class="dossier"><summary aria-label="Sources opened — ${esc(f.watch_id)} ${esc(f.topic)}"><span>Sources opened · ${f.sources.length}</span></summary>${sourceList(f.sources)}</details>
</article>`;
}

export function backfillSection(backfill, stats, ctx) {
  const { num, figNo } = ctx;
  const events = [...backfill.events].sort(byChrono((e) => e.date, (e) => e.date_precision, (e) => e.id));
  const eventIds = new Set(backfill.events.map((e) => e.id));
  const conf = ["High", "Medium", "Low"].map((c) => `${stats.backfillByConfidence[c] ?? 0} ${c.toLowerCase()}`).join(", ");
  const followups = [...(backfill.watchlist_followups ?? [])].sort((a, b) => (a.watch_id < b.watch_id ? -1 : 1));
  return `<section id="sec-since" class="living">
  <span class="mono num">${num}.</span>
  <h2>Since 3 September</h2>
  <p>${capitalise(words(stats.backfillTotal))} events between ${formatDate(backfill.window.from, "day")} and ${formatDate(backfill.window.to, "day")}, in scope for AI, data, cloud, cyber and digital infrastructure only: ${conf} confidence. ${capitalise(words(stats.backfillMonthOnly))} can be dated only to the month. Below them, what became of the watchlist the verified window left behind.</p>
  ${backfillBanner(backfill.method_note, `This section was not monitored as it happened. It was assembled after the fact, in one search pass on ${formatDate(backfill.generated, "day")}, from pages that were opened and read. It is not continuous with the briefing corpus behind Part two, and an empty week here is not a quiet week in Pakistan.`)}
  ${backfillFigure(backfill, { dotFor: ctx.dotFor, figNo })}
  <div class="entries">${events.map((e) => entryCard(e, ctx)).join("")}</div>
  <h3 id="sec-since-watch">What became of the watchlist</h3>
  <p>${capitalise(words(followups.length))} of the verified window’s watch items were followed up. Each status is stated as of ${formatDate(stats.asOf, "day")}; “no outcome evidenced” means none was found in the sources opened, not that none occurred.</p>
  <div class="followups">${followups.map((f) => followupCard(f, eventIds)).join("")}</div>
</section>`;
}

function punjabFigure(punjab, { dotFor, figNo, asOf }) {
  const from = punjab.window.from;
  const end = periodEnd(`${asOf.slice(0, 7)}-01`, "month");
  const total = daysBetween(from, end);
  const x0 = 170, x1 = 690;
  const x = (iso) => x0 + (Math.min(Math.max(daysBetween(from, iso), 0), total) / total) * (x1 - x0);
  const promises = [...punjab.promises].sort(byChrono((p) => p.promised_date, (p) => p.promised_date_precision, (p) => p.id));
  const rowTop = 136, pitch = 34;
  const bottom = rowTop + promises.length * pitch;
  const monthStarts = [];
  for (let iso = from; iso <= end; iso = addDays(periodEnd(iso, "month"), 1)) monthStarts.push(iso);
  const grid = monthStarts.map((iso) => {
    const xs = x(iso).toFixed(1), mid = ((x(iso) + x(periodEnd(iso, "month"))) / 2).toFixed(1);
    return `<line x1="${xs}" y1="30" x2="${xs}" y2="${bottom - 10}" stroke="var(--rule-hairline)" stroke-width="1"/><text x="${mid}" y="22" text-anchor="middle" ${MONO} font-size="8.5" letter-spacing="0.1em" fill="var(--ink-4)">${shortMonth(iso)}</text>`;
  }).join("");
  const events = [...punjab.events].sort(byChrono((e) => e.date, (e) => e.date_precision, (e) => e.id));
  const eventY = 64;
  const eventMarks = events.map((e, i) => {
    const cx = Number(x(e.date).toFixed(1));
    const above = i % 2 === 0;
    return `${dotFor(e.confidence, cx, eventY)}<text x="${cx}" y="${above ? eventY - 10 : eventY + 17}" text-anchor="middle" ${MONO} font-size="7.5" letter-spacing="0.04em" fill="var(--ink-4)">${esc(e.id)}</text>`;
  }).join("");
  const madeDates = [...new Set(promises.map((p) => p.made_on))].sort();
  const madeLines = madeDates.map((iso) => `<line x1="${x(iso).toFixed(1)}" y1="${rowTop - 26}" x2="${x(iso).toFixed(1)}" y2="${bottom - 10}" stroke="var(--ink-5)" stroke-width="1" stroke-dasharray="2 3"/><text x="${(x(iso) + 5).toFixed(1)}" y="${rowTop - 18}" ${MONO} font-size="8" letter-spacing="0.08em" fill="var(--ink-4)">PROMISED ${formatDate(iso, "day").toUpperCase()}</text>`).join("");
  const rows = promises.map((p, i) => {
    const y = rowTop + i * pitch;
    const s = x(p.promised_date), e = x(periodEnd(p.promised_date, p.promised_date_precision));
    const open = periodEnd(p.promised_date, p.promised_date_precision) > asOf;
    const kind = outcomeKind(p.status);
    const short = kind === "evidenced" ? "EVIDENCED" : kind === "partly" ? "PARTLY EVIDENCED" : kind === "superseded" ? "SUPERSEDED" : "NOT EVIDENCED";
    return `<text x="0" y="${y}" ${MONO} font-size="9.5" letter-spacing="0.08em" fill="var(--ink-3)">${esc(p.id)} · ${shortMonth(p.promised_date)}</text><text x="0" y="${y + 12}" ${MONO} font-size="8" letter-spacing="0.08em" fill="var(--ink-4)">${short}${open ? " · MONTH OPEN" : ""}</text>
<line x1="${x(p.made_on).toFixed(1)}" y1="${y - 3}" x2="${s.toFixed(1)}" y2="${y - 3}" stroke="var(--ink-7)" stroke-width="1" stroke-dasharray="1 3"/>
<line x1="${s.toFixed(1)}" y1="${y - 3}" x2="${e.toFixed(1)}" y2="${y - 3}" stroke="var(--ink-4)" stroke-width="1.6"/><line x1="${s.toFixed(1)}" y1="${y - 7}" x2="${s.toFixed(1)}" y2="${y + 1}" stroke="var(--ink-4)" stroke-width="1"/><line x1="${e.toFixed(1)}" y1="${y - 7}" x2="${e.toFixed(1)}" y2="${y + 1}" stroke="var(--ink-4)" stroke-width="1"/>
${outcomeShape(p.status, Number(((s + e) / 2).toFixed(1)), y + 9, 3.4)}`;
  }).join("\n");
  const asX = x(asOf).toFixed(1);
  const height = bottom + 18;
  return `<figure class="figure-block"><svg viewBox="0 0 700 ${height}" width="100%" role="img" aria-labelledby="figPt figPd">
<title id="figPt">Punjab Office of AI: reported events and roadmap milestones, ${formatDate(from, "month")} to ${formatDate(asOf, "day")}</title>
<desc id="figPd">Events: ${events.map((e) => `${esc(e.id)} ${formatDate(e.date, e.date_precision)} (${e.confidence})`).join("; ")}. Milestones promised on ${madeDates.map((d) => formatDate(d, "day")).join(", ")}: ${promises.map((p) => `${esc(p.id)} due ${formatDate(p.promised_date, p.promised_date_precision)}, ${esc(p.status)}`).join("; ")}.</desc>
${grid}
<text x="0" y="${eventY + 3}" ${MONO} font-size="9.5" letter-spacing="0.08em" fill="var(--ink-3)">REPORTED EVENTS</text>
<line x1="${x0}" y1="${eventY}" x2="${x1}" y2="${eventY}" stroke="var(--rule-structural)" stroke-width="1"/>
${eventMarks}
${madeLines}
${rows}
<line x1="${asX}" y1="30" x2="${asX}" y2="${bottom - 4}" stroke="var(--ink-5)" stroke-width="1"/><circle cx="${asX}" cy="${bottom - 4}" r="2.6" fill="var(--copper)"/>
<text x="${(Number(asX) - 6).toFixed(1)}" y="${bottom + 10}" text-anchor="end" ${MONO} font-size="8.5" letter-spacing="0.1em" fill="var(--ink-4)">AS OF ${formatDate(asOf, "day").toUpperCase()}</text>
</svg>
    <figcaption><span class="mono sm fig-no">Fig. ${figNo}</span>Upper rule: the office’s reported events, in the ledger’s confidence marks. Below: each milestone in the AI Roadmap timeline, drawn from the day it was promised (dotted) to the month it was due (solid). The mark under each band is its status as of ${formatDate(asOf, "day")}: filled evidenced, half-filled partly evidenced, dashed not evidenced in any source opened. A dashed mark is a gap in the record, not a finding of non-delivery.</figcaption>
  </figure>`;
}

function promiseCard(p, { asOf, eventIds }) {
  const open = periodEnd(p.promised_date, p.promised_date_precision) > asOf;
  const related = (p.related_event_ids ?? []).filter((id) => eventIds.has(id));
  return `<article class="promise" id="${esc(p.id)}" data-promise data-status="${slugify(p.status)}">
  <p class="promise-head"><span class="mono sm">${esc(p.id)}</span><span class="mono sm">Due — ${formatDate(p.promised_date, p.promised_date_precision)}</span></p>
  <h3>${esc(p.promise)}</h3>
  <p class="status-line">${outcomeMark(p.status)}<span class="mono sm">${esc(p.status)}</span>${open ? `<span class="mono sm faint">The due month had not ended on ${formatDate(asOf, "day")}</span>` : ""}</p>
  <p>${esc(p.finding)}</p>
  <dl class="promise-meta">${field("Attributed to", p.made_by)}${field("Where and when", `${p.made_where} — ${formatDate(p.made_on, p.made_on_precision)}`)}</dl>
  ${related.length ? `<p class="source-links"><span class="mono sm">Related events</span>${idLinks(related, (id) => `#${esc(id)}`)}</p>` : ""}
  <details class="dossier"><summary aria-label="Sources — ${esc(p.id)}"><span>Sources · promise ${p.promise_sources.length} · evidence ${p.evidence_sources.length}</span></summary><dl>
    ${fieldHtml("Where the promise is reported", sourceList(p.promise_sources))}
    ${fieldHtml("Evidence of delivery", p.evidence_sources.length ? sourceList(p.evidence_sources) : `<span>No evidence source recorded as of ${formatDate(asOf, "day")}.</span>`)}
  </dl></details>
</article>`;
}

function actorBlock(actor) {
  const head = actor.head ?? {};
  const official = (actor.official_handles ?? []).map((h) => `<li><span class="mono sm">${esc(h.platform ?? "")}</span> ${h.url ? `<a href="${sourceHref(h.url)}" ${BLANK}>${esc(h.handle ?? h.url)}</a>` : esc(h.handle ?? "")}</li>`).join("");
  const unverified = (actor.unverified_handles ?? []).map((h) => `<li><span class="mono sm">${esc(h.platform)}</span> <span class="handle">${esc(h.handle)}</span> <span class="mono sm">Unverified</span><span class="handle-reason">${esc(h.reason)}</span></li>`).join("");
  const relatedNote = actor.related_backfill_note
    ? `<p class="actor-note">${esc(actor.related_backfill_note)} ${(actor.related_backfill_ids ?? []).map((id) => `<a href="#${esc(id)}">See ${esc(id)} →</a>`).join(" ")}</p>`
    : "";
  return `<div class="actor">
  <span class="mono">The office</span>
  <dl>
    <dt>Office</dt><dd>${esc(actor.office)}</dd>
    <dt>Head</dt><dd>${esc(head.name)} — ${esc(head.role)}</dd>
    <dt>Appointed</dt><dd>${head.appointed ? formatDate(head.appointed, "day") : "Not established"}${head.terms_reported ? `. Terms as reported: ${esc(head.terms_reported)}.` : ""}</dd>
    <dt>Establishing instrument</dt><dd>${esc(actor.establishing_instrument ?? "Not established")}</dd>
    <dt>Official website</dt><dd>${actor.official_website ? `<a href="${sourceHref(actor.official_website)}" ${BLANK}>${esc(actor.official_website)}</a>` : "None located. See the coverage caveat above."}</dd>
    <dt>Official handles</dt><dd>${official ? `<ul class="handles">${official}</ul>` : "None verified."}</dd>
  </dl>
  ${unverified ? `<div class="unverified-handles"><span class="mono sm">Seen in search results only — not official, not verified, not linked</span><ul class="handles">${unverified}</ul></div>` : ""}
  ${relatedNote}
  ${(head.sources ?? []).length ? `<details class="dossier"><summary aria-label="Sources for the appointment"><span>Appointment sources · ${head.sources.length}</span></summary>${sourceList(head.sources)}</details>` : ""}
</div>`;
}

export function punjabSection(punjab, stats, ctx) {
  const { num, figNo, asOf } = ctx;
  const events = [...punjab.events].sort(byChrono((e) => e.date, (e) => e.date_precision, (e) => e.id));
  const eventIds = new Set(punjab.events.map((e) => e.id));
  const promises = [...punjab.promises].sort(byChrono((p) => p.promised_date, (p) => p.promised_date_precision, (p) => p.id));
  const statusSummary = Object.entries(stats.promiseByStatus).sort(([a], [b]) => (a < b ? -1 : 1)).map(([s, n]) => `${n} ${s.charAt(0).toLowerCase()}${s.slice(1)}`).join(", ");
  return `<section id="sec-punjab" class="living">
  <span class="mono num">${num}.</span>
  <h2>The Punjab Office of AI</h2>
  <p>A provincial lane, ${formatDate(punjab.window.from, "month")} to ${formatDate(punjab.window.to, "day")}: who leads the office, what it was reported doing, and what the AI Roadmap timeline approved on ${formatDate(promises[0]?.made_on ?? punjab.window.from, "day")} said would happen by when. ${capitalise(words(stats.punjabEvents))} events and ${words(stats.promiseTotal)} dated milestones; of the milestones, ${statusSummary}.</p>
  ${backfillBanner(punjab.method_note, `Like the section before it, this lane was compiled in one retrospective pass on ${formatDate(punjab.generated, "day")}. Every source behind it is press or state media; none is the office’s own channel.`)}
  ${actorBlock(punjab.actor ?? {})}
  ${punjabFigure(punjab, { dotFor: ctx.dotFor, figNo, asOf })}
  <h3 id="sec-punjab-events">Event ladder</h3>
  <p>What the office and the Chief Minister were reported doing, in date order, with the confidence each report can bear.</p>
  <div class="entries">${events.map((e) => entryCard(e, ctx)).join("")}</div>
  <h3 id="sec-punjab-promises">Promise tracker</h3>
  <p>Each milestone is stated as the sources report it, and attributed to whoever they attribute it to. Status records whether any source opened by ${formatDate(asOf, "day")} shows it happening — not whether it happened.</p>
  <div class="promises">${promises.map((p) => promiseCard(p, { asOf, eventIds })).join("")}</div>
</section>`;
}

/* ---------------------------------------------------------------------------
   Styles and behaviour for the sections above. Tokens only; no new colours.
--------------------------------------------------------------------------- */
export const LIVING_CSS = `/* living edition */
.tldr .tldr-sub{display:block;margin-top:var(--gap-block)}
.masthead{display:flex;flex-wrap:wrap;gap:var(--space-1) var(--space-3);margin:0 0 var(--space-3)}
.masthead .mono:first-child{color:var(--text-display)}
.part-mark{margin:var(--gap-section) 0 0;padding-top:var(--gap-section);border-top:1px solid var(--rule-structural)}
.content .part-mark p{max-width:var(--measure-prose)}
.part-mark>.mono{display:block;margin-bottom:var(--space-2)}
.content .part-title{font-family:var(--font-display);font-style:italic;font-weight:400;font-size:var(--type-entry-size);line-height:var(--type-entry-line);color:var(--text-display);margin:0 0 var(--space-2)}
.content .part-sub{margin:0;color:var(--text-support);font-size:16px;line-height:1.6}
.content>.part-mark+section{border-top:none;padding-top:var(--space-5)}
.content>section.reading-guide{border-top:none;padding-top:0;margin-bottom:var(--gap-page);scroll-margin-top:var(--space-4)}
.reading-guide>.mono{display:block;margin-bottom:var(--space-2)}
.diptych{display:grid;grid-template-columns:minmax(0,1fr) 64px minmax(0,1fr);margin:var(--gap-block) 0;border-top:1px solid var(--rule-structural);border-bottom:1px solid var(--rule-structural)}
.pane{min-width:0;padding:var(--space-4) 0}
.pane>.mono{display:block;margin-bottom:var(--space-2)}
.content .pane .pane-figure{font-family:var(--font-display);font-style:italic;font-size:32px;line-height:1.18;color:var(--text-display);margin:0 0 var(--space-2)}
.content .pane p{font-size:16px;line-height:1.6;color:var(--text-support)}
.pane ul{list-style:none;margin:0 0 var(--space-3);padding:0}
.pane li{padding:var(--space-2) 0;border-top:1px solid var(--rule-hairline);font-size:15px;line-height:1.5;color:var(--text-support)}
.pane li strong{font-weight:500;color:var(--text-display)}
.content .pane .pane-jump{margin:0}
.pane-jump a{font-family:var(--font-mono);text-transform:uppercase;letter-spacing:var(--type-label-track-sm);font-size:var(--type-label-size-sm);color:var(--text-label);text-decoration:none;border-bottom:1px solid var(--rule-hairline)}
.pane-jump a:hover,.pane-jump a:focus-visible{color:var(--copper);border-bottom-color:var(--copper)}
.hinge{display:flex;align-items:center;justify-content:center}
.reading-rules{max-width:var(--measure-prose)}
.legend{display:flex;flex-wrap:wrap;gap:var(--space-2) var(--space-4);margin:var(--gap-block) 0 0;padding:0;list-style:none;max-width:var(--measure-prose)}
.legend li{display:inline-flex;align-items:center;gap:6px}
.legend-dash{display:inline-block;width:0;height:14px;border-left:1px dashed var(--ink-5)}
/* register */
.controls-register{grid-template-columns:minmax(0,2fr) minmax(0,1.4fr) minmax(0,1fr)}
.field{display:block;min-width:0}
.field>label{display:block}
.controls select{cursor:pointer}
.instruments{margin-top:var(--space-2)}
.instrument{display:grid;grid-template-columns:136px minmax(0,1fr);gap:var(--space-3);padding:var(--space-4) 0;border-bottom:1px solid var(--rule-hairline)}
.instrument[hidden],.entry[hidden]{display:none}
.instrument-date{display:flex;flex-direction:column;gap:4px;padding-top:2px;min-width:0}
.instrument-date time{font-family:var(--font-mono);text-transform:uppercase;letter-spacing:var(--type-label-track-sm);font-size:var(--type-label-size-sm);color:var(--text-display)}
.precision{color:var(--text-label)}
.instrument-body{min-width:0}
.instrument-body h3{margin:0 0 var(--space-2);font-size:20px;line-height:1.32;font-weight:500}
.content .status-line{display:flex;flex-wrap:wrap;align-items:center;gap:6px var(--space-2);margin:0 0 var(--space-2)}
.instrument[data-verification=unverified] .instrument-body{border-left:1px dashed var(--ink-5);padding-left:var(--space-3)}
.content .unverified-note{font-style:italic;font-size:15px;line-height:1.55;color:var(--text-lead);margin:0 0 var(--space-2)}
.content .domains{display:flex;flex-wrap:wrap;gap:var(--space-1) var(--space-3);margin:var(--space-2) 0 0}
.source-links a.primary{color:var(--text-display);border-bottom-color:var(--ink-6);text-transform:uppercase}
.dossier{margin-top:var(--space-3)}
.dossier ul{margin:0;padding-left:1.1em}
.dossier dd li{margin-bottom:var(--space-1)}
.dossier dd .source-links{margin:0}
/* backfill and Punjab */
.living-banner{margin:var(--gap-block) 0;padding:var(--space-1) 0 var(--space-1) var(--space-4);border-left:1px dashed var(--ink-5);max-width:var(--measure-prose)}
.content .living-banner p{font-size:16px;line-height:1.62;color:var(--text-support);margin:0 0 var(--space-2)}
.content .living-banner p:last-child{margin-bottom:0}
.content .living-banner .living-label{display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-2);color:var(--text-display)}
.living-label .mono:nth-child(2){color:var(--text-display)}
.entries{margin-top:var(--space-2)}
.entry{display:grid;grid-template-columns:minmax(0,1fr) 128px;gap:var(--space-3);padding:var(--space-4) 0 var(--space-4) var(--space-3);border-bottom:1px solid var(--rule-hairline);border-left:1px dashed var(--ink-6)}
.entry-id{color:var(--text-display)}
.source-list{list-style:none;margin:0;padding:0}
.source-list li{display:flex;flex-direction:column;gap:2px;padding:var(--space-2) 0;border-top:1px solid var(--rule-hairline);min-width:0}
.source-list li:first-child{border-top:none;padding-top:0}
.source-list a{align-self:flex-start;font-size:15px;line-height:1.45;color:var(--text-display);text-decoration:none;border-bottom:1px solid var(--rule-hairline);overflow-wrap:anywhere}
.source-list a:hover,.source-list a:focus-visible{color:var(--copper);border-bottom-color:var(--copper)}
.src-title{font-size:14px;line-height:1.5;color:var(--text-support);overflow-wrap:anywhere}
.followups{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 var(--space-5)}
.followup{min-width:0;padding:var(--space-4) 0 var(--space-4) var(--space-3);border-bottom:1px solid var(--rule-hairline);border-left:1px dashed var(--ink-6)}
.content .followup-head,.content .promise-head{display:flex;flex-wrap:wrap;justify-content:space-between;gap:var(--space-1) var(--space-3);margin:0}
.followup-head a{text-decoration:none;color:var(--text-label)}
.followup-head a:hover,.followup-head a:focus-visible{color:var(--copper)}
.content .followup h3{margin:var(--space-1) 0 var(--space-2);font-size:18px;line-height:1.3;font-weight:500}
.content .followup p:not(.status-line):not(.followup-head):not(.source-links){font-size:15px;line-height:1.6;color:var(--text-support);overflow-wrap:anywhere}
.actor{margin:var(--gap-block) 0;max-width:var(--measure-prose);padding:var(--space-4) 0;border-top:1px solid var(--rule-structural);border-bottom:1px solid var(--rule-structural)}
.actor>.mono{display:block}
.actor dl{display:grid;grid-template-columns:170px minmax(0,1fr);gap:var(--space-2) var(--space-3);margin:var(--space-3) 0 0}
.actor dt{font-family:var(--font-mono);text-transform:uppercase;letter-spacing:var(--type-label-track-sm);font-size:var(--type-label-size-sm);color:var(--text-label);padding-top:4px}
.actor dd{margin:0;font-size:16px;line-height:1.55;color:var(--text-body);min-width:0;overflow-wrap:anywhere}
.handles{list-style:none;margin:var(--space-2) 0 0;padding:0}
.handles li{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px var(--space-2);padding:var(--space-2) 0;border-top:1px solid var(--rule-hairline);font-size:15px;line-height:1.5;color:var(--text-support)}
.handle{color:var(--text-body);border-bottom:1px dashed var(--ink-6)}
.handle-reason{flex-basis:100%;font-size:14px}
.unverified-handles{margin-top:var(--space-4)}
.content .actor-note{margin:var(--space-3) 0 0;font-size:15px;line-height:1.6;color:var(--text-support)}
.actor-note a,.content .actor .dossier a{overflow-wrap:anywhere}
.actor-note a{color:var(--text-label);text-decoration:none;border-bottom:1px solid var(--rule-hairline);font-family:var(--font-mono);text-transform:uppercase;letter-spacing:var(--type-label-track-sm);font-size:var(--type-label-size-sm)}
.promises{max-width:var(--measure-prose)}
.promise{padding:var(--space-4) 0 var(--space-4) var(--space-3);border-bottom:1px solid var(--rule-hairline);border-left:1px dashed var(--ink-6)}
.content .promise h3{margin:var(--space-2) 0 var(--space-2);font-size:20px;line-height:1.35;font-weight:500}
.content .promise>p:not(.status-line):not(.promise-head):not(.source-links){font-size:16px;line-height:1.62;color:var(--text-support)}
.promise-meta{margin:var(--space-3) 0 0;display:flex;flex-direction:column;gap:var(--space-3)}
.dossier>dl{margin:var(--space-2) 0 0;display:flex;flex-direction:column;gap:var(--space-4)}
:target{scroll-margin-top:var(--space-4)}
@media(max-width:980px){.followups{grid-template-columns:minmax(0,1fr)}}
@media(max-width:640px){
.diptych{grid-template-columns:minmax(0,1fr)}
.hinge{padding:var(--space-2) 0;border-top:1px solid var(--rule-hairline);border-bottom:1px solid var(--rule-hairline);justify-content:flex-start}
.controls-register{grid-template-columns:minmax(0,1fr)}
.instrument{grid-template-columns:minmax(0,1fr);gap:var(--space-1)}
.instrument-date{flex-direction:row;flex-wrap:wrap;gap:var(--space-1) var(--space-3)}
.entry{grid-template-columns:minmax(0,1fr);padding-left:var(--space-2)}
.entry .record-marks{flex-direction:row;flex-wrap:wrap;gap:var(--space-1) var(--space-3);margin:0 0 var(--space-2);order:-1}
.followup,.promise{padding-left:var(--space-2)}
.actor dl{grid-template-columns:minmax(0,1fr);gap:var(--space-1)}
.actor dd{margin-bottom:var(--space-2)}
.content .part-title{font-size:30px}
}
@media print{.entry,.instrument,.promise,.followup{break-inside:avoid}.dossier,.dossier>*{display:block}}
`;

export const LIVING_JS = `(function(){
var q=document.getElementById('reg-search');if(!q)return;
var items=[].slice.call(document.querySelectorAll('[data-instrument]')),dom=document.getElementById('reg-domain'),st=document.getElementById('reg-status'),count=document.getElementById('reg-count'),empty=document.getElementById('reg-empty'),reset=document.getElementById('reg-reset');
function run(){var t=q.value.trim().toLowerCase(),n=0;items.forEach(function(el){var ok=(!t||el.dataset.search.indexOf(t)>-1)&&(dom.value==='all'||el.dataset.domains.indexOf('|'+dom.value+'|')>-1)&&(st.value==='all'||el.dataset.status===st.value);el.hidden=!ok;if(ok)n++;});count.textContent=n;empty.hidden=n!==0;}
q.addEventListener('input',run);dom.addEventListener('change',run);st.addEventListener('change',run);
reset.addEventListener('click',function(){q.value='';dom.value='all';st.value='all';run();q.focus();});
function revealTarget(id){var el=document.getElementById(id);if(el&&el.hasAttribute('data-instrument')&&el.hidden){q.value='';dom.value='all';st.value='all';run();el.scrollIntoView();}}
function revealHash(){try{revealTarget(decodeURIComponent(location.hash.slice(1)));}catch(e){}}
window.addEventListener('hashchange',revealHash);
document.addEventListener('click',function(e){var link=e.target.closest&&e.target.closest('a[href^="#reg-"]');if(link)revealTarget(link.getAttribute('href').slice(1));});revealHash();
})();`;

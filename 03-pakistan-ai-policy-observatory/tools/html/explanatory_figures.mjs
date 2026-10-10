// SPDX-License-Identifier: MIT
// The six explanatory figures first drawn for the original-window report
// (PR #3): the orrery, what each rung stands on, the procurement corridor, the
// field of view, the verification calendar and the source hierarchy. Each is a
// pure function of the canonical dataset, so the same inputs give the same
// bytes. Every figure carries an SVG <title>/<desc> pair (or, for the small
// multiples, one per panel) and a written caption, so nothing it shows is
// available only as a picture.
import { words } from './format.mjs';

/* Reader-facing names for the dataset's category codes; any code not listed
   falls back to a sentence-cased rendering of the code itself. */
const DOMAIN_NAMES = {
  COMPUTE_CLOUD_DATACENTRE: 'Compute, cloud and data centres',
  FUNDING_INVESTMENT_PARTNERSHIP: 'Funding, investment and partnerships',
  DIGITAL_IDENTITY_DPI: 'Digital identity and public infrastructure',
  DATA_PROTECTION_GOVERNANCE: 'Data protection and governance',
  CYBERSECURITY: 'Cybersecurity',
  PLATFORM_TELECOM: 'Platforms and telecom',
  PROCUREMENT_PROGRAM_DELIVERY: 'Procurement and programme delivery',
  AI_GOVERNANCE: 'AI governance',
  WORKFORCE_RESEARCH_EDUCATION: 'Workforce, research and education',
  GOOGLE_CORPORATE_PRESENCE: 'Google’s corporate presence',
  CONNECTIVITY_ENERGY_RESILIENCE: 'Connectivity, energy and resilience',
};
export const domainName = v => DOMAIN_NAMES[v] || String(v || 'Uncategorised').replace(/_/g, ' ').toLowerCase().replace(/^./, c => c.toUpperCase());

/* Source tiers, read from the register's own `source_type` field by ordered
   keyword rules, first match wins, so every source's tier is checkable. */
export const SOURCE_TIERS = [
  { key: 1, name: 'Operative record', note: 'The instrument itself: gazettes, registers, procurement and parliamentary records, policy and budget texts.', expression: /gazett|policy text|framework text|instrument|procurement|parliamentary|budget|planning document|planning portfolio|register|regulation/i },
  { key: 3, name: 'Reporting', note: 'Press, trade and specialist coverage, and advertorial.', expression: /advertorial|reputable|news report|trade|specialist/i },
  { key: 2, name: 'Official voice', note: 'What an authority or company says about itself: releases, broadcasts, news agencies, directories.', expression: /.*/ },
];
export const tierOf = source => SOURCE_TIERS.find(t => t.expression.test(source.source_type)).key;

/* Procurement stages named by each procuring record's stated status. */
const TENDER_STAGES = [
  ['evaluating', /final evaluation|technical to final/i],
  ['open', /open rfp|remains open/i],
  ['closed', /.*/],
];
const CORRIDOR = [
  { key: 'open', name: 'Open' }, { key: 'closed', name: 'Closed' }, { key: 'evaluating', name: 'Evaluation' },
  { key: 'award', name: 'Award' }, { key: 'contract', name: 'Contract' }, { key: 'delivery', name: 'Delivery' }, { key: 'acceptance', name: 'Acceptance' },
];

/* Stable hooks: tests and the visual check find each figure by these ids. */
export const FIGURE_IDS = {
  orrery: 'fig-orrery', ground: 'fig-ground', corridor: 'fig-corridor',
  field: 'fig-field', calendar: 'fig-calendar', hierarchy: 'fig-hierarchy',
};

const r1 = value => Number(value.toFixed(1));
const polar = (cx, cy, radius, degrees) => [cx + radius * Math.cos(degrees * Math.PI / 180), cy + radius * Math.sin(degrees * Math.PI / 180)];
const HALO = ' paint-order="stroke" stroke="var(--surface-page)" stroke-width="4" stroke-linejoin="round"';
const monoText = (x, y, text, { size = 9, anchor = '', fill = 'var(--ink-4)', track = '0.1em', extra = '' } = {}) =>
  `<text x="${r1(x)}" y="${r1(y)}"${anchor ? ` text-anchor="${anchor}"` : ''} font-family="IBM Plex Mono,monospace" font-size="${size}" letter-spacing="${track}" fill="${fill}"${extra}>${text}</text>`;
const serifText = (x, y, text, { size = 14, anchor = '', fill = 'var(--ink-2)', extra = '' } = {}) =>
  `<text x="${r1(x)}" y="${r1(y)}"${anchor ? ` text-anchor="${anchor}"` : ''} font-family="Newsreader,Georgia,serif" font-size="${size}" fill="${fill}"${extra}>${text}</text>`;
/* A mono label set on a ring, on a paper-coloured plate so the ring breaks around it. */
const ringLabel = (x, y, text, size = 8.5) => {
  const width = text.length * size * 0.72 + 8;
  return `<rect x="${r1(x - width / 2)}" y="${r1(y - size / 2 - 3)}" width="${r1(width)}" height="${r1(size + 6)}" fill="var(--surface-page)"/>${monoText(x, y + size * 0.36, text, { size, anchor: 'middle' })}`;
};
const capFirst = value => value.replace(/^./, c => c.toUpperCase());

/**
 * Build the six figures. `ctx` carries the build's own derived reading so the
 * figures and the rest of the page can never disagree about a count.
 */
export function explanatoryFigures(ctx) {
  const { data, records, RUNGS, rungRows, rungOf, CONFIDENCE, sourceMap, briefings, days, start, end, windowStart,
    coverageShare, categoryCounts, dotFor, esc, slug, month, dayMonth, fig } = ctx;
  const rung = key => rungRows.find(r => r.key === key);
  const procuringRung = rung('procuring'), operatingRung = rung('operating'), publishedRung = rung('published');
  /* The orrery's centre is independently verified operation; the ledger's
     closest proxy is a high-confidence running claim. */
  const verifiedNone = operatingRung.byConfidence.High === 0;
  const byConfidence = (a, b) => CONFIDENCE.indexOf(a.confidence) - CONFIDENCE.indexOf(b.confidence);
  const recordAnchor = record => `rec-${record.event_id}`;
  const pointFor = (record, cx, cy, r = 3.4) =>
    `<a class="pt" href="#${recordAnchor(record)}" data-category="${esc(slug(record.category))}"><title>${esc(record.normalized_event_title)}</title>${dotFor(record.confidence, r1(cx), r1(cy), r)}</a>`;

  /* ---- Orrery: every record is one point; orbit = rung, sector = domain. ---- */
  const ORBIT = { operating: 66, published: 112, procuring: 158, committed: 204, signalled: 250 };
  const ORBIT_LABEL = { signalled: 'SIGNALLED', committed: 'COMMITTED', procuring: 'PROCURING', published: 'PUBLISHED', operating: 'RUNNING' };
  const orbC = 320, orbWedge = 22;
  const sectorSpan = (360 - orbWedge) / categoryCounts.length;
  const sectorStart = index => -90 + orbWedge / 2 + index * sectorSpan;
  const divider = index => {
    const [x1, y1] = polar(orbC, orbC, 44, sectorStart(index));
    const [x2, y2] = polar(orbC, orbC, 270, sectorStart(index));
    return `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" stroke="var(--ink-7)" stroke-width=".6" stroke-dasharray="1 3"/>`;
  };
  const orreryDividers = categoryCounts.map((_, index) => divider(index)).join('') + divider(categoryCounts.length);
  const orreryNumbers = categoryCounts.map((_, index) => {
    const [x, y] = polar(orbC, orbC, 272, sectorStart(index) + sectorSpan / 2);
    return monoText(x, y + 3, String(index + 1).padStart(2, '0'), { size: 9, anchor: 'middle', extra: HALO });
  }).join('');
  const orreryPoints = categoryCounts.map(({ category }, index) => RUNGS.map(r => {
    const members = records.filter(x => x.category === category && rungOf(x) === r.key).sort(byConfidence);
    return members.map((record, j) => {
      const [x, y] = polar(orbC, orbC, ORBIT[r.key], sectorStart(index) + sectorSpan * (j + 1) / (members.length + 1));
      return `<g class="orb-pt" data-category="${esc(slug(category))}">${pointFor(record, x, y, 4)}</g>`;
    }).join('');
  }).join('')).join('');
  const driftTicks = Array.from({ length: 72 }, (_, i) => {
    const long = i % 6 === 0;
    const [x1, y1] = polar(orbC, orbC, long ? 290 : 294, i * 5);
    const [x2, y2] = polar(orbC, orbC, 300, i * 5);
    return `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" stroke="var(--ink-7)" stroke-width="${long ? 1 : .75}"/>`;
  }).join('');
  const orrerySvg = `<svg class="orrery" viewBox="0 0 640 640" width="100%" role="group" aria-labelledby="figOrr-t figOrr-d">
<title id="figOrr-t">All ${records.length} records as one system: rungs as orbits, policy domains as sectors</title>
<desc id="figOrr-d">${RUNGS.slice().reverse().map(r => `${r.name}, orbit ${Object.keys(ORBIT).indexOf(r.key) + 1} from the centre: ${rung(r.key).total} records.`).join(' ')} Sectors, clockwise from the top: ${categoryCounts.map((c, i) => `${String(i + 1).padStart(2, '0')} ${esc(domainName(c.category))} (${c.count})`).join(', ')}. ${verifiedNone ? 'No record sits at the centre, which stands for independently verified operation.' : `The centre stands for independently verified operation; ${operatingRung.byConfidence.High} running ${operatingRung.byConfidence.High === 1 ? 'claim carries' : 'claims carry'} high confidence.`}</desc>
<g class="drift">${driftTicks}</g>
<circle cx="${orbC}" cy="${orbC}" r="282" fill="none" stroke="var(--ink-7)" stroke-width=".75"/>
${Object.entries(ORBIT).map(([key, r]) => `<circle cx="${orbC}" cy="${orbC}" r="${r}" fill="none" stroke="${key === 'operating' ? 'var(--ink-5)' : 'var(--ink-7)'}" stroke-width="${key === 'operating' ? 1 : .75}"/>`).join('')}
${orreryDividers}
${orreryNumbers}
${orreryPoints}
${Object.entries(ORBIT).map(([key, r]) => ringLabel(orbC, orbC - r, ORBIT_LABEL[key])).join('')}
<circle cx="${orbC}" cy="${orbC}" r="3" fill="var(--copper)"/>
${monoText(orbC, orbC + 20, 'VERIFIED', { size: 8, anchor: 'middle', fill: 'var(--copper)' })}${monoText(orbC, orbC + 31, `IN USE — ${operatingRung.byConfidence.High}`, { size: 8, anchor: 'middle', fill: 'var(--copper)' })}
</svg>`;
  const orreryKey = categoryCounts.map((c, i) => `<li><button type="button" data-orb-category="${esc(slug(c.category))}" aria-pressed="false"><span class="mono sm">${String(i + 1).padStart(2, '0')}</span><span class="k">${esc(domainName(c.category))}</span><span class="mono sm">${c.count}</span></button></li>`).join('');
  const orrery = `<figure class="figure-block orrery-block" id="${FIGURE_IDS.orrery}"><div class="fig-body">${orrerySvg}</div>
  <figcaption><span class="mono sm fig-no">Fig. ${fig('orrery')} — The whole record</span><p>Each point is one record. Its orbit is the rung its own stated status reaches — intentions on the outside, reported operation nearest the centre — and its sector is its domain. Filled points are high confidence, hollow medium, dashed low.</p><p>Select a domain in the key to filter the ledger below; select it again to clear it.</p><p>The centre stands for independently verified operation. ${verifiedNone ? 'No record reaches it.' : `${capFirst(words(operatingRung.byConfidence.High))} running ${operatingRung.byConfidence.High === 1 ? 'claim carries' : 'claims carry'} high confidence and ${operatingRung.byConfidence.High === 1 ? 'sits' : 'sit'} nearest it.`}</p>
    <ol class="orb-key" aria-label="Domains, clockwise from the top; select one to filter the ledger below">${orreryKey}</ol>
    <p class="orb-readout" id="orb-readout"><span class="mono sm">Reading a point</span><span class="t">Point at a record to read it. Select it to open its dossier in the ledger.</span></p>
  </figcaption>
</figure>`;

  /* ---- What each rung stands on: strongest primary source, by tier. ---- */
  const TIER = Object.fromEntries(SOURCE_TIERS.map(t => [t.key, t]));
  const groundOf = record => {
    const tiers = (record.primary_source_ids || []).map(id => sourceMap.get(id)).filter(Boolean).map(tierOf);
    return tiers.length ? Math.min(...tiers) : 4;
  };
  const GROUND_RADIUS = { 1: 26, 2: 52, 3: 78, 4: 96 };
  const groundName = { 1: 'an operative record', 2: 'an official voice', 3: 'reporting', 4: 'no primary source' };
  const groundPanels = rungRows.map((r, index) => {
    const c = 105;
    const rings = [1, 2, 3].map(t => `<circle cx="${c}" cy="${c}" r="${GROUND_RADIUS[t]}" fill="none" stroke="var(--ink-7)" stroke-width=".75"/>`).join('')
      + `<circle cx="${c}" cy="${c}" r="${GROUND_RADIUS[4]}" fill="none" stroke="var(--ink-7)" stroke-width=".75" stroke-dasharray="1.5 3.5"/>`;
    const points = [1, 2, 3, 4].map(t => {
      const members = r.members.filter(m => groundOf(m) === t).sort(byConfidence);
      return members.map((record, j) => {
        const [x, y] = polar(c, c, GROUND_RADIUS[t], -90 + t * 23 + j * 360 / members.length);
        return pointFor(record, x, y);
      }).join('');
    }).join('');
    const operative = r.members.filter(m => groundOf(m) === 1).length;
    const centre = r.key === 'operating' ? `<circle cx="${c}" cy="${c}" r="2.6" fill="var(--copper)"/>` : `<circle cx="${c}" cy="${c}" r="1.6" fill="var(--ink-5)"/>`;
    const breakdown = [1, 2, 3, 4].map(t => `${r.members.filter(m => groundOf(m) === t).length} on ${groundName[t]}`).join(', ');
    return `<div class="ground-panel"><svg viewBox="0 0 210 210" width="100%" role="group" aria-labelledby="figG-${r.key}-t figG-${r.key}-d"><title id="figG-${r.key}-t">${esc(`${r.name}: ${operative} of ${r.total} records rest on an operative record`)}</title><desc id="figG-${r.key}-d">${esc(`Strongest cited primary source for the ${r.total} ${r.name.toLowerCase()} records: ${breakdown}.`)}</desc>${rings}${centre}${points}</svg>
<p class="mono sm">${String(index + 1).padStart(2, '0')} — ${r.name}</p><p class="ground-stat">${operative === r.total ? `All ${r.total}` : operative === 0 ? 'None' : `${operative} of ${r.total}`} on an operative record</p></div>`;
  }).join('');
  const groundKey = `<ul class="ground-key">${[1, 2, 3].map(t => `<li><svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">${[1, 2, 3].map(k => `<circle cx="13" cy="13" r="${k * 4 + 1}" fill="none" stroke="${k === t ? 'var(--ink-3)' : 'var(--ink-7)'}" stroke-width="${k === t ? 1.2 : .75}"/>`).join('')}</svg><span><strong>${TIER[t].name}</strong> ${TIER[t].note}</span></li>`).join('')}<li><svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="12" fill="none" stroke="var(--ink-4)" stroke-width="1" stroke-dasharray="1.5 2.5"/></svg><span><strong>No primary source</strong> The ledger cites corroboration only.</span></li></ul>`;
  const tierCounts = [1, 2, 3].map(t => data.sources.filter(s => tierOf(s) === t).length);
  const groundInner = r => r.members.filter(m => groundOf(m) === 1).length;
  const ground = `<figure class="figure-block full" id="${FIGURE_IDS.ground}"><div class="fig-body"><div class="ground-grid">${groundPanels}</div></div>
    <figcaption><span class="mono sm fig-no">Fig. ${fig('ground')} — What each rung stands on</span>Each small orrery is one rung. The claim sits at the centre; rings count outward by how directly the strongest cited primary source speaks to it. ${capFirst(groundInner(publishedRung) === publishedRung.total ? `all ${publishedRung.total}` : `${groundInner(publishedRung)} of ${publishedRung.total}`)} published rules rest on an operative record. ${groundInner(operatingRung) === 0 ? `None of the ${operatingRung.total} running claims does: every one rests on what an authority or company said about itself, which is why the copper centre is bare.` : `${groundInner(operatingRung)} of the ${operatingRung.total} running claims do.`}${groundKey}</figcaption>
  </figure>`;
  const groundLead = `<h3 class="sub">What each rung stands on</h3>
  <p>${groundInner(publishedRung) === publishedRung.total && groundInner(operatingRung) === 0
    ? 'The inversion has a mechanism, and the source register shows it. A rule is its own evidence: the gazette or register that notifies it is the record. A claim of operation arrives as a statement — a release, a broadcast, a company report — and nothing in the ledger sits beneath it.'
    : `The source register shows how far each rung rests on the instrument itself: ${groundInner(publishedRung)} of ${publishedRung.total} published rules and ${groundInner(operatingRung)} of ${operatingRung.total} running claims cite an operative record.`} Place each record on the ring of the strongest primary source it cites, and the rungs come apart.</p>`;

  /* ---- Procurement corridor: the procuring rung by stated stage. ---- */
  const tenderStageOf = record => TENDER_STAGES.find(([, expression]) => expression.test(record.status_stage))[0];
  const corridorMembers = Object.fromEntries(CORRIDOR.map(s => [s.key, procuringRung.members.filter(m => tenderStageOf(m) === s.key).sort(byConfidence)]));
  const pastGate = CORRIDOR.slice(3).reduce((sum, s) => sum + corridorMembers[s.key].length, 0);
  const corridorX = i => 70 + i * 160, corridorY = 176, gateX = (corridorX(2) + corridorX(3)) / 2;
  const corridorSvg = `<svg viewBox="0 0 1100 250" width="100%" role="group" aria-labelledby="figCor-t figCor-d">
<title id="figCor-t">The procurement corridor: where the ${procuringRung.total} procurement records stand</title>
<desc id="figCor-d">${CORRIDOR.map(s => `${s.name}: ${corridorMembers[s.key].length}.`).join(' ')} ${pastGate === 0 ? 'No record has passed evaluation to award inside the window.' : `${pastGate} records have passed evaluation.`}</desc>
${monoText(corridorX(0), 28, `${procuringRung.total} PROCUREMENT RECORDS · ${pastGate} PAST EVALUATION`, { size: 9 })}
<line x1="${corridorX(0)}" y1="${corridorY}" x2="${gateX}" y2="${corridorY}" stroke="var(--ink-5)" stroke-width="1"/>
<line x1="${gateX}" y1="${corridorY}" x2="${corridorX(6)}" y2="${corridorY}" stroke="var(--ink-7)" stroke-width="1" stroke-dasharray="3 5"/>
<line x1="${gateX}" y1="${corridorY - 26}" x2="${gateX}" y2="${corridorY + 26}" stroke="var(--ink-3)" stroke-width="1.2"/>
<line x1="${gateX + 5}" y1="${corridorY - 26}" x2="${gateX + 5}" y2="${corridorY + 26}" stroke="var(--ink-3)" stroke-width="1.2"/>
<circle cx="${r1(gateX + 2.5)}" cy="${corridorY - 36}" r="3" fill="var(--copper)"/>
${monoText(gateX + 12, corridorY - 33, pastGate === 0 ? 'NO AWARD VERIFIED IN THE WINDOW' : `${pastGate} PAST AWARD`, { fill: 'var(--copper)' })}
${CORRIDOR.map((station, i) => {
  const x = corridorX(i), members = corridorMembers[station.key], empty = members.length === 0;
  const stack = members.map((record, j) => pointFor(record, x, corridorY - 20 - j * 13)).join('');
  return `<circle cx="${x}" cy="${corridorY}" r="5" fill="var(--surface-page)" stroke="${empty ? 'var(--ink-7)' : 'var(--ink-5)'}" stroke-width="1"${empty ? ' stroke-dasharray="1.6 1.6"' : ''}/>${stack}
${monoText(x, corridorY + 26, station.name.toUpperCase(), { anchor: 'middle', fill: empty ? 'var(--ink-6)' : 'var(--ink-4)' })}${serifText(x, corridorY + 46, empty ? '—' : `${members.length} record${members.length === 1 ? '' : 's'}`, { size: 13, anchor: 'middle', fill: empty ? 'var(--ink-6)' : 'var(--ink-3)' })}`;
}).join('\n')}
</svg>`;
  const tenderCounts = Object.fromEntries(['open', 'closed', 'evaluating'].map(k => [k, corridorMembers[k].length]));
  const corridorLead = `<h3 class="sub">${capFirst(words(procuringRung.total))} procurements, ${pastGate === 0 ? 'none' : words(pastGate)} past evaluation</h3>
  <p>Procurement is the busiest route from a policy to a working system, and in this window it stops at one gate. ${capFirst(words(tenderCounts.open))} ${tenderCounts.open === 1 ? 'procedure is' : 'procedures are'} still open, ${words(tenderCounts.closed)} ${tenderCounts.closed === 1 ? 'has' : 'have'} closed to bids and ${words(tenderCounts.evaluating)} ${tenderCounts.evaluating === 1 ? 'is' : 'are'} in evaluation. ${pastGate === 0 ? 'Not one reached award.' : `${capFirst(words(pastGate))} reached award.`} Everything a reader might picture as capacity — contracts, deliveries, accepted systems — lies on the far side.</p>`;
  const corridor = `<figure class="figure-block full" id="${FIGURE_IDS.corridor}"><div class="fig-body scroll-x" tabindex="0" role="region" aria-label="Procurement corridor, scrolls sideways on narrow screens">${corridorSvg}</div>
    <figcaption><span class="mono sm fig-no">Fig. ${fig('corridor')} — The procurement corridor</span>The ${words(procuringRung.total)} records on the procurement rung, placed at the stage their stated status names. The double rule is award. ${pastGate === 0 ? 'The stations beyond it are drawn but empty: no award, contract, delivery or acceptance was verified inside the window.' : `${capFirst(words(pastGate))} ${pastGate === 1 ? 'record stands' : 'records stand'} beyond it.`} The ${words(operatingRung.total)} records on the top rung describe other systems; none is the far end of these procedures.</figcaption>
  </figure>`;

  /* ---- Field of view: the briefing windows on a one-turn-per-day spiral. ---- */
  const spiralZero = new Date(`${windowStart}T00:00:00Z`).getTime();
  const spiralTurns = days.length, spiralR0 = 58, spiralR1 = 262, spiralC = 320;
  const spiralAt = stamp => {
    const t = Math.min(spiralTurns, Math.max(0, (stamp - spiralZero) / 86400000));
    return polar(spiralC, spiralC, spiralR0 + (spiralR1 - spiralR0) * t / spiralTurns, -90 + 360 * (t % 1));
  };
  const spiralPath = Array.from({ length: spiralTurns * 16 + 1 }, (_, i) => {
    const [x, y] = spiralAt(spiralZero + i * 86400000 / 16);
    if (!i) return `M${r1(x)} ${r1(y)}`;
    const radius = spiralR0 + (spiralR1 - spiralR0) * (i - .5) / 16 / spiralTurns;
    return `A${r1(radius)} ${r1(radius)} 0 0 1 ${r1(x)} ${r1(y)}`;
  }).join('');
  const hourOfDay = value => { const d = new Date(value); return d.getUTCHours() + d.getUTCMinutes() / 60; };
  const briefingArcs = briefings.map(unit => {
    const a = new Date(unit.window_start_utc).getTime(), b = new Date(unit.window_end_utc).getTime();
    const steps = Math.max(2, Math.round((b - a) / 60000));
    const path = Array.from({ length: steps + 1 }, (_, i) => { const [x, y] = spiralAt(a + (b - a) * i / steps); return `${i ? 'L' : 'M'}${r1(x)} ${r1(y)}`; }).join('');
    return `<path d="${path}" fill="none" stroke="var(--ink-2)" stroke-width="4.2" stroke-linecap="butt"><title>${esc(unit.briefing_id)} — ${esc(unit.window_start_utc.slice(0, 16).replace('T', ' '))} to ${esc(unit.window_end_utc.slice(11, 16))} UTC</title></path>`;
  }).join('');
  const beamStart = 13.5, beamEnd = 15.5;
  const inBeam = briefings.filter(unit => { const h = hourOfDay(unit.window_start_utc); return h >= beamStart && h < beamEnd; }).length;
  const spiralSvg = `<svg viewBox="0 0 640 640" width="100%" role="img" aria-labelledby="figFov-t figFov-d">
<title id="figFov-t">${briefings.length} briefing windows on a ${spiralTurns}-day clock</title>
<desc id="figFov-d">Each turn of the spiral is one UTC day, midnight at the top, from ${dayMonth(start)} at the centre to ${dayMonth(end)} at the rim. ${inBeam} of the ${briefings.length} windows open between 13:30 and 15:30 UTC. Together they cover ${coverageShare.toFixed(2)}% of the observed span. Windows: ${briefings.map(u => `${esc(u.briefing_id)} ${esc(u.window_start_utc.slice(0, 16).replace('T', ' '))} to ${esc(u.window_end_utc.slice(11, 16))} UTC`).join('; ')}.</desc>
<circle cx="${spiralC}" cy="${spiralC}" r="282" fill="none" stroke="var(--ink-7)" stroke-width=".75"/>
${Array.from({ length: 96 }, (_, i) => { const long = i % 4 === 0; const [x1, y1] = polar(spiralC, spiralC, 282, -90 + i * 3.75); const [x2, y2] = polar(spiralC, spiralC, long ? 290 : 286, -90 + i * 3.75); return `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" stroke="var(--ink-7)" stroke-width="${long ? 1 : .6}"/>`; }).join('')}
${[0, 6, 12, 18].map(h => { const [x, y] = polar(spiralC, spiralC, 304, -90 + h * 15); return monoText(x, y + 3, `${String(h).padStart(2, '0')}:00${h === 0 ? ' UTC' : ''}`, { anchor: 'middle' }); }).join('')}
<path d="${spiralPath}" fill="none" stroke="var(--ink-7)" stroke-width=".8"/>
<line x1="${spiralC}" y1="${spiralC - spiralR0 + 4}" x2="${spiralC}" y2="${spiralC - spiralR1 - 6}" stroke="var(--ink-7)" stroke-width=".6" stroke-dasharray="1 2.5"/>
${days.map((day, i) => { const n = Number(day.slice(8, 10)); if (!(i === 0 || i === days.length - 1 || n % 3 === 0)) return ''; const r = spiralR0 + (spiralR1 - spiralR0) * i / spiralTurns; return monoText(spiralC - 6, spiralC - r + 3, `${String(n).padStart(2, '0')} ${month(new Date(`${day}T00:00:00Z`)).toUpperCase()}`, { size: 7.5, anchor: 'end', extra: HALO }); }).join('')}
${briefingArcs}
${(() => { const [x1, y1] = polar(spiralC, spiralC, spiralR1 + 8, -90 + beamStart * 15); const [x2, y2] = polar(spiralC, spiralC, spiralR1 + 8, -90 + beamEnd * 15); return `<path d="M${r1(x1)} ${r1(y1)} A${spiralR1 + 8} ${spiralR1 + 8} 0 0 1 ${r1(x2)} ${r1(y2)}" fill="none" stroke="var(--ink-3)" stroke-width="1.2"/>`; })()}
${(() => { const [x, y] = polar(spiralC, spiralC, spiralR1 + 36, -90 + (beamStart + beamEnd) / 2 * 15); return monoText(x, y, `${inBeam} OF ${briefings.length} WINDOWS`, { anchor: 'end' }) + monoText(x, y + 12, '13:30–15:30 UTC', { anchor: 'end' }); })()}
<circle cx="${spiralC}" cy="${spiralC}" r="2" fill="var(--ink-5)"/>
</svg>`;
  const fieldLead = `<p>A timeline shows when things happened. It cannot show when anyone was looking. Wound into a clock — one turn per day, midnight at the top — the ${words(briefings.length)} briefing windows collapse into a narrow beam: ${inBeam} of them opened between 13:30 and 15:30 UTC, early evening in Pakistan. Anything that happened outside that beam reached this record only through the later verification search, which is how the 1 September cyber MoU was found.</p>`;
  const field = `<figure class="figure-block top" id="${FIGURE_IDS.field}"><div class="fig-body">${spiralSvg}</div>
    <figcaption><span class="mono sm fig-no">Fig. ${fig('field')} — The field of view</span>${capFirst(words(spiralTurns))} UTC days wound into a spiral: one turn per day, midnight at the top, running clockwise and outward from ${dayMonth(start)} at the centre to ${dayMonth(end)} at the rim. The heavy strokes are the ${briefings.length} briefing windows at their true times and lengths. The bracket on the rim marks 13:30–15:30 UTC. Together the windows cover ${coverageShare.toFixed(2)}% of the span; the rest of the spiral is unobserved, not quiet.</figcaption>
  </figure>`;

  /* ---- Verification calendar: dated triggers on a day axis, undated on an orbit. ---- */
  const watchDate = item => (String(item.date_or_trigger).match(/\d{4}-\d{2}-\d{2}/) || [])[0] || null;
  const watchNumbered = data.watchlist.map((item, index) => ({ ...item, n: String(index + 1).padStart(2, '0'), iso: watchDate(item) }));
  const dated = watchNumbered.filter(w => w.iso), undated = watchNumbered.filter(w => !w.iso);
  if (!dated.length) throw new Error('Verification calendar needs at least one dated watch trigger');
  const calStart = new Date(`${data.report.search_cutoff_utc.slice(0, 10)}T00:00:00Z`).getTime();
  const calEnd = Math.max(...dated.map(w => new Date(`${w.iso}T00:00:00Z`).getTime())) + 86400000;
  const calDays = Math.round((calEnd - calStart) / 86400000);
  const calX = stamp => 50 + (stamp - calStart) / 86400000 * (700 / calDays);
  const calY = 150;
  const watchLink = (w, inner) => `<a class="pt" href="#watch-${w.n}" aria-label="${esc(`${w.n} — ${w.topic}, ${w.date_or_trigger}`)}"><title>${esc(`${w.n} — ${w.topic}`)}</title>${inner}</a>`;
  const datedByDay = new Map();
  for (const w of dated) datedByDay.set(w.iso, [...(datedByDay.get(w.iso) || []), w]);
  const undatedC = [940, 118], undatedR = 50;
  const calendarSvg = `<svg viewBox="0 0 1100 240" width="100%" role="group" aria-labelledby="figCal-t figCal-d">
<title id="figCal-t">When the ${data.watchlist.length} named triggers fall due</title>
<desc id="figCal-d">${dated.length} triggers carry a date between ${dayMonth(new Date(calStart))} and ${dayMonth(new Date(calEnd - 86400000))}: ${dated.map(w => `${w.n} ${esc(w.topic)} on ${esc(w.date_or_trigger)}`).join('; ')}. ${undated.length} carry no date and wait on the next disclosure: ${undated.map(w => `${w.n} ${esc(w.topic)}`).join('; ')}.</desc>
<line x1="${calX(calStart)}" y1="${calY}" x2="${r1(calX(calEnd))}" y2="${calY}" stroke="var(--ink-5)" stroke-width="1"/>
${Array.from({ length: calDays + 1 }, (_, i) => { const stamp = calStart + i * 86400000, x = calX(stamp), d = new Date(stamp); const mark = i % 7 === 0; return `<line x1="${r1(x)}" y1="${calY}" x2="${r1(x)}" y2="${calY + (mark ? 8 : 4)}" stroke="var(--ink-7)" stroke-width="1"/>${mark ? monoText(x, calY + 24, `${d.getUTCDate()} ${month(d).toUpperCase()}`, { size: 8.5, anchor: 'middle' }) : ''}`; }).join('')}
<circle cx="${calX(calStart)}" cy="${calY}" r="3" fill="var(--copper)"/>
${monoText(calX(calStart), calY + 42, 'SEARCH CUTOFF', { size: 8.5, fill: 'var(--copper)' })}
${[...datedByDay.entries()].map(([iso, items]) => { const x = calX(new Date(`${iso}T00:00:00Z`).getTime() + 43200000); return items.map((w, j) => { const y = calY - 22 - j * 30; return `<line x1="${r1(x)}" y1="${calY}" x2="${r1(x)}" y2="${y + 5}" stroke="var(--ink-7)" stroke-width="1"/>${watchLink(w, `<circle cx="${r1(x)}" cy="${y}" r="5" fill="var(--surface-page)" stroke="var(--ink-4)" stroke-width="1.1"/>`)}${monoText(x, y - 12, w.n, { size: 9, anchor: 'middle', fill: 'var(--ink-3)' })}`; }).join(''); }).join('')}
${monoText(50, 30, `${dated.length} DATED TRIGGERS`, { size: 9 })}
<circle cx="${undatedC[0]}" cy="${undatedC[1]}" r="${undatedR}" fill="none" stroke="var(--ink-7)" stroke-width=".75" stroke-dasharray="1.5 3.5"/>
<circle cx="${undatedC[0]}" cy="${undatedC[1]}" r="1.6" fill="var(--ink-5)"/>
${undated.map((w, i) => { const a = -90 + i * 360 / undated.length; const [x, y] = polar(undatedC[0], undatedC[1], undatedR, a); const [lx, ly] = polar(undatedC[0], undatedC[1], undatedR + 16, a); return `${watchLink(w, `<circle cx="${r1(x)}" cy="${r1(y)}" r="5" fill="var(--surface-page)" stroke="var(--ink-5)" stroke-width="1" stroke-dasharray="1.6 1.6"/>`)}${monoText(lx, ly + 3, w.n, { size: 9, anchor: 'middle', fill: 'var(--ink-3)' })}`; }).join('')}
${monoText(undatedC[0], 30, `${undated.length} UNDATED`, { size: 9, anchor: 'middle' })}
${monoText(undatedC[0], 218, 'WAITING ON THE NEXT DISCLOSURE', { size: 8.5, anchor: 'middle' })}
</svg>`;
  const calendarLead = `${capFirst(words(dated.length))} carry a date, the last of them ${words(calDays - 1)} days after the ${dayMonth(new Date(calStart))} search cutoff. The other ${words(undated.length)} wait on a disclosure nobody has scheduled.`;
  const calendar = `<figure class="figure-block full" id="${FIGURE_IDS.calendar}"><div class="fig-body scroll-x" tabindex="0" role="region" aria-label="Verification calendar, scrolls sideways on narrow screens">${calendarSvg}</div>
    <figcaption><span class="mono sm fig-no">Fig. ${fig('calendar')} — The verification calendar</span>Dated triggers on a day axis from the search cutoff; undated triggers held on their own orbit. Numbers match the cards below — select one to jump to it. The calendar shows what was due as of the ${dayMonth(new Date(calStart))} cutoff; the retrospective follow-ups say what was found later.</figcaption>
  </figure>`;

  /* ---- Source hierarchy: all assessed sources on three orbits by tier. ---- */
  const HIER_RADIUS = { 1: 78, 2: 132, 3: 186 }, hierC = 220, hierWedge = 34;
  const hierarchySvg = `<svg viewBox="0 0 440 440" width="100%" role="group" aria-labelledby="figHie-t figHie-d">
<title id="figHie-t">${data.sources.length} assessed sources by distance from the claim</title>
<desc id="figHie-d">${[1, 2, 3].map((t, i) => `${TIER[t].name}: ${tierCounts[i]} sources.`).join(' ')} Tiers are read from each source's recorded type.</desc>
${[1, 2, 3].map(t => `<circle cx="${hierC}" cy="${hierC}" r="${HIER_RADIUS[t]}" fill="none" stroke="var(--ink-7)" stroke-width=".75"/>`).join('')}
<circle cx="${hierC}" cy="${hierC}" r="2.4" fill="var(--ink-3)"/>
${monoText(hierC, hierC + 18, 'THE CLAIM', { size: 8, anchor: 'middle' })}
${[1, 2, 3].map(t => { const members = data.sources.filter(s => tierOf(s) === t); return members.map((s, j) => { const [x, y] = polar(hierC, hierC, HIER_RADIUS[t], -90 + hierWedge / 2 + (360 - hierWedge) * (j + .5) / members.length); return `<a class="pt" href="#src-${esc(s.source_id)}"><title>${esc(`${s.source_id} — ${s.publisher}: ${s.document_title}`)}</title><circle cx="${r1(x)}" cy="${r1(y)}" r="3" fill="${t === 1 ? 'var(--ink-3)' : 'none'}" stroke="var(--ink-5)" stroke-width="${t === 1 ? 0 : 1}"${t === 3 ? ' stroke-dasharray="1.6 1.6"' : ''}/></a>`; }).join(''); }).join('')}
${[1, 2, 3].map((t, i) => ringLabel(hierC, hierC - HIER_RADIUS[t], `${TIER[t].name.toUpperCase()} · ${tierCounts[i]}`)).join('')}
</svg>`;
  const hierarchy = `<figure class="figure-block top" id="${FIGURE_IDS.hierarchy}"><div class="fig-body">${hierarchySvg}</div>
    <figcaption><span class="mono sm fig-no">Fig. ${fig('hierarchy')} — The source hierarchy</span>All ${data.sources.length} assessed sources, by how directly each can speak to a claim. ${tierCounts[0]} are operative records — the instrument itself. ${tierCounts[1]} are an authority or company speaking about itself. ${tierCounts[2]} are reporting. Tiers are read from the register’s own source-type field; select a point to open its row.</figcaption>
  </figure>`;

  return { orrery, ground, groundLead, corridor, corridorLead, field, fieldLead, calendar, calendarLead, hierarchy, tierCounts, inBeam, pastGate };
}

/**
 * PR #3's hero readout: the original window's four headline numbers, each
 * computed. Placed under the TL;DR, labelled as the original window, so it
 * reads as the verified-record baseline rather than a repeat of the bullets.
 */
export function heroReadout({ records, rungRows, coverageShare, periodLabel, esc }) {
  const published = rungRows.find(r => r.key === 'published'), operating = rungRows.find(r => r.key === 'operating');
  const dominant = r => ['High', 'Medium', 'Low'].find(c => r.byConfidence[c] === r.total);
  const rows = [
    [String(records.length), `verified records, ${esc(periodLabel)}`],
    [String(published.total), `published rules — ${dominant(published) ? `all ${dominant(published).toLowerCase()} confidence` : `${published.byConfidence.High} high confidence`}`],
    [String(operating.total), `claims that something is running — ${operating.byConfidence.High === 0 ? 'none high confidence' : `${operating.byConfidence.High} high confidence`}`],
    [`${coverageShare.toFixed(2)}%`, 'of the observed window was actually watched'],
  ];
  return `<aside class="hero-readout" aria-label="The record at a glance"><p class="mono sm readout-head">Original verified window at a glance</p>${rows.map(([value, text]) => `<div class="readout-row"><b>${value}</b><span>${text}</span></div>`).join('')}</aside>`;
}

export const FIGURES_CSS = `.hero-readout{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));column-gap:var(--space-4);margin:var(--space-4) 0 0;padding-top:var(--space-2);border-top:1px solid var(--rule-structural)}
.hero-readout .readout-head{grid-column:1/-1;margin:0 0 var(--space-2)}
.readout-row{min-width:0;padding:var(--space-2) 0;border-top:1px solid var(--rule-hairline)}
.readout-row b{display:block;font-family:var(--font-display);font-weight:400;font-size:30px;line-height:1.1;color:var(--text-display)}
.readout-row span{display:block;margin-top:var(--space-1);font-size:14px;line-height:1.4;color:var(--text-support)}
@media(max-width:640px){.hero-readout{grid-template-columns:repeat(2,minmax(0,1fr))}}
/* explanatory figures (orrery, grounding, corridor, field of view, calendar, hierarchy) */
.content h3.sub{margin-top:var(--gap-section)}
.fig-body{min-width:0;max-width:100%}
.scroll-x{min-width:0;max-width:100%;overflow-x:auto;overscroll-behavior-x:contain}
.scroll-x:focus-visible{outline:2px solid var(--copper);outline-offset:2px}
.figure-block figcaption p{font-size:inherit;line-height:inherit;margin:0 0 var(--space-2)}
.figure-block.top .fig-body>svg{width:100%;max-width:620px;margin:0 auto}
.pt{cursor:pointer}
.pt circle{transition:transform var(--dur-hover) var(--ease-standard);transform-box:fill-box;transform-origin:center}
.pt:hover circle,.pt:focus-visible circle{transform:scale(1.7)}
.pt:focus-visible{outline:none}
.pt:focus-visible circle{stroke:var(--copper);stroke-width:1.4}
.figure-block .orrery{display:block;margin:0 auto;max-width:640px}
.drift{transform-origin:320px 320px;animation:drift 180s linear infinite}
@keyframes drift{to{transform:rotate(360deg)}}
.orb-pt{transition:opacity var(--dur-hover) var(--ease-standard)}
.orrery.is-focus .orb-pt{opacity:.14}
.orrery.is-focus .orb-pt.on{opacity:1}
.orb-key{list-style:none;margin:var(--space-3) 0;padding:0;border-top:1px solid var(--rule-hairline);display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:var(--space-4)}
.orb-key button{display:grid;grid-template-columns:26px minmax(0,1fr) auto;gap:var(--space-2);align-items:baseline;width:100%;padding:6px 0;background:none;border:0;border-bottom:1px solid var(--rule-hairline);font:inherit;color:var(--text-support);text-align:left;cursor:pointer;transition:color var(--dur-hover) var(--ease-standard)}
.orb-key .k{font-size:14px;line-height:1.35}
.orb-key button:hover,.orb-key button:focus-visible,.orb-key button[aria-pressed=true]{color:var(--text-display)}
.orb-key button[aria-pressed=true] .mono:first-child{color:var(--copper)}
.orb-readout{min-height:5.4em;margin:0;padding-top:var(--space-2);border-top:1px solid var(--rule-structural)}
.orb-readout .mono{display:block;margin-bottom:var(--space-1)}
.orb-readout .t{display:block;font-size:16px;line-height:1.4;color:var(--text-display)}
.ground-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:var(--space-4) var(--space-3)}
.ground-panel{min-width:0;border-top:1px solid var(--rule-hairline);padding-top:var(--space-2)}
.ground-panel svg{display:block;max-width:210px;margin:0 auto var(--space-2)}
.ground-panel .mono{margin:0}
.content .ground-panel p.ground-stat{margin:var(--space-1) 0 0;font-size:15px;line-height:1.4;color:var(--text-support)}
.ground-key{list-style:none;margin:var(--space-3) 0 0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-2) var(--space-4)}
.ground-key li{display:grid;grid-template-columns:26px minmax(0,1fr);gap:var(--space-2);align-items:start}
.ground-key strong{font-weight:500;color:var(--text-display)}
@media(max-width:760px){
.ground-grid{grid-template-columns:repeat(3,minmax(0,1fr))}
.figure-block .scroll-x>svg{max-width:none;width:760px}
}
@media(max-width:640px){
.orb-key{grid-template-columns:minmax(0,1fr)}
.ground-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
.ground-key{grid-template-columns:minmax(0,1fr)}
}
@media print{.drift{animation:none}.figure-block .scroll-x>svg{width:100%}}
`;

/* Orrery readout and hover preview. Selecting a domain in the key filters the
   evidence ledger; that state belongs to the reader workspace (state.category),
   which also marks the orrery, so this script only previews on hover/focus and
   writes the readout. Rung and confidence are shown by their display names. */
export function figuresJs(RUNGS) {
  const names = JSON.stringify(Object.fromEntries(RUNGS.map(r => [r.key, r.name])));
  return `(function(){
var orrery=document.querySelector('.orrery'),readout=document.getElementById('orb-readout');if(!orrery||!readout)return;
var RUNG_NAME=${names},initial=readout.innerHTML,keys=[].slice.call(document.querySelectorAll('[data-orb-category]'));
function pressed(){var on=keys.filter(function(k){return k.getAttribute('aria-pressed')==='true';})[0];return on?on.dataset.orbCategory:'all';}
function highlight(cat){orrery.classList.toggle('is-focus',cat!=='all');[].slice.call(orrery.querySelectorAll('.orb-pt')).forEach(function(p){p.classList.toggle('on',p.dataset.category===cat);});}
keys.forEach(function(b){['mouseenter','focus'].forEach(function(ev){b.addEventListener(ev,function(){highlight(b.dataset.orbCategory);});});['mouseleave','blur'].forEach(function(ev){b.addEventListener(ev,function(){highlight(pressed());});});});
function label(v){return v?v.charAt(0).toUpperCase()+v.slice(1):'';}
function show(point){var card=document.getElementById(point.getAttribute('href').slice(1));if(!card)return;var key=document.querySelector('[data-orb-category="'+card.dataset.category+'"] .k');var head=card.querySelector('h3');readout.textContent='';var m=document.createElement('span');m.className='mono sm';m.textContent=[RUNG_NAME[card.dataset.rung]||'',label(card.dataset.confidence)+' confidence',key?key.textContent:''].filter(Boolean).join(' · ');var t=document.createElement('span');t.className='t';t.textContent=head?head.textContent:'';readout.appendChild(m);readout.appendChild(t);}
[].slice.call(orrery.querySelectorAll('.pt')).forEach(function(p){['mouseenter','focus'].forEach(function(ev){p.addEventListener(ev,function(){show(p);});});});
orrery.addEventListener('mouseleave',function(){readout.innerHTML=initial;});
})();`;
}

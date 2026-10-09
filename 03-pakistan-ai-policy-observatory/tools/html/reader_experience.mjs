// SPDX-License-Identifier: MIT
// A short reading route and record-linked figures over the unchanged research.
import { esc, formatDate, slugify } from './format.mjs';

export const DESTINATIONS = [
  ['register', 'Register', 'sec-paper'], ['implementation', 'Implementation', 'sec-5'],
  ['updates', 'Updates', 'sec-since'], ['punjab', 'Punjab', 'sec-punjab'],
  ['methods', 'Sources & method', 'sec-10'],
];
export const STORY_COPY = [
  { id: 'paper', title: 'Policy on paper', body: 'The register holds 51 instruments. Their recorded legal status describes the paper, not whether institutions have delivered it.', target: 'sec-paper', destination: 'register' },
  { id: 'operation', title: 'Claims of operation', body: 'Six original-window records claim something is operating. None of those six has high-confidence support. A launch is not independent evidence of delivery.', target: 'sec-5', destination: 'implementation' },
  { id: 'updates', title: 'Since September', body: 'Sixteen events were collected after the fact. Nine have low-confidence evidence. These records extend the story, not the original monitoring coverage.', target: 'sec-since', destination: 'updates' },
  { id: 'promises', title: 'Punjab’s promises', body: 'Seven milestones were reported. One is partly evidenced; six are not evidenced. October’s promised month was still open at the cutoff.', target: 'sec-punjab', destination: 'punjab' },
  { id: 'unknown', title: 'Where the evidence stops', body: 'Five watch items have no evidenced outcome. Two have partial evidence; one target changed. Missing evidence does not establish failure.', target: 'sec-since-watch', destination: 'updates' },
];
const mono = 'font-family="IBM Plex Mono,monospace"';
const text = (x, y, value, size = 12, extra = '') => `<text x="${x}" y="${y}" ${mono} font-size="${size}" fill="var(--ink-3)" ${extra}>${esc(value)}</text>`;
const circle = (confidence, x, y, radius = 5) => `<circle cx="${x}" cy="${y}" r="${radius}" fill="${confidence === 'High' ? 'var(--ink-3)' : 'var(--surface-page)'}" stroke="var(--ink-3)" stroke-width="1.3"${confidence === 'Low' ? ' stroke-dasharray="2 2"' : ''}/>`;
const point = (id, title, mark, attrs = '') => `<a href="#${esc(id)}" class="reader-point" ${attrs}><title>${esc(title)}</title>${mark}</a>`;
const svg = (id, title, desc, body, height = 330) => `<svg viewBox="0 0 660 ${height}" role="group" aria-labelledby="${id}-title ${id}-desc"><title id="${id}-title">${esc(title)}</title><desc id="${id}-desc">${esc(desc)}</desc>${body}</svg>`;
const short = (value) => value.replace(/_/g, ' ').toLowerCase().replace(/^./, x => x.toUpperCase());
const cap = (n) => String(n).padStart(2, '0');

/** Counts use memberships for the register, and disjoint rows for evidence. */
export function registerCells(register) {
  const domains = [...new Set(register.flatMap(r => r.domains))];
  const statuses = ['In force', 'Amended', 'Draft', 'Proposed', 'Lapsed', 'Repealed', 'Unverified'].filter(s => register.some(r => r.status === s));
  return { domains, statuses, rows: domains.map(domain => ({ domain, cells: statuses.map(status => ({ status, ids: register.filter(r => r.domains.includes(domain) && r.status === status).map(r => r.id) })) })) };
}
export function evidenceCells(records) {
  const categories = [...new Set(records.map(r => r.category))].sort();
  return categories.map(category => ({ category, cells: ['High','Medium','Low'].map(confidence => ({ confidence, records: records.filter(r => r.category === category && r.confidence === confidence) })) }));
}
export function storyFigures({ living, records, rungRows }) {
  const instruments = living.register;
  const paper = svg('story-paper-art', 'Fifty-one instruments, historical verification', 'Each point is one imported instrument: 42 were verified upstream and nine were unverified. Verification dates are historical, not October legal-status checks.',
    text(26, 32, '51 INSTRUMENTS · JULY STATUS SNAPSHOT') + instruments.map((r, i) => point(`reg-${r.id}`, `${r.title}; ${r.verification}; checked ${r.last_verified}`, circle(r.verification === 'Unverified' ? 'Low' : 'High', 42 + (i % 13) * 47, 75 + Math.floor(i / 13) * 48, 8), `data-story-mark="paper" data-highlight="${r.verification === 'Unverified' ? 'unverified' : 'verified'}"`)).join('') + text(26, 288, '42 VERIFIED UPSTREAM', 12) + text(350, 288, '9 UNVERIFIED', 12));
  const operation = svg('story-operation-art', 'Fifty-two original-window records by lifecycle reading', 'One point per record. Six reported-running records, none high confidence. The lifecycle placement is an editorial rule applied to stated status, not an implementation score.', rungRows.map((r, row) => {
    const y = 45 + row * 53;
    return text(8, y + 4, r.name, 12) + `<line x1="176" y1="${y}" x2="640" y2="${y}" stroke="var(--ink-7)"/>` + r.members.map((m, i) => point(`rec-${m.event_id}`, `${m.normalized_event_title}; ${m.confidence}; ${r.name}`, circle(m.confidence, 189 + i * 13.5, y, 4.8), `data-story-mark="operation" data-highlight="${r.key}"`)).join('');
  }).join('') + text(8, 320, 'FILLED HIGH · HOLLOW MEDIUM · DASHED LOW', 11), 342);
  const updates = eventTimeline(living.backfill.events, 'story-updates-art', {from: living.backfill.window.from, to: living.backfill.window.to, story: true});
  const promises = promiseBoard(living.punjab.promises, living.asOf, 'story-promises-art', true);
  const followups = living.backfill.watchlist_followups;
  const outcomes = ['Partly evidenced', 'No outcome evidenced as of 2026-10-09', 'Target superseded'];
  const names = ['Partial evidence', 'No outcome evidenced', 'Target changed'];
  const unknown = svg('story-unknown-art', 'Eight watchlist follow-ups, outcomes found by the cutoff', 'Two partly evidenced, five without an evidenced outcome, one target superseded. These are results of source review, not findings of non-delivery.', outcomes.map((status, row) => {
    const y = 70 + row * 80;
    return text(20, y - 22, names[row], 14) + followups.filter(f => f.status === status).map((f, i) => point(`followup-${f.watch_id}`, `${f.watch_id}: ${f.topic}; ${f.status}`, circle(row === 0 ? 'Medium' : 'Low', 42 + i * 116, y + 7, 12) + text(42 + i * 116, y + 37, f.watch_id, 11, 'text-anchor="middle"'))).join('');
  }).join(''), 328);
  return {paper, operation, updates, promises, unknown};
}

/** Precise dates are points; month-only events are spans on a separate lane. */
export function eventTimeline(events, id, { from, to, story = false } = {}) {
  const dated = events.filter(e => e.date_precision === 'day');
  const bands = events.filter(e => e.date_precision !== 'day');
  const first = from || events.map(e => e.date).sort()[0];
  const last = to || events.map(e => e.date).sort().at(-1);
  const a = Date.parse(`${first}T00:00:00Z`), span = Math.max(1, Date.parse(`${last}T00:00:00Z`) - a);
  const x = date => 30 + Math.max(0, Math.min(1, (Date.parse(`${date}T00:00:00Z`) - a) / span)) * 600;
  const seen = new Map();
  const marks = dated.map(e => {
    const stack = seen.get(e.date) || 0; seen.set(e.date, stack + 1);
    const cx = x(e.date), cy = 115 - stack * 23;
    return point(e.id, `${e.id} · ${formatDate(e.date, 'day')} · ${e.title} · ${e.confidence}`, `<circle cx="${cx}" cy="${cy}" r="11" fill="transparent"/>${circle(e.confidence, cx, cy, 6)}`, `data-story-mark="updates" data-highlight="${e.confidence.toLowerCase()}"`);
  }).join('');
  const monthBands = bands.map((e, i) => {
    const y = 201 + i * 37;
    const end = new Date(Date.UTC(Number(e.date.slice(0, 4)), Number(e.date.slice(5, 7)), 0)).toISOString().slice(0, 10);
    return point(e.id, `${e.id} · ${formatDate(e.date, e.date_precision)}; day not established · ${e.title}`, `<line x1="${x(e.date)}" x2="${x(end)}" y1="${y}" y2="${y}" stroke="var(--ink-4)" stroke-width="2" stroke-dasharray="4 4"/>${text(35, y - 8, `${e.id} · ${formatDate(e.date, e.date_precision)} · day unknown`, 10)}`, `data-story-mark="updates" data-highlight="${e.confidence.toLowerCase()}"`);
  }).join('');
  return svg(id, 'Reported event dates — select a mark to inspect its record', `${dated.length} day-dated records and ${bands.length} month-precision records, ${first} to ${last}. The axis does not measure monitoring coverage.`, `${text(30, 23, `${events.length} RETROSPECTIVE EVENTS`, 12)}<line x1="30" x2="630" y1="145" y2="145" stroke="var(--ink-5)"/>${marks}${text(30, 168, formatDate(first, 'day'), 10)}${text(630, 168, formatDate(last, 'day'), 10, 'text-anchor="end"')}${monthBands}`, bands.length ? 225 + bands.length * 37 : 210);
}
export function promiseBoard(promises, asOf, id, story = false) {
  const height = 45 + promises.length * 42;
  return svg(id, 'Reported Punjab roadmap milestones and evidence found', 'Seven reported promises: one partly evidenced, six not evidenced as of 9 October 2026. October remains open. Select a milestone for its attributed promise and evidence.', promises.map((p, i) => {
    const y = 25 + i * 42;
    const open = p.promised_date.slice(0, 7) === asOf.slice(0, 7);
    const partial = p.status === 'Partly evidenced';
    return point(p.id, `${p.id} · ${p.promise} · ${p.status}${open ? '; due month still open' : ''}`, `<rect x="0" y="${y - 17}" width="660" height="39" fill="transparent"/>${text(9, y, `${p.id} · ${formatDate(p.promised_date, p.promised_date_precision).replace(' 2026', '')}`, 12)}<line x1="190" x2="650" y1="${y + 4}" y2="${y + 4}" stroke="var(--ink-7)"/>${circle(partial ? 'Medium' : 'Low', 208, y - 3, 5)}${text(226, y, partial ? 'PARTLY EVIDENCED' : 'NOT EVIDENCED', 11)}${open ? text(460, y, 'MONTH OPEN', 10) : ''}`, `data-promise-point="${p.id}"`);
  }).join(''), height);
}
const sceneControls = scene => {
  if (scene.id === 'paper') return '<div class="story-switch" role="group" aria-label="Emphasize instruments"><button type="button" data-story-emphasis="all" data-scene="paper" aria-pressed="true">All 51</button><button type="button" data-story-emphasis="unverified" data-scene="paper" aria-pressed="false">9 unverified</button></div>';
  if (scene.id === 'operation') return '<div class="story-switch" role="group" aria-label="Emphasize lifecycle"><button type="button" data-story-emphasis="all" data-scene="operation" aria-pressed="true">All 52</button><button type="button" data-story-emphasis="operating" data-scene="operation" aria-pressed="false">6 running claims</button></div>';
  if (scene.id === 'updates') return '<div class="story-switch" role="group" aria-label="Emphasize backfill confidence"><button type="button" data-story-emphasis="all" data-scene="updates" aria-pressed="true">All 16</button><button type="button" data-story-emphasis="low" data-scene="updates" aria-pressed="false">9 low confidence</button></div>';
  return '<p class="mono sm story-instruction">Select a mark to read its evidence →</p>';
};
export function readerEntrance(ctx) {
  const figures = storyFigures(ctx);
  const captions = {
    paper: 'Each point is one instrument. Solid: verified upstream; dashed: unverified. Status last checked 25 July 2026; current availability and legal status are not established here.',
    operation: 'Each point is one original-window record, 18 Aug–3 Sep. Fill encodes confidence; rows use the disclosed lifecycle rule. No correspondence to the 51 instruments is implied.',
    updates: 'Retrospective backfill, 3 Sep–9 Oct. Filled high, hollow medium, dashed low. Month-only dates occupy spans clipped to this axis. Unequal collection coverage prevents event-rate comparisons.',
    promises: 'Reported milestone months, not observed completion dates. Status is evidence found by 9 October; absence is not proof of non-delivery. Sources are press and state media.',
    unknown: 'Eight original watch items followed up to 9 October. A changed target and a missing outcome are different findings. Select a mark for the source review.',
  };
  return `<header class="hero reader-hero"><p class="mono sm">Entry III · Pakistan AI Policy Observatory</p><p class="masthead mono sm">Living edition · last updated 9 October 2026</p><h1>On paper, and what runs.</h1><p class="reader-deck">Pakistan’s AI and technology policy, read against the evidence of delivery.</p><div class="tldr"><span class="mono sm">TL;DR · 30 seconds</span><ul>
<li>The register contains 51 instruments; nine remain unverified. Legal status was last checked upstream in July.</li>
<li>Six of 52 original-window records claim something is operating. None of those six has high-confidence support.</li>
<li>The retrospective update adds 16 events; nine have low-confidence evidence.</li>
<li>Of seven Punjab promises, six are not evidenced and one partly evidenced as of 9 October. Missing evidence does not establish non-delivery.</li>
</ul></div><p class="reader-scope">Original verified window: 18 Aug–3 Sep · Retrospective update: 3 Sep–9 Oct · Office downloads remain frozen.</p></header>
<div class="reader-tabs reader-js-only" role="tablist" aria-label="Reading depth"><button id="story-tab" role="tab" type="button" aria-controls="story-panel" aria-selected="true">The story <span>3 minutes</span></button><button id="research-tab" role="tab" type="button" aria-controls="research-panel" aria-selected="false" tabindex="-1">Research and sources <span>Explore the record</span></button></div>
<section id="story-panel" role="tabpanel" aria-labelledby="story-tab" class="reader-story"><div class="story-route reader-js-only"><span class="mono sm" id="reader-progress" aria-live="polite">01 / 05</span><nav aria-label="Story chapters">${STORY_COPY.map((s,i) => `<button type="button" data-story-index="${i}" aria-current="${i === 0 ? 'step' : 'false'}">${cap(i+1)} <span>${esc(s.title)}</span></button>`).join('')}</nav></div>
${STORY_COPY.map((s,i) => `<article class="reader-scene" id="story-${s.id}" data-scene-index="${i}"><div class="scene-copy"><p class="mono sm scene-number">${cap(i+1)} / 05</p><h2 tabindex="-1">${esc(s.title)}</h2><p class="scene-body">${esc(s.body)}</p>${sceneControls(s)}<a class="reader-detail" href="#${s.target}" data-story-detail="${s.id}">Inspect these records →</a>${s.id === 'unknown' ? '<a class="reader-detail" href="#student-guide">Sources, limits and files →</a>' : ''}</div><figure class="scene-figure"><div class="reader-svg">${figures[s.id]}</div><figcaption>${captions[s.id]}</figcaption></figure></article>`).join('')}
<div class="reader-story-footer reader-js-only"><button type="button" id="story-prev" disabled>← Previous</button><span class="mono sm" id="story-completion">Policy → evidence → limits</span><button type="button" id="story-next">Next →</button></div><p class="skip" id="reader-announce" aria-live="polite" aria-atomic="true"></p></section>`;
}
function workspaceHeader() {
  return `<header class="workspace-header"><div><p class="mono sm">Research and sources</p><h2>Inspect the record.</h2><p>Choose a question. Figures select records; each record keeps its sources and limits.</p></div><button class="reader-return reader-js-only" type="button">← Back to the story</button></header><nav class="workspace-nav reader-js-only" aria-label="Evidence destinations">${DESTINATIONS.map(([key, label, target]) => `<a href="#${target}" data-destination="${key}">${esc(label)}</a>`).join('')}</nav><div class="workspace-mobile reader-js-only"><label for="workspace-select">Explore</label><select id="workspace-select">${DESTINATIONS.map(([key,label]) => `<option value="${key}">${esc(label)}</option>`).join('')}</select><button type="button" class="reader-return">← Story</button></div><p class="workspace-location mono sm reader-js-only" id="workspace-location" aria-live="polite">Register · 51 instruments · historical status</p>`;
}
export function registerMatrix(register) {
  const {statuses, rows} = registerCells(register);
  const total = rows.reduce((n,r) => n + r.cells.reduce((m,c) => m+c.ids.length, 0), 0);
  return `<figure class="reader-matrix" id="register-matrix"><div class="matrix-scroll"><table><caption>Instrument register · domain × recorded status</caption><thead><tr><th scope="col">Domain</th>${statuses.map(s => `<th scope="col">${esc(s)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr><th scope="row">${esc(r.domain)}</th>${r.cells.map(c=>`<td>${c.ids.length ? `<a href="#sec-paper" data-register-domain="${slugify(r.domain)}" data-register-status="${slugify(c.status)}" aria-label="${esc(r.domain)}, ${esc(c.status)}: ${c.ids.length} instruments"><svg viewBox="0 0 42 18" aria-hidden="true">${c.ids.slice(0,9).map((_,i)=>circle(c.status === 'Unverified' ? 'Low' : 'High',4+i*4,9,1.6)).join('')}</svg><b>${c.ids.length}</b></a>` : '<span class="matrix-zero" aria-label="0 instruments">—</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div><figcaption>${register.length} instruments, ${total} domain memberships: one instrument may occur in several rows. Select a non-empty cell to filter the register. Historical legal status is separate from implementation.</figcaption></figure>`;
}
export function evidenceMatrix(records) {
  return `<figure class="reader-matrix" id="evidence-matrix"><div class="matrix-scroll"><table><caption>Original evidence · category × confidence</caption><thead><tr><th scope="col">Category</th><th scope="col">High</th><th scope="col">Medium</th><th scope="col">Low</th></tr></thead><tbody>${evidenceCells(records).map(r=>`<tr><th scope="row">${esc(short(r.category))}</th>${r.cells.map(c=>`<td><a href="#sec-5" data-evidence-category="${r.category.toLowerCase().replace(/_/g,'-')}" data-evidence-confidence="${c.confidence.toLowerCase()}" data-matrix-all="${c.records.length}" data-matrix-event="${c.records.filter(x=>x.recordType==='Event').length}" data-matrix-baseline="${c.records.filter(x=>x.recordType==='Baseline').length}" aria-label="${esc(short(r.category))}, ${c.confidence}: ${c.records.length} records"><svg viewBox="0 0 80 18" aria-hidden="true">${c.records.map((x,i)=>`<g data-dot-type="${x.recordType.toLowerCase()}">${circle(c.confidence,5+i*8,9,2.4)}</g>`).join('')}</svg><b data-matrix-count>${c.records.length}</b></a></td>`).join('')}</tr>`).join('')}</tbody></table></div><figcaption>36 events and 16 baselines, 18 Aug–3 Sep. The type control below changes the population shown in this matrix. Select a cell to inspect its records. Confidence belongs to the narrow claim, not its eventual impact.</figcaption></figure>`;
}

/** Date text is only plotted as a day when the source field is exactly ISO. */
export function originalTimeline(records) {
  const start='2026-08-18',end='2026-09-03';
  const dated=records.filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.event_date)&&r.event_date>=start&&r.event_date<=end);
  const other=records.filter(r=>!dated.includes(r));
  const x=date=>30+(Date.parse(date)-Date.parse(start))/(Date.parse(end)-Date.parse(start))*600;
  const stacks=new Map();
  const marks=dated.map(r=>{const i=stacks.get(r.event_date)||0;stacks.set(r.event_date,i+1);return point('rec-'+r.event_id,r.normalized_event_title+' · '+r.event_date+' · '+r.confidence,circle(r.confidence,x(r.event_date),130-i*17,5));}).join('');
  const chart=svg('workspace-original','Original window: explicit day dates only',dated.length+' records have an unambiguous day in the window. '+other.length+' records retain carry-in or ambiguous source date text below.',text(30,22,'ORIGINAL WINDOW · 52 RECORDS',12)+'<line x1="30" x2="630" y1="157" y2="157" stroke="var(--ink-5)"/>'+marks+text(30,182,'18 AUGUST',10)+text(630,182,'3 SEPTEMBER',10,'text-anchor="end"'),205);
  return '<details class="reader-date-detail"><summary>Explore original event dates and observation limits</summary><figure class="reader-timeline reader-svg">'+chart+'<figcaption>'+dated.length+' exact day dates inside 18 Aug–3 Sep. '+other.length+' carry-in or ambiguous dates stay in the text list below. Counts are records, not activity rates; only 14 briefing units were observed. Filled high, hollow medium, dashed low confidence.</figcaption></figure><details><summary>Carry-in and ambiguous date records ('+other.length+')</summary><ul class="date-records">'+other.map(r=>'<li><a href="#rec-'+esc(r.event_id)+'">'+esc(r.normalized_event_title)+'</a><span>'+esc(r.event_date)+'</span></li>').join('')+'</ul></details></details>';
}
const ACCESS_LABELS={healthy:'Reachable',allowlisted_waf:'Access restricted',hard_broken:'HTTP 404 / 410',http_error:'Other HTTP errors',transient_network:'Transient network'};
export function sourceAccess(audit) {
  if(!audit?.results)throw new Error('Reader workspace requires the dated living link audit');
  const target=ref=>ref.record_id==='actor'?'punjab-actor':ref.dataset==='register/policies.json'?'reg-'+ref.record_id:ref.record_id.startsWith('W')?'followup-'+ref.record_id:ref.record_id;
  return '<aside class="reader-access" id="source-access"><h3>Can the cited page be reached?</h3><p>The 9 October 2026 audit checked 152 unique URLs in the imported register and retrospective lanes. This is source access, separate from claim verification or current legal status. The original 111-source register follows below.</p><div class="access-controls reader-js-only" role="group" aria-label="Filter living source access"><button type="button" data-access-filter="all" aria-pressed="true">All 152</button>'+Object.entries(ACCESS_LABELS).map(([key,label])=>'<button type="button" data-access-filter="'+key+'" aria-pressed="false">'+label+' · '+audit.summary[key]+'</button>').join('')+'</div><p id="access-results" class="mono sm" aria-live="polite"></p><div class="access-rows">'+audit.results.map((r,i)=>'<article class="access-row" id="access-'+(i+1)+'" data-access-category="'+esc(r.category)+'"><p><span class="mono sm">'+esc(ACCESS_LABELS[r.category])+'</span> '+esc(r.document_title)+'</p><details><summary>URL, response and affected records</summary><p><a href="'+esc(r.url)+'" target="_blank" rel="noopener noreferrer">'+esc(r.url)+'</a></p><p>'+esc(r.reason)+'</p><p class="source-links">'+[...new Set(r.references.map(target))].map(id=>'<a href="#'+esc(id)+'">'+esc(id.replace(/^reg-/,''))+'</a>').join('')+'</p></details></article>').join('')+'</div>'+pager('access')+'<p class="mono sm">Full dated audit: <a href="./intermediate/living_link_health_2026-10-09.json">JSON</a> · <a href="./intermediate/living_link_health_2026-10-09.md">Report</a>. No live request is made by this page.</p></aside>';
}

const pager = (key) => `<div class="reader-pager reader-js-only" data-pager="${key}"><button type="button" data-page-step="-1" aria-label="Previous ${key} results">← Previous</button><span class="mono sm" data-page-label aria-live="polite"></span><button type="button" data-page-step="1" aria-label="Next ${key} results">Next →</button></div>`;
const sectionDestination = {'sec-paper':'register','sec-1':'implementation','sec-2':'implementation','sec-3':'implementation','sec-4':'implementation','sec-5':'implementation','sec-6':'updates','sec-since':'updates','sec-punjab':'punjab','sec-7':'methods','sec-8':'methods','sec-9':'methods','sec-10':'methods','student-guide':'methods','reading-guide':'methods'};
function takeSection(html, id) {
  const re = new RegExp(`<section\\b[^>]*\\bid="${id}"[^>]*>[\\s\\S]*?</section>`);
  const match = html.match(re); if (!match) throw new Error(`Reader layer missing ${id}`);
  return { section: match[0], html: html.replace(match[0], '') };
}
/** Enhance presentation only; original data and every durable anchor are retained. */
export function enhanceReaderHtml(html, ctx, { css, js }) {
  const originalIds = [...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  let student, guide;
  ({section: student, html} = takeSection(html, 'student-guide'));
  ({section: guide, html} = takeSection(html, 'reading-guide'));
  html = html.replace(/<header class="hero">[\s\S]*?<\/header>\s*<div class="tldr">[\s\S]*?<\/div>/, '');
  // Keep the original argument and explanatory figures in a deliberate deep-read disclosure.
  const narrative = [];
  for (const id of ['sec-1','sec-2','sec-3','sec-4']) {
    const taken = takeSection(html, id); html = taken.html; narrative.push(taken.section);
  }
  html = html.replace('<section id="sec-6">', `<details class="reader-context" data-reader-destination="implementation"><summary>Read the original findings, lifecycle interpretation and coverage</summary>${narrative.join('\n')}</details>\n<section id="sec-6">`);
  html = html.replace('<section id="sec-7">', `${guide}${student}<section id="sec-7">`);
  html = html.replace('<div class="frame">', `${readerEntrance(ctx)}<section id="research-panel" role="tabpanel" aria-labelledby="research-tab">${workspaceHeader()}<div class="frame">`);
  html = html.replace('<div class="colophon">', '</section><div class="colophon">');
  // Four original part headings are redundant with the workspace navigation, but remain for no-JS readers.
  let partIndex=0;
  html = html.replace(/<div class="part-mark">/g, () => `<div class="part-mark" data-reader-destination="${['register','implementation','updates','methods'][partIndex++]}">`);
  html = html.replace(/<section\b([^>]*\bid="([^"]+)"[^>]*)>/g, (full, attrs, id) => sectionDestination[id] ? `<section${attrs} data-reader-destination="${sectionDestination[id]}">` : full);
  html = html.replace('<div class="actor">','<div class="actor" id="punjab-actor">');
  html = html.replace('<section class="wide">', '<section class="wide" id="sec-briefings" data-reader-destination="methods">').replace('<section class="closing">','<section class="closing" data-reader-destination="methods">');
  // Keep explanatory paragraphs inspectable in their own dossiers while rows stay scannable.
  html = html.replace(/<article\b[^>]*(?:data-instrument|data-record|data-entry)[^>]*>[\s\S]*?<\/article>/g, card => {
    const summary = card.match(/<p class="record-change">([\s\S]*?)<\/p>/);
    if (!summary) return card;
    return card.replace(summary[0], '').replace('<dl>', `<dl><div class="dossier-field"><dt>Summary</dt><dd>${summary[1]}</dd></div>`);
  });
  html = html.replace(/(<section id="sec-paper"[^>]*>[\s\S]*?)<figure class="figure-block">[\s\S]*?<\/figure>/, '$1');
  html = html.replace('<div class="controls controls-register">', `${registerMatrix(ctx.living.register)}<div class="controls controls-register">`);
  html = html.replace('instruments shown · newest first','instruments match · newest first').replace('records shown</p>','records match</p>');
  html = html.replace('<div class="instruments">', '<p class="reader-filter-status mono sm" id="register-filter-status" aria-live="polite"></p><button type="button" class="reader-clear reader-js-only" data-clear="register">Clear register filters</button><div class="instruments">');
  html = html.replace(/(<div class="instruments">[\s\S]*?<\/article><\/div>)/, `$1${pager('register')}`);
  html = html.replace('<div class="controls">', `${evidenceMatrix(ctx.records)}${originalTimeline(ctx.records)}<div class="controls">`);
  html = html.replace('<div class="records">', `<div class="reader-extra-controls reader-js-only"><label for="rung-filter">Lifecycle reading</label><select id="rung-filter"><option value="all">All stages</option>${ctx.rungRows.map(r=>`<option value="${r.key}">${r.name}</option>`).join('')}</select><button type="button" class="reader-clear" data-clear="implementation">Clear evidence filters</button></div><p class="reader-filter-status mono sm" id="evidence-filter-status" aria-live="polite"></p><div class="records">`);
  html = html.replace(/(<div class="records">[\s\S]*?<\/article><\/div>)/, `$1${pager('implementation')}`);
  // Replace the retrospective static figures with their record-linked equivalents.
  html = html.replace(/(<section id="sec-since"[^>]*>[\s\S]*?)(<div class="entries">)/, (all,before,list) => `${before.replace(/<figure class="figure-block">[\s\S]*?<\/figure>/, '')}<figure class="reader-timeline reader-svg">${eventTimeline(ctx.living.backfill.events,'workspace-backfill',{from:ctx.living.backfill.window.from,to:ctx.living.backfill.window.to})}<figcaption>Retrospective backfill. Select a point or month band to open that event. Dates do not measure monitoring coverage.</figcaption></figure><div class="reader-event-controls reader-js-only"><label for="updates-confidence">Confidence</label><select id="updates-confidence"><option value="all">All confidence</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select><button type="button" data-clear="updates">Clear update filters</button></div><p id="updates-results" class="mono sm" aria-live="polite"></p>${list}`);
  html = html.replace('<h3 id="sec-since-watch">', `${pager('updates')}<h3 id="sec-since-watch">`);
  html = html.replace(/(<section id="sec-punjab"[^>]*>[\s\S]*?)(<div class="entries">)/, (all,before,list) => `${before.replace(/<figure class="figure-block">[\s\S]*?<\/figure>/, '')}<figure class="reader-timeline reader-svg">${promiseBoard(ctx.living.punjab.promises,ctx.living.asOf,'workspace-promises')}<figcaption>Promise board · select a month or mark to inspect attribution and delivery evidence. October was still open on 9 October.</figcaption></figure><figure class="reader-timeline reader-svg">${eventTimeline(ctx.living.punjab.events,'workspace-punjab-events',{from:ctx.living.punjab.window.from,to:ctx.living.punjab.window.to})}<figcaption>Punjab press-reported events, shown separately from the federal/provincial backfill. Select an event to inspect its sources.</figcaption></figure>${list}`);
  html = html.replace('<div class="sources-wrap"><table class="data"><caption class="skip">Assessed sources', `${sourceAccess(ctx.linkAudit)}<p id="sources-results" class="mono sm" aria-live="polite"></p><div class="sources-wrap"><table class="data"><caption class="skip">Assessed sources`);
  html = html.replace(/(<tbody><tr data-source[\s\S]*?<\/tbody><\/table><\/div>)/, `$1${pager('sources')}`);
  // One state owner handles all filters, pagination and links, replacing the old independent listeners.
  html = html.replace(/\(function\(\)\{\nvar cards=[\s\S]*?\}\)\(\);\n\(function\(\)\{\nvar q=document.getElementById\('reg-search'\)[\s\S]*?\}\)\(\);/, js);
  if (!html.includes('READER_WORKSPACE_INIT')) throw new Error('Reader workspace script was not installed');
  html = html.replace('</style></head>', `${css}\n</style></head>`);
  const currentIds = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
  for (const id of originalIds.filter(id=>!currentIds.has(id))) {
    const destination=id.startsWith('figB')?'sec-since':id.startsWith('figP')?'sec-punjab':'sec-paper';
    html=html.replace(new RegExp(`(<section id="${destination}"[^>]*>)`),`$1<span id="${esc(id)}" class="reader-legacy-anchor"></span>`);
  }
  return html;
}

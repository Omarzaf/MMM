import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLinkAudit, loadLiving } from './html/living_data.mjs';
import { LIVING_CSS, LIVING_JS, backfillSection, livingStats, partMark, punjabSection, readingGuide, registerSection } from './html/living_sections.mjs';
import { enhanceReaderHtml } from './html/reader_experience.mjs';
import { formatDate, roman, utcStamp } from './html/format.mjs';
import { FIGURES_CSS, explanatoryFigures, figuresJs, heroReadout } from './html/explanatory_figures.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'intermediate/research_dataset.json'), 'utf8'));
const audit = JSON.parse(fs.readFileSync(path.join(root, 'intermediate/audit_summary.json'), 'utf8'));
const parseCsv = text => { const rows=[]; let row=[],cell='',quoted=false; for(let i=0;i<text.length;i++){const c=text[i],n=text[i+1];if(c==='\"'&&quoted&&n==='\"'){cell+='\"';i++;}else if(c==='\"')quoted=!quoted;else if(c===','&&!quoted){row.push(cell);cell='';}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&n==='\n')i++;row.push(cell);if(row.some(Boolean))rows.push(row);row=[];cell='';}else cell+=c;}if(cell||row.length){row.push(cell);rows.push(row);}const [head,...body]=rows;return body.map(r=>Object.fromEntries(head.map((h,i)=>[h,r[i]||''])));};
const briefings = parseCsv(fs.readFileSync(path.join(root, 'intermediate/briefing_units.csv'), 'utf8'));
const pagePath = path.join(root, 'index.html');
const aliasPath = path.join(root, 'pakistan-ai-policy-observatory.html');

const esc = (v = '') => String(v).replace(/[&<>\"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c]));
const slug = v => String(v || 'uncategorized').toLowerCase().replace(/_/g, '-');
const label = v => String(v || 'Uncategorised').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
const utcDate = value => { const parsed = new Date(value); if (Number.isNaN(parsed.valueOf())) throw new Error(`Invalid UTC date: ${value}`); return parsed; };
const month = value => ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][value.getUTCMonth()];
const dayMonth = value => `${value.getUTCDate()} ${month(value)}`;
const start = utcDate(data.report.observed_period_start_utc);
const end = utcDate(data.report.observed_period_end_utc);
const cutoff = utcDate(data.report.search_cutoff_utc);
const periodLabel = `${dayMonth(start)}–${dayMonth(end)} ${end.getUTCFullYear()}`;
const cutoffLabel = utcStamp(data.report.search_cutoff_utc);
const cutoffLong = `${dayMonth(cutoff)} ${cutoff.getUTCFullYear()}`;
const number = value => Number(value).toLocaleString('en-US');

if (JSON.stringify(data.audit) !== JSON.stringify(audit)) throw new Error('research_dataset.json audit does not match audit_summary.json');

/* The living edition: register, retrospective backfill and Punjab lane. The
   build stops here if any of them breaks its contract. */
const living = loadLiving(root, data);
const linkAudit = loadLinkAudit(root);
const livingFacts = livingStats(living);
const asOfLong = formatDate(living.asOf, 'day');

const sourceMap = new Map(data.sources.map(s => [s.source_id, s]));
const records = [...data.events.map(x => ({...x, recordType:'Event'})), ...data.baselines.map(x => ({...x, recordType:'Baseline'}))];

/* ---------------------------------------------------------------------------
   Derived reading: the maturity rung each record's own stated status places it
   on. Rules are ordered, first match wins, and read only from `status_stage` —
   no judgement is added beyond the keyword rule. Every record carries its rung
   and its verbatim status side by side in the ledger so the rule is checkable.
--------------------------------------------------------------------------- */
const RUNG_RULES = [
  ['operating', /inaugurat|operational footprint|authority-reported operation|reported digitisation|claimed launch|launch\/integration/i],
  ['published', /notified and effective|final issued circular|published framework|published advisory|approved policy|Cabinet-approved/i],
  ['procuring', /tender|rfp|bids|evaluation|pre-award|procurement/i],
  ['committed', /signed|contract|agreement|referred to committee|recommendation|in-principle|designation|assigned/i],
  ['signalled', /.*/],
];
const RUNGS = [
  { key:'signalled', name:'Signalled',        note:'Meeting, intention, announcement or draft. No operative artefact yet.' },
  { key:'committed', name:'Committed',        note:'An instrument is signed or approved, but nothing is bound or delivered.' },
  { key:'procuring', name:'In procurement',   note:'Tender, evaluation or pre-award. No award verified in the window.' },
  { key:'published', name:'Published rule',   note:'The instrument exists and operates: notified, final, or published.' },
  { key:'operating', name:'Reported running', note:'A facility or system is claimed to be operating. None independently verified.' },
];
const rungOf = record => RUNG_RULES.find(([, expression]) => expression.test(record.status_stage))[0];
const CONFIDENCE = ['High', 'Medium', 'Low'];
const rungRows = RUNGS.map(rung => {
  const members = records.filter(record => rungOf(record) === rung.key);
  return {
    ...rung,
    members,
    total: members.length,
    byConfidence: Object.fromEntries(CONFIDENCE.map(c => [c, members.filter(m => m.confidence === c).length])),
  };
});
const spell = value => ['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'][value] ?? String(value);
const barrenRungs = rungRows.filter(rung => rung.total > 0 && rung.byConfidence.High === 0);
const pureRungs = rungRows.filter(rung => rung.total > 0 && CONFIDENCE.filter(c => rung.byConfidence[c] > 0).length === 1);
const dominant = rung => CONFIDENCE.find(c => rung.byConfidence[c] === rung.total);
const procuringRung = rungRows.find(r => r.key === 'procuring');
const maxRung = Math.max(...rungRows.map(r => r.total));
const operatingRung = rungRows.find(r => r.key === 'operating');
const publishedRung = rungRows.find(r => r.key === 'published');

/* Timeline: first ISO date found in each record's stated event date. */
const isoOf = record => (String(record.event_date).match(/\d{4}-\d{2}-\d{2}/) || [])[0] || null;
const windowStart = data.report.observed_period_start_utc.slice(0, 10);
const windowEnd = data.report.observed_period_end_utc.slice(0, 10);
const days = [];
for (let cursor = new Date(`${windowStart}T00:00:00Z`); cursor <= new Date(`${windowEnd}T00:00:00Z`); cursor.setUTCDate(cursor.getUTCDate() + 1)) {
  days.push(cursor.toISOString().slice(0, 10));
}
const dayRecords = new Map(days.map(day => [day, []]));
let carriedIn = 0;
for (const record of records) {
  const day = isoOf(record);
  if (day && dayRecords.has(day)) dayRecords.get(day).push(record);
  else carriedIn++;
}
const dayCounts = new Map(days.map(day => [day, dayRecords.get(day).length]));
const datedInWindow = [...dayCounts.values()].reduce((a, b) => a + b, 0);
const emptyDays = days.filter(day => dayCounts.get(day) === 0);

const categories = [...new Set(records.map(x => x.category))];
const categoryCounts = categories.map(category => ({category, count: records.filter(x => x.category === category).length})).sort((a,b)=>b.count-a.count);
const maxCategory = Math.max(...categoryCounts.map(x=>x.count));

/* ---------------------------------------------------------------------------
   Marks. Line geometry only: circles, rules, ticks, single points.
--------------------------------------------------------------------------- */
const confidenceMark = confidence => {
  if (confidence === 'High') return '<svg class="cmark" width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="4" fill="var(--ink-3)"/></svg>';
  if (confidence === 'Medium') return '<svg class="cmark" width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="4" fill="none" stroke="var(--ink-5)" stroke-width="1.1"/></svg>';
  return '<svg class="cmark" width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="4" fill="none" stroke="var(--ink-5)" stroke-width="1.1" stroke-dasharray="1.6 1.6"/></svg>';
};
const dotFor = (confidence, cx, cy, r = 3.4) => {
  if (confidence === 'High') return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="var(--ink-3)"/>`;
  if (confidence === 'Medium') return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--ink-5)" stroke-width="1"/>`;
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--ink-5)" stroke-width="1" stroke-dasharray="1.6 1.6"/>`;
};

/* Fig. 01 — the maturity ladder, each record one point, grouped by confidence. */
const ladderTop = 34, ladderPitch = 52, dotPitch = 15, dotsX = 214;
const ladderFigure = `<svg viewBox="0 0 700 ${ladderTop + RUNGS.length * ladderPitch + 34}" width="100%" role="img" aria-labelledby="fig1t fig1d">
<title id="fig1t">Where the ${records.length} records actually sit, and how well each rung is evidenced</title>
<desc id="fig1d">${rungRows.map(r => `${r.name}: ${r.total} records, ${r.byConfidence.High} high confidence, ${r.byConfidence.Medium} medium, ${r.byConfidence.Low} low.`).join(' ')}</desc>
${rungRows.map((rung, index) => {
  const y = ladderTop + index * ladderPitch;
  const ordered = CONFIDENCE.flatMap(c => rung.members.filter(m => m.confidence === c).map(() => c));
  const dots = ordered.map((confidence, i) => dotFor(confidence, dotsX + i * dotPitch, y)).join('');
  const barren = rung.byConfidence.High === 0;
  return `<line x1="0" y1="${y + 26}" x2="700" y2="${y + 26}" stroke="var(--rule-hairline)" stroke-width="1"/>
<text x="0" y="${y - 4}" font-family="IBM Plex Mono,monospace" font-size="9.5" letter-spacing="0.12em" fill="var(--ink-4)">${String(index + 1).padStart(2, '0')} — ${rung.name.toUpperCase()}</text>
<text x="0" y="${y + 14}" font-family="Newsreader,Georgia,serif" font-size="12.5" fill="var(--ink-4)">${rung.total} record${rung.total === 1 ? '' : 's'}</text>
${dots}
${barren ? `<circle cx="${dotsX - 22}" cy="${y}" r="3" fill="var(--copper)"/><text x="${dotsX + ordered.length * dotPitch + 6}" y="${y + 4}" font-family="IBM Plex Mono,monospace" font-size="9" letter-spacing="0.1em" fill="var(--copper)">NO HIGH-CONFIDENCE RECORD</text>` : ''}`;
}).join('\n')}
<g transform="translate(0 ${ladderTop + RUNGS.length * ladderPitch + 14})">
<circle cx="4" cy="-4" r="3.4" fill="var(--ink-3)"/><text x="14" y="0" font-family="IBM Plex Mono,monospace" font-size="9" letter-spacing="0.1em" fill="var(--ink-4)">HIGH</text>
<circle cx="72" cy="-4" r="3.4" fill="none" stroke="var(--ink-5)" stroke-width="1"/><text x="82" y="0" font-family="IBM Plex Mono,monospace" font-size="9" letter-spacing="0.1em" fill="var(--ink-4)">MEDIUM</text>
<circle cx="158" cy="-4" r="3.4" fill="none" stroke="var(--ink-5)" stroke-width="1" stroke-dasharray="1.6 1.6"/><text x="168" y="0" font-family="IBM Plex Mono,monospace" font-size="9" letter-spacing="0.1em" fill="var(--ink-4)">LOW</text>
</g></svg>`;

/* Fig. 02 — the observed window: records per day above the axis, briefing units as ticks below. */
const coverageShare = audit.observed_strict_window_share_of_span_percent;
const dayPitch = 660 / (days.length - 1);
const dayZero = new Date(`${windowStart}T00:00:00Z`).getTime();
const atTime = value => {
  const stamp = new Date(value).getTime();
  if (!Number.isFinite(stamp)) return null;
  return Math.min(680, Math.max(20, 20 + (stamp - dayZero) / 86400000 * dayPitch));
};
const timelineFigure = `<svg viewBox="0 0 700 252" width="100%" role="img" aria-labelledby="fig2t fig2d">
<title id="fig2t">Dated records per day across the observed window, against monitoring coverage</title>
<desc id="fig2d">${datedInWindow} records carry a date inside the ${days.length}-day window; ${carriedIn} are carry-in baselines or undated. ${emptyDays.length} day${emptyDays.length === 1 ? ' records' : 's record'} nothing at all. ${briefings.length} briefing units were supplied against ${number(audit.nominal_expected_briefings_for_exactly_15_days_at_15_minute_cadence)} nominal intervals.</desc>
<line x1="20" y1="130" x2="680" y2="130" stroke="var(--ink-5)" stroke-width="1"/>
${days.map((day, index) => {
  const x = 20 + index * dayPitch;
  const onDay = dayRecords.get(day);
  const count = onDay.length;
  const stack = CONFIDENCE.flatMap(c => onDay.filter(r => r.confidence === c))
    .map((record, i) => dotFor(record.confidence, Number(x.toFixed(1)), Number((118 - i * 12).toFixed(1))))
    .join('');
  const dayNumber = Number(day.slice(8, 10));
  const showLabel = index === 0 || index === days.length - 1 || dayNumber % 3 === 0;
  return `${stack}<line x1="${x.toFixed(1)}" y1="130" x2="${x.toFixed(1)}" y2="${count ? 135 : 139}" stroke="${count ? 'var(--ink-7)' : 'var(--copper)'}" stroke-width="${count ? 1 : 1.2}"/>${showLabel ? `<text x="${x.toFixed(1)}" y="152" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="8.5" letter-spacing="0.06em" fill="var(--ink-4)">${String(dayNumber).padStart(2, '0')}</text>` : ''}`;
}).join('')}
<text x="20" y="172" font-family="IBM Plex Mono,monospace" font-size="8.5" letter-spacing="0.1em" fill="var(--ink-4)">AUG</text>
<text x="680" y="172" text-anchor="end" font-family="IBM Plex Mono,monospace" font-size="8.5" letter-spacing="0.1em" fill="var(--ink-4)">SEP</text>
<text x="20" y="22" font-family="IBM Plex Mono,monospace" font-size="9" letter-spacing="0.1em" fill="var(--ink-4)">${datedInWindow} DATED RECORDS IN WINDOW · ${carriedIn} CARRY-IN OR UNDATED</text>
<text x="20" y="194" font-family="IBM Plex Mono,monospace" font-size="9" letter-spacing="0.1em" fill="var(--ink-4)">${emptyDays.length} DAYS RECORD NOTHING</text>
<line x1="20" y1="214" x2="680" y2="214" stroke="var(--ink-5)" stroke-width="1"/>
${briefings.map(unit => atTime(unit.window_start_utc)).filter(x => x !== null).map(x => `<line x1="${x.toFixed(1)}" y1="208" x2="${x.toFixed(1)}" y2="220" stroke="var(--ink-4)" stroke-width="1.2"/>`).join('')}
<text x="20" y="240" font-family="IBM Plex Mono,monospace" font-size="9" letter-spacing="0.1em" fill="var(--ink-4)">${briefings.length} BRIEFING WINDOWS — ${coverageShare.toFixed(2)}% OF THE SPAN</text>
</svg>`;

/* ---------------------------------------------------------------------------
   Content blocks
--------------------------------------------------------------------------- */
const refs = ids => (ids || []).map(id => { const s=sourceMap.get(id); return s ? `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" title="${esc(s.publisher)}: ${esc(s.document_title)}">${esc(id)}</a>` : `<span>${esc(id)}</span>`; }).join('');
const field = (name, value) => value ? `<div class="dossier-field"><dt>${name}</dt><dd>${esc(value)}</dd></div>` : '';

const recordRows = records.map((record, index) => {
  const rung = RUNGS.find(r => r.key === rungOf(record));
  return `<article class="record" data-record data-type="${record.recordType.toLowerCase()}" data-confidence="${slug(record.confidence)}" data-category="${slug(record.category)}" data-rung="${rung.key}" data-search="${esc([record.event_id,record.normalized_event_title,record.institution,record.geography,record.verified_facts,record.status_stage].join(' ').toLowerCase())}" id="rec-${esc(record.event_id)}">
<div class="record-index"><span class="mono sm faint">${String(index + 1).padStart(2, '0')}</span></div>
<div class="record-body">
  <p class="record-kicker">${esc(record.event_date)} — ${esc(record.institution)}</p>
  <h3>${esc(record.normalized_event_title)}</h3>
  <p class="record-status">${esc(record.status_stage)}</p>
  <p class="record-change">${esc(record.what_changed)}</p>
  <details><summary aria-label="Evidence dossier — ${esc(record.normalized_event_title)}"><span>Evidence dossier</span></summary><dl>
    ${field('Verified facts',record.verified_facts)}${field('Source claim',record.source_claims)}${field('Why it matters',record.significance)}${field('Analysis',record.analytical_interpretation)}${field('What to verify next',record.forward_implications)}${field('Unresolved',record.unresolved_issues)}${field('Confidence basis',record.confidence_reason)}
  </dl><p class="source-links"><span class="mono sm">Evidence</span>${refs([...(record.primary_source_ids||[]),...(record.corroborating_source_ids||[])])}</p>
  <p class="mono sm machine-id">${esc(record.event_id)} · ${label(record.category)} · ${label(record.lifecycle)}</p></details>
</div>
<div class="record-marks">
  <span class="mark-row">${confidenceMark(record.confidence)}<span class="mono sm">${esc(record.confidence)}</span></span>
  <span class="mono sm">${esc(rung.name)}</span>
  <span class="mono sm">${record.recordType}</span>
</div>
</article>`;
}).join('');

const sourceRows = data.sources.map(s => `<tr data-source data-search="${esc([s.source_id,s.publisher,s.document_title,s.source_type,s.publication_date,s.availability].join(' ').toLowerCase())}" id="src-${esc(s.source_id)}"><td><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.source_id)}</a></td><td><strong>${esc(s.publisher)}</strong><span>${esc(s.document_title)}</span></td><td>${esc(s.source_type)}</td><td>${esc(s.publication_date)}</td><td>${esc(s.availability)}</td><td>${esc(s.limitations)}</td></tr>`).join('');

const followedUp = new Set((living.backfill.watchlist_followups || []).map(f => f.watch_id));
const watches = data.watchlist.map((w,i)=>`<article class="watch"><span class="mono sm faint" id="watch-${esc(w.watch_id)}">${String(i+1).padStart(2,'0')}</span><div id="watch-${String(i+1).padStart(2,'0')}"><p class="record-kicker">${esc(w.watch_id)} · ${esc(w.date_or_trigger)}</p><h3>${esc(w.topic)}</h3><p>${esc(w.what_to_verify)}</p>${followedUp.has(w.watch_id) ? `<p class="mono sm watch-followup"><a href="#followup-${esc(w.watch_id)}">Followed up to ${asOfLong} →</a></p>` : ''}${w.source_url ? `<a class="watch-link" href="${esc(w.source_url)}" target="_blank" rel="noopener noreferrer">Track via ${esc(w.source_id || 'source register')} →</a>` : '<span class="mono sm watch-pending">No source URL assigned</span>'}</div></article>`).join('');

const categoryBars = categoryCounts.map(x=>`<button class="category-bar" type="button" data-category-button="${slug(x.category)}" aria-pressed="false"><span class="mono sm">${label(x.category)}</span><i aria-hidden="true" style="--w:${(x.count/maxCategory*100).toFixed(1)}%"></i><b class="mono sm">${x.count}</b></button>`).join('');

const exclusionRows = data.exclusions.map(x=>`<details class="ledger-item"><summary aria-label="Exclusion ${esc(x.item_id)} — ${esc(x.item)}"><span class="mono sm">${esc(x.item_id)}</span><span class="ledger-title">${esc(x.item)}</span></summary><p class="mono sm">${esc(x.type)}</p><p>${esc(x.reason)}</p><p class="mono sm">${esc(x.disposition)}</p></details>`).join('');

const briefingRows = briefings.map(b=>`<tr><td>${esc(b.briefing_id)}</td><td><strong>${esc(b.nominal_date)}</strong><span>${esc(b.source_subunit)}</span></td><td>${esc(b.window_start_utc)}<br>${esc(b.window_end_utc)}</td><td>${esc(b.timing_issues)}</td></tr>`).join('');

const rubricRows = Object.entries(data.confidence_rubric).map(([key, value]) => `<div class="rubric-row">${confidenceMark(key)}<div><span class="mono sm">${esc(key)}</span><p>${esc(value)}</p></div></div>`).join('');

/* ---------------------------------------------------------------------------
   How the work was done. Authorship is encoded in the series' own glyph
   vocabulary rather than a new visual language:
     single ring            — a deterministic script; re-running reproduces it
     two intersecting rings — human and AI agent working the same judgement
     ring + copper point    — a decision only the human made
     dashed connector       — a step whose method the record does not retain
   Every stage below is grounded in tools/, REPRODUCIBILITY.md or Git history.
--------------------------------------------------------------------------- */
const DRIVERS = {
  script: { name: 'Script', note: 'Deterministic. Re-running the tool reproduces the output exactly.' },
  paired: { name: 'Human + agent', note: 'Judgement applied together. The record does not attribute individual calls.' },
  human:  { name: 'Human only', note: 'A decision no script or agent made.' },
};
const driverGlyph = (driver, size = 22) => {
  const open = `<svg class="glyph" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">`;
  if (driver === 'script') return `${open}<ellipse cx="12" cy="12" rx="10" ry="3.6" fill="none" stroke="var(--ink-5)" stroke-width="1"/></svg>`;
  if (driver === 'paired') return `${open}<ellipse cx="12" cy="12" rx="10" ry="3.6" fill="none" stroke="var(--ink-5)" stroke-width="1" transform="rotate(-28 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="3.6" fill="none" stroke="var(--ink-4)" stroke-width="1" transform="rotate(28 12 12)"/></svg>`;
  return `${open}<ellipse cx="12" cy="12" rx="10" ry="3.6" fill="none" stroke="var(--ink-5)" stroke-width="1"/><circle cx="22" cy="12" r="2" fill="var(--copper)"/></svg>`;
};


const stages = [
  { n:'01', name:'Supplied corpus',        driver:'script', tool:'audit_dataset.mjs',
    what:`13 top-level files inventoried. 12 briefing files resolve to ${briefings.length} units; one unrelated HTML is excluded from the corpus.` },
  { n:'02', name:'Audit',                  driver:'script', tool:'audit_dataset.mjs',
    what:'File type, byte count, SHA-256 and OOXML integrity. Internal UTC/PKT windows are treated as authoritative; filenames and filesystem times are discovery metadata only.' },
  { n:'03', name:'Normalise',              driver:'script', tool:'prepare_briefings.mjs', bridge:true,
    what:'Split, NFKC-normalised, hashed and URL-indexed, with duplicate comparison across units. The command that produced the extracted Markdown was not retained.' },
  { n:'04', name:'Independent verification', driver:'paired', tool:'no script',
    what:`${data.sources.length} external sources opened and assessed. Operative law, gazettes and official registers were sought before reporting. Per-source visit times were not logged.` },
  { n:'05', name:'Classify and curate',    driver:'paired', tool:'no script',
    what:'Verified fact, source claim and interpretation kept in separate fields; lifecycle, confidence and conflicts assigned per record. Repeated handouts were not counted as corroboration.' },
  { n:'06', name:'Canonical model',        driver:'script', tool:'build_research_dataset.mjs',
    what:`Every reference resolved and the evidence, source, exclusion and watchlist tables regenerated: ${data.events.length} events and ${data.baselines.length} baselines, ${data.exclusions.length} exclusions, ${data.watchlist.length} watch items.` },
];
const outputs = [
  { name:'Interactive HTML', tool:'build_html_report.mjs', what:'This page. All data embedded at build time.' },
  { name:'DOCX report',      tool:'build_report.py',       what:'Portable narrative artifact from a styled reference document.' },
  { name:'XLSX register',    tool:'build_workbook.py',     what:'Nine sheets with formulas and traceability.' },
];
const verification = JSON.parse(fs.readFileSync(path.join(root, 'intermediate/verification_summary.json'), 'utf8'));
const outputChecks = verification.checks.length;
if (!outputChecks) throw new Error('verification_summary.json reports no checks');
const gate = { checks: outputChecks };

const stageRows = stages.map(stage => `<div class="stage" data-bridge="${stage.bridge ? 'true' : 'false'}">
<div class="stage-mark">${driverGlyph(stage.driver)}</div>
<div class="stage-body"><p class="stage-head"><span class="mono sm faint">${stage.n}</span><strong>${stage.name}</strong><span class="mono sm">${esc(stage.tool)}</span></p><p>${stage.what}</p></div>
</div>`).join('');

const driverKey = Object.entries(DRIVERS).map(([key, value]) => `<div class="key-row">${driverGlyph(key, 24)}<div><strong>${value.name}</strong><p>${value.note}</p></div></div>`).join('');

/* Fig. 03 — what the stage list cannot show: one model, three artifacts, one gate. */
const modelY = 44, outY = 168, gateY = 268, outX = [130, 350, 570];
const pipelineFigure = `<svg viewBox="0 0 700 320" width="100%" role="img" aria-labelledby="fig3t fig3d">
<title id="fig3t">One canonical model generates three artifacts, which clear one release gate</title>
<desc id="fig3d">The curated evidence model generates ${outputs.map(o => o.name).join(', ')}. All three converge on an offline release gate of ${gate.checks} output checks, plus the workbook and link-health suites, after which a person decides whether to publish.</desc>
<ellipse cx="350" cy="${modelY}" rx="13" ry="5" fill="none" stroke="var(--ink-5)" stroke-width="1"/>
<text x="350" y="${modelY - 16}" text-anchor="middle" font-family="Newsreader,Georgia,serif" font-size="15" fill="var(--ink-2)">Canonical evidence model</text>
<text x="350" y="${modelY + 24}" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="10" letter-spacing="0.08em" fill="var(--ink-4)">${records.length} RECORDS · ${data.sources.length} SOURCES</text>
<path d="M350,${modelY + 34} L350,${outY - 62} L${outX[0]},${outY - 62} M350,${outY - 62} L${outX[2]},${outY - 62}" fill="none" stroke="var(--ink-5)" stroke-width="1"/>
${outX.map(x => `<line x1="${x}" y1="${outY - 62}" x2="${x}" y2="${outY - 12}" stroke="var(--ink-5)" stroke-width="1"/>`).join('')}
${outputs.map((output, i) => `<ellipse cx="${outX[i]}" cy="${outY}" rx="11" ry="4.4" fill="none" stroke="var(--ink-5)" stroke-width="1"/><text x="${outX[i]}" y="${outY + 26}" text-anchor="middle" font-family="Newsreader,Georgia,serif" font-size="14" fill="var(--ink-2)">${output.name}</text><text x="${outX[i]}" y="${outY + 44}" text-anchor="middle" font-family="IBM Plex Mono,monospace" font-size="9" letter-spacing="0.08em" fill="var(--ink-4)">${esc(output.tool).toUpperCase()}</text>`).join('')}
${outX.map(x => `<path d="M${x},${outY + 54} L${x},${gateY - 46} L350,${gateY - 46}" fill="none" stroke="var(--ink-5)" stroke-width="1"/>`).join('')}
<line x1="350" y1="${gateY - 46}" x2="350" y2="${gateY - 8}" stroke="var(--ink-5)" stroke-width="1"/>
<ellipse cx="350" cy="${gateY}" rx="13" ry="5" fill="none" stroke="var(--ink-5)" stroke-width="1"/><circle cx="363" cy="${gateY}" r="2.4" fill="var(--copper)"/>
<text x="350" y="${gateY + 26}" text-anchor="middle" font-family="Newsreader,Georgia,serif" font-size="15" fill="var(--ink-2)">Release gate — ${gate.checks} output checks, then a person</text>
</svg>`;

/* Fig. 05 — the release clock. Evenly spaced sequence with real elapsed time
   annotated on each link, so the overnight gap is stated rather than drawn to
   scale. Times are local EDT, from filesystem mtimes and Git history. */
const milestones = [
  ['2026-09-02T22:51:00-04:00', '2 Sep 22:51', 'Source corpus lands locally', false],
  ['2026-09-02T23:11:00-04:00', '2 Sep 23:11', 'Extracted Markdown present — method unrecorded', true],
  ['2026-09-03T00:15:00-04:00', '3 Sep 00:15', 'Verification snapshot cutoff', false],
  ['2026-09-03T12:31:49-04:00', '3 Sep 12:31', 'Repository initialised', false],
  ['2026-09-03T12:40:11-04:00', '3 Sep 12:40', 'Evidence package merged (PR #1)', false],
  ['2026-09-03T14:50:39-04:00', '3 Sep 14:50', 'Observatory committed', false],
  ['2026-09-03T16:16:29-04:00', '3 Sep 16:16', 'Release hardening committed', false],
  ['2026-09-03T16:56:20-04:00', '3 Sep 16:56', 'Restyle committed', false],
];
const gapLabel = (a, b) => {
  const minutes = Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000);
  const hours = Math.floor(minutes / 60), rest = minutes % 60;
  return hours ? `${hours}h ${String(rest).padStart(2, '0')}m` : `${rest}m`;
};
const totalSpan = gapLabel(milestones[0][0], milestones[milestones.length - 1][0]);
const clockX = 112, clockY = i => 34 + i * 58;
const releaseFigure = `<svg viewBox="0 0 700 ${clockY(milestones.length - 1) + 46}" width="100%" role="img" aria-labelledby="fig4t fig4d">
<title id="fig4t">Local assembly and Git release milestones</title>
<desc id="fig4d">${milestones.map(m => `${m[1]}: ${m[2]}.`).join(' ')} First local file to latest commit spans ${totalSpan} of wall clock, which is not research labour time.</desc>
${milestones.map(([iso, when, what, unrecorded], i) => {
  const y = clockY(i);
  const link = i === milestones.length - 1 ? '' : (() => {
    const gap = gapLabel(iso, milestones[i + 1][0]);
    const long = (new Date(milestones[i + 1][0]).getTime() - new Date(iso).getTime()) > 6 * 3600 * 1000;
    return `<line x1="${clockX}" y1="${y + 9}" x2="${clockX}" y2="${clockY(i + 1) - 9}" stroke="${long ? 'var(--ink-5)' : 'var(--ink-7)'}" stroke-width="1"${long ? ' stroke-dasharray="3 4"' : ''}/>
<text x="${clockX + 10}" y="${y + 35}" font-family="IBM Plex Mono,monospace" font-size="8.5" letter-spacing="0.08em" fill="${long ? 'var(--ink-4)' : 'var(--ink-5)'}">${gap}${long ? ' · NO RECORDED ACTIVITY' : ''}</text>`;
  })();
  const dot = unrecorded
    ? `<circle cx="${clockX}" cy="${y}" r="4" fill="none" stroke="var(--copper)" stroke-width="1.2" stroke-dasharray="1.8 1.8"/>`
    : `<circle cx="${clockX}" cy="${y}" r="3.4" fill="var(--ink-4)"/>`;
  return `${link}${dot}<text x="${clockX - 14}" y="${y + 4}" text-anchor="end" font-family="IBM Plex Mono,monospace" font-size="9" letter-spacing="0.08em" fill="var(--ink-4)">${when.toUpperCase()}</text><text x="${clockX + 16}" y="${y + 4}" font-family="Newsreader,Georgia,serif" font-size="14" fill="${unrecorded ? 'var(--copper)' : 'var(--ink-2)'}">${what}</text>`;
}).join('\n')}
<text x="${clockX + 16}" y="${clockY(milestones.length - 1) + 38}" font-family="IBM Plex Mono,monospace" font-size="9" letter-spacing="0.1em" fill="var(--ink-4)">${totalSpan.toUpperCase()} WALL CLOCK — NOT LABOUR TIME</text>
</svg>`;

const gapStatement = audit.all_interbrief_gaps_exceed_30_minutes
  ? 'Every inter-briefing gap exceeded 30 minutes.'
  : 'Not every inter-briefing gap exceeded 30 minutes; inspect the coverage ledger.';

/* Page order. Numerals and figure numbers are assigned from this order, so a
   section can move without its number or its figure references drifting. */
const PARTS = [
  { label: 'Part one', title: 'On paper', nav: 'On paper', sub: `The register: ${living.register.length} instruments across ${livingFacts.registerDomains} domains, as written.`, sections: [['sec-paper', 'What the state has written down']] },
  { label: 'Part two', title: 'What runs', nav: `What runs · ${periodLabel}`, sub: `The verified window, ${dayMonth(start)}–${dayMonth(end)} ${end.getUTCFullYear()}: what the state could be shown to do, and how far each thing got.`, sections: [
    ['sec-1', 'What actually moved'], ['sec-2', 'How far anything got'], ['sec-3', 'The window we could see'], ['sec-4', 'Where the state is concentrating'], ['sec-5', 'The evidence ledger'], ['sec-6', 'What would change the story']] },
  { label: 'Part three', title: 'Since the window closed', nav: 'Since 3 Sep · backfill', sub: `Retrospective backfill to ${asOfLong}, and a lane for the Punjab Office of AI. Compiled after the fact and labelled as such.`, sections: [['sec-since', 'Since 3 September'], ['sec-punjab', 'The Punjab Office of AI']] },
  { label: 'Part four', title: 'Method and record', nav: 'Method and record', sub: 'How the evidence was gathered, judged, built and bounded — and what was left out.', sections: [
    ['sec-7', 'Method and limits'], ['sec-8', 'How this was made'], ['sec-9', 'What was not counted'], ['sec-10', 'Source register']] },
];
const contents = PARTS.flatMap(part => part.sections).map(([id, title], index) => [id, roman(index + 1), title]);
const numeral = Object.fromEntries(contents.map(([id, n]) => [id, n]));
const part = index => partMark(PARTS[index].label, PARTS[index].title, PARTS[index].sub);
/* Figure numbers follow the built page's reading order, after the reader layer
   has moved sections: the ledger (with the orrery) leads the Implementation
   view, the original findings follow it. The register, backfill and Punjab
   figures are replaced in the built page by record-linked workspace figures;
   they are numbered last so they can never collide. A test checks that the
   visible numbers run 01, 02, ... in DOM order. */
const FIGURES = ['orrery', 'ladder', 'ground', 'corridor', 'window', 'field', 'calendar', 'hierarchy', 'pipeline', 'release', 'register', 'backfill', 'punjab'];
const fig = key => { const i = FIGURES.indexOf(key); if (i < 0) throw new Error(`unknown figure ${key}`); return String(i + 1).padStart(2, '0'); };
/* The explanatory figures first drawn for the original window (PR #3), placed
   where each serves the reader: grounding and corridor beside the ladder, the
   field of view beside the observed window, the orrery over the ledger, the
   calendar over the watchlist, and the source hierarchy in method. */
const figs = explanatoryFigures({ data, records, RUNGS, rungRows, rungOf, CONFIDENCE, sourceMap, briefings, days, start, end, windowStart,
  coverageShare, categoryCounts, dotFor, esc, slug, month, dayMonth, fig });
const contentsNav = PARTS.map(group => `<span class="mono sm faint nav-part">${esc(group.nav)}</span>${group.sections.map(([id, title]) => `<a href="#${id}"><span class="mono sm">${numeral[id]}</span><span class="t">${title}</span></a>`).join('')}`).join('');

const signals = [
  ['Binding change', 'Virtual-asset rules crossed into force.', 'PVARA notified concrete cyber, cloud, algorithm, record-retention and incident-reporting duties on 21 August.'],
  ['Process change', 'Investor onboarding acquired deadlines.', 'SECP Circular 19/2026 is final, though its commencement still requires clarification.'],
  ['Evidence split', 'Google’s presence is real and still unresolved.', 'A ceremony and corporate language are verified. A staffed office, local hosting and premises details are not.'],
  ['Upstream capacity', 'Most of it sits before commissioning.', 'Tenders, evaluations and plans dominate. Sky47’s July inauguration is a physical baseline, not proof of usable AI capacity.'],
  ['Missingness', 'The corpus missed a consequential cyber MoU.', 'The 1 September Saudi–Pakistan agreement shows why an absent briefing cannot mean an absent event.'],
];
const signalRows = signals.map(([kicker, claim, detail], index) => `<article class="signal"><span class="mono sm faint">${String(index + 1).padStart(2, '0')}</span><div><span class="mono sm">${kicker}</span><h3>${claim}</h3><p>${detail}</p></div></article>`).join('');

const methodItems = [
  ['Lifecycle before language', 'Proposal is not approval; tender is not award; MoU is not commissioning; inauguration is not verified load or use.'],
  ['Source hierarchy', 'Operative law and official records lead, then direct institutional publications, then credible reporting. Repeated handouts are not independent corroboration.'],
  ['Confidence is scoped', 'High, Medium and Low attach to the stated event and lifecycle claim — not to future execution, impact or completeness.'],
  ['Coverage is sparse', `${briefings.length} units against ${number(audit.nominal_expected_briefings_for_exactly_15_days_at_15_minute_cadence)} nominal intervals. Missing intervals were documented and never imputed as “no change.”`],
  ['Contradictions stay visible', 'Mutable dates, inaccessible instruments and conflicting trackers remain unresolved rather than silently harmonised.'],
  ['Publication boundary', 'Derived report content and data are licensed CC BY 4.0; repository code is MIT-licensed. Linked third-party material remains under its original rights and is not redistributed here.'],
];
const methodRows = methodItems.map(([title, body]) => `<div class="method-item"><h3>${title}</h3><p>${body}</p></div>`).join('');

const note = (tag, body) => `<aside class="margin-note"><p class="margin-thought"><span class="mono sm tag">${tag}</span>${body}</p></aside>`;

/* ---------------------------------------------------------------------------
   Page
--------------------------------------------------------------------------- */
let html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="author" content="Muhammad Umar Zafar"><meta name="description" content="Living edition, last updated ${esc(asOfLong)}: Pakistan's AI and technology policy on paper (${living.register.length}-instrument register) beside what runs (the verified evidence ledger for ${esc(periodLabel)}), with a retrospective backfill to ${esc(asOfLong)} and a Punjab Office of AI lane."><title>Pakistan AI Policy Observatory — living edition, updated ${esc(asOfLong)}</title>
<script>(function(){var t=null;try{t=localStorage.getItem('mmm-theme');}catch(e){}if(!t){t=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}document.documentElement.setAttribute('data-theme',t);})();</script>
<style>
@import url("https://fonts.googleapis.com/css2?family=Newsreader:ital,wght@0,400;0,500;1,400;1,500&family=IBM+Plex+Mono:wght@400;500&display=swap");
:root{
--paper-1:#f4f1ea;--paper-2:#eee9df;--paper-3:#e5e0d3;--paper-4:#ddd7c8;
--ink-1:#2e2b27;--ink-2:#3f3b35;--ink-3:#5c584f;--ink-4:#726c5e;--ink-5:#8c8578;--ink-6:#a39a86;--ink-7:#c0b8a5;
--copper:#8a5a3b;
--surface-page:var(--paper-1);--surface-hover:var(--paper-2);--rule-hairline:var(--paper-3);--rule-structural:var(--paper-4);
--text-display:var(--ink-1);--text-body:var(--ink-2);--text-lead:var(--ink-3);--text-support:var(--ink-4);--text-label:var(--ink-4);--text-faint:var(--ink-4);--mark-stroke:var(--ink-5);--mark-stroke-faint:var(--ink-7);
--link-hover:var(--copper);
--font-display:"Newsreader",Georgia,serif;--font-body:"Newsreader",Georgia,serif;--font-mono:"IBM Plex Mono",ui-monospace,monospace;
--type-entry-size:46px;--type-entry-line:1.18;--type-h2-size:30px;--type-h2-line:1.28;--type-h3-size:21px;--type-h3-line:1.35;
--type-lead-size:21px;--type-lead-line:1.6;--type-body-size:18px;--type-body-line:1.78;
--measure-prose:64ch;--measure-lead:60ch;
--type-label-size:11px;--type-label-track:0.14em;--type-label-size-sm:10px;--type-label-track-sm:0.1em;--type-label-track-lg:0.18em;
--type-support-size:14px;--type-support-line:1.5;--type-marginalia-size:16px;--type-marginalia-line:1.6;--measure-marginalia:34ch;
--space-1:5px;--space-2:12px;--space-3:20px;--space-4:28px;--space-5:40px;--space-6:56px;--space-7:76px;--space-8:104px;
--radius-image:2px;--page-max:1120px;--contents-max:760px;--rail-width:300px;--rail-left-width:200px;--gutter-column:76px;--gutter-left:48px;
--gap-heading-body:var(--space-2);--gap-paragraph:var(--space-3);--gap-block:var(--space-4);--gap-section:var(--space-6);--gap-page:var(--space-5);
--ease-standard:ease;--dur-hover:160ms;
}
:root[data-theme="dark"]{--paper-1:#1c1815;--paper-2:#241f1a;--paper-3:#332c25;--paper-4:#443a30;--ink-1:#f3ede1;--ink-2:#ddd5c5;--ink-3:#c2b8a3;--ink-4:#a89c85;--ink-5:#8f8368;--ink-6:#756a54;--ink-7:#4c4335;--copper:#c07f52}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--paper-1:#1c1815;--paper-2:#241f1a;--paper-3:#332c25;--paper-4:#443a30;--ink-1:#f3ede1;--ink-2:#ddd5c5;--ink-3:#c2b8a3;--ink-4:#a89c85;--ink-5:#8f8368;--ink-6:#756a54;--ink-7:#4c4335;--copper:#c07f52}}
*{box-sizing:border-box}
html,body{margin:0;padding:0;max-width:100%;overflow-x:clip}
html{scroll-behavior:smooth}
body{background:var(--surface-page);color:var(--text-body);font-family:var(--font-body);font-size:var(--type-body-size);line-height:var(--type-body-line);transition:background var(--dur-hover) var(--ease-standard),color var(--dur-hover) var(--ease-standard)}
a{color:inherit}a:hover{color:var(--link-hover)}
:focus-visible{outline:2px solid var(--copper);outline-offset:3px}
h1,h2,h3{font-family:var(--font-display);font-weight:400;color:var(--text-display)}
.skip{position:absolute;left:-9999px}.skip:focus{left:var(--space-3);top:var(--space-3);z-index:20;background:var(--surface-page);padding:var(--space-2) var(--space-3);border:1px solid var(--rule-structural)}
.mono{font-family:var(--font-mono);text-transform:uppercase;letter-spacing:var(--type-label-track);font-size:var(--type-label-size);color:var(--text-label)}
.mono.sm{font-size:var(--type-label-size-sm);letter-spacing:var(--type-label-track-sm)}
.mono.lg{letter-spacing:var(--type-label-track-lg)}
.mono.faint{color:var(--text-faint)}
.page{max-width:calc(var(--rail-left-width) + var(--contents-max));margin:0 auto;padding:var(--space-7) var(--space-5) var(--space-8)}
/* hero */
.hero{margin:0 0 var(--gap-page)}
.hero-eyebrow{display:flex;align-items:center;gap:var(--space-2);margin-bottom:var(--space-4)}
.hero-glyph{flex-shrink:0;opacity:.9}
.hero h1{font-size:var(--type-entry-size);line-height:var(--type-entry-line);margin:0 0 var(--space-3);max-width:var(--measure-lead)}
.hero .thesis{font-style:italic;font-size:var(--type-lead-size);line-height:var(--type-lead-line);color:var(--text-lead);margin:0 0 var(--space-4);max-width:var(--measure-lead)}
.hero .lead{margin:0 0 var(--space-4);max-width:var(--measure-prose)}
.hero .meta-row{display:flex;gap:var(--space-4);flex-wrap:wrap;padding-top:var(--space-3);border-top:1px solid var(--rule-hairline)}
/* tldr */
.tldr{margin:0 0 var(--gap-page);border-top:1px solid var(--rule-structural);border-bottom:1px solid var(--rule-structural);padding:var(--gap-block) 0}
.tldr ul{margin:var(--gap-heading-body) 0 0;padding-left:1.1em}
.tldr li{margin-bottom:var(--space-2)}.tldr li:last-child{margin-bottom:0}
/* student guide */
.student-guide{max-width:var(--contents-max);margin:0 auto var(--gap-page);padding:var(--gap-block) 0;border-bottom:1px solid var(--rule-structural);scroll-margin-top:var(--space-4)}
.student-guide-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:var(--space-2);margin-bottom:var(--space-2)}
.student-guide-head .mono:last-child{margin-left:auto}
.student-guide h2{font-size:var(--type-h2-size);line-height:var(--type-h2-line);margin:0 0 var(--gap-heading-body)}
.student-guide>p{margin:0;max-width:var(--measure-prose)}
.student-guide-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 var(--space-5);margin-top:var(--gap-block)}
.student-guide-card{min-width:0;padding:var(--space-3) 0;border-top:1px solid var(--rule-hairline)}
.student-guide-card h3{margin:var(--space-1) 0 var(--space-1);font-size:18px;line-height:1.35;font-weight:500}
.student-guide-card p{margin:0;max-width:none;font-size:15px;line-height:1.62;color:var(--text-support)}
.student-guide-card a{color:var(--text-label);text-decoration:none;border-bottom:1px solid var(--rule-hairline);overflow-wrap:anywhere}
.student-guide-card a:hover,.student-guide-card a:focus-visible{color:var(--copper);border-bottom-color:var(--copper)}
/* frame */
.frame{display:grid;grid-template-columns:var(--rail-left-width) minmax(0,var(--contents-max));max-width:calc(var(--rail-left-width) + var(--contents-max));margin:0 auto}
.leftnav{padding-right:var(--gutter-left)}
.leftnav-inner{position:sticky;top:var(--space-6);display:flex;flex-direction:column;gap:var(--space-2);max-height:calc(100vh - var(--space-6) * 2);overflow-y:auto;scrollbar-width:thin}
.leftnav .nav-part{margin-top:var(--space-3);padding-top:var(--space-2);border-top:1px solid var(--rule-hairline)}
.leftnav-inner>.mono{margin-bottom:var(--space-1)}
.leftnav a{display:flex;gap:var(--space-2);align-items:baseline;text-decoration:none;color:var(--text-support);transition:color var(--dur-hover) var(--ease-standard)}
.leftnav a:hover{color:var(--text-display)}
.leftnav a .t{font-family:var(--font-body);font-size:14px;line-height:1.4}
.leftnav a.start-link{margin-bottom:var(--space-2);padding-bottom:var(--space-2);border-bottom:1px solid var(--rule-hairline);color:var(--text-display)}
.leftnav a.start-link .mono{color:var(--copper)}
.content{min-width:0}
.content h2{font-size:var(--type-h2-size);line-height:var(--type-h2-line);margin:0 0 var(--gap-heading-body)}
.content h3{font-size:var(--type-h3-size);line-height:var(--type-h3-line);font-weight:500;margin:var(--gap-block) 0 var(--gap-heading-body)}
.content p{margin:0 0 var(--gap-paragraph);max-width:var(--measure-prose)}
.content>section{padding-top:var(--gap-section);border-top:1px solid var(--rule-structural)}
.content>section:first-of-type{border-top:none;padding-top:0}
.hero h1{max-width:var(--measure-lead)}
.content .num{display:block;margin-bottom:var(--space-1)}
.margin-note{margin:var(--gap-block) 0;padding:var(--space-3) 0 var(--space-3) var(--space-4);border-left:1px solid var(--rule-structural);max-width:var(--measure-prose)}
.margin-thought{font-style:italic;font-size:var(--type-marginalia-size);line-height:var(--type-marginalia-line);color:var(--text-lead);margin:0}
.margin-thought .tag{display:block;margin-bottom:var(--space-2);font-style:normal}
/* figures */
.figure-block{margin:var(--gap-block) 0;max-width:100%}
.figure-block svg{display:block;max-width:100%;height:auto}
.figure-block figcaption{margin-top:var(--space-3);max-width:var(--measure-prose);font-size:var(--type-support-size);line-height:var(--type-support-line);color:var(--text-support)}
.figure-block figcaption .fig-no{display:block;margin-bottom:var(--space-1)}
/* callout */
.callout{border-top:1px solid var(--rule-structural);border-bottom:1px solid var(--rule-structural);padding:var(--gap-block) 0;margin:var(--gap-block) 0;max-width:var(--measure-prose)}
.callout>.mono{display:block;margin-bottom:var(--space-2)}
.callout p:last-child{margin-bottom:0}
/* signals */
.signal{display:grid;grid-template-columns:44px minmax(0,1fr);gap:var(--space-2);padding:var(--space-4) 0;border-bottom:1px solid var(--rule-hairline);max-width:var(--measure-prose)}
.signal:last-of-type{border-bottom:none}
.signal h3{margin:var(--space-1) 0 var(--space-1);font-size:var(--type-h3-size);line-height:var(--type-h3-line)}
.signal p{margin:0;color:var(--text-support);font-size:16px;line-height:1.62}
/* category bars */
.category-bars{display:flex;flex-direction:column;margin:var(--gap-block) 0;max-width:var(--measure-prose)}
.category-bar{display:grid;grid-template-columns:minmax(0,215px) minmax(0,1fr) 34px;align-items:center;gap:var(--space-3);background:none;border:0;border-bottom:1px solid var(--rule-hairline);padding:var(--space-2) 0;text-align:left;cursor:pointer;color:inherit;font:inherit;transition:color var(--dur-hover) var(--ease-standard)}
.category-bar i{display:block;height:2px;background:linear-gradient(90deg,var(--ink-4) var(--w),var(--rule-hairline) var(--w))}
.category-bar:last-child{border-bottom:none}
.category-bar b{text-align:right;color:var(--text-support);font-weight:400}
.category-bar:hover .mono,.category-bar:hover b{color:var(--text-display)}
.category-bar[aria-pressed=true] b{color:var(--text-display)}
.category-bar[aria-pressed=true] i{background:linear-gradient(90deg,var(--ink-3) var(--w),var(--rule-hairline) var(--w));height:3px}
.category-bar[aria-pressed=true] .mono{color:var(--text-display)}
.category-bar[aria-pressed=true]:before{content:'';position:absolute;left:-14px;top:50%;width:5px;height:5px;margin-top:-2.5px;border-radius:50%;background:var(--copper)}
.category-bar{position:relative}
/* explorer */
.controls{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr) minmax(0,1fr);gap:var(--space-3);margin:var(--gap-block) 0;padding-bottom:var(--gap-block);border-bottom:1px solid var(--rule-structural)}
.controls input,.controls select{width:100%;font-family:var(--font-body);font-size:15px;color:var(--text-body);background:transparent;border:0;border-bottom:1px solid var(--rule-structural);padding:var(--space-2) 0;border-radius:0}
.controls input::placeholder{color:var(--text-support)}
input[type=search]::-webkit-search-cancel-button{-webkit-appearance:none;appearance:none}
.explorer-count{display:block;margin-top:var(--space-2)}
.empty-state{margin:var(--gap-block) 0;padding:var(--space-4) 0;border-top:1px solid var(--rule-structural);border-bottom:1px solid var(--rule-structural);color:var(--text-support);max-width:var(--measure-prose)}
.empty-state button{font:inherit;background:none;border:0;padding:0;color:var(--copper);border-bottom:1px solid var(--rule-hairline);cursor:pointer}
.empty-state button:hover{border-bottom-color:var(--copper)}
.record{display:grid;grid-template-columns:40px minmax(0,1fr) 120px;gap:var(--space-3);padding:var(--space-4) 0;border-bottom:1px solid var(--rule-hairline)}
.record[hidden]{display:none}
.record-body{min-width:0}
.record-kicker{margin:0 0 var(--space-1);font-size:14px;line-height:1.45;color:var(--text-support)}
.record-body h3{margin:0 0 var(--space-2);font-size:20px;line-height:1.32;font-weight:500}
.record-status{margin:0 0 var(--space-2);font-style:italic;color:var(--text-lead);font-size:16px;line-height:1.55}
.record-change{margin:0;color:var(--text-support);font-size:16px;line-height:1.62}
.record-marks{display:flex;flex-direction:column;gap:var(--space-1);align-items:flex-start}
.mark-row{display:inline-flex;align-items:center;gap:6px}
.cmark{flex-shrink:0}
.record details,.ledger-item{margin-top:var(--space-3)}
.record summary,.ledger-item summary,.dossier>summary{cursor:pointer;list-style:none;display:flex;align-items:center;justify-content:space-between;gap:var(--space-2);font-family:var(--font-mono);text-transform:uppercase;letter-spacing:var(--type-label-track-sm);font-size:var(--type-label-size-sm);color:var(--text-label);padding:var(--space-2) 0;border-top:1px solid var(--rule-hairline)}
.record summary::-webkit-details-marker,.ledger-item summary::-webkit-details-marker,.dossier>summary::-webkit-details-marker{display:none}
.record summary:after,.ledger-item summary:after,.dossier>summary:after{content:'+';font-family:var(--font-mono);color:var(--text-faint);margin-left:auto}
.record details[open] summary:after,.ledger-item[open] summary:after,.dossier[open]>summary:after{content:'\\2212'}
.record summary:hover,.ledger-item summary:hover,.dossier>summary:hover{color:var(--text-display)}
.record details[open] summary,.ledger-item[open] summary,.dossier[open]>summary{color:var(--text-display)}
.record dl{margin:var(--space-2) 0 0;display:flex;flex-direction:column;gap:var(--space-4)}
.dossier-field dt{font-family:var(--font-mono);text-transform:uppercase;letter-spacing:var(--type-label-track-sm);font-size:var(--type-label-size-sm);color:var(--text-label);margin-bottom:var(--space-1)}
.dossier-field dd{margin:0;font-size:16px;line-height:1.62;color:var(--text-support);max-width:var(--measure-prose)}
.source-links{margin:var(--space-3) 0 var(--space-1);display:flex;flex-wrap:wrap;gap:var(--space-2);align-items:center}
.source-links a{font-family:var(--font-mono);font-size:var(--type-label-size-sm);letter-spacing:var(--type-label-track-sm);text-decoration:none;color:var(--text-label);border-bottom:1px solid var(--rule-hairline)}
.source-links a:hover,.source-links a:focus-visible{color:var(--copper);border-bottom-color:var(--copper)}
.machine-id{margin:0;overflow-wrap:anywhere}
/* watch */
.watch-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 var(--space-5)}
.watch{display:grid;grid-template-columns:40px minmax(0,1fr);gap:var(--space-2);padding:var(--space-4) 0;border-bottom:1px solid var(--rule-hairline);min-width:0}
.watch>div{min-width:0}
.watch h3{margin:0 0 var(--space-1);font-size:18px;line-height:1.3;font-weight:500}
.watch p{margin:0 0 var(--space-2);color:var(--text-support);font-size:15px;line-height:1.55;overflow-wrap:anywhere}
.watch-link{font-family:var(--font-mono);font-size:var(--type-label-size-sm);letter-spacing:var(--type-label-track-sm);text-transform:uppercase;text-decoration:none;color:var(--text-label);overflow-wrap:anywhere}
.watch-link:hover,.watch-link:focus-visible{color:var(--copper)}
.watch-pending{color:var(--text-faint)}
.watch .watch-followup{margin:var(--space-2) 0 0}.watch-followup a{text-decoration:none;color:var(--text-label);border-bottom:1px dashed var(--ink-6)}.watch-followup a:hover,.watch-followup a:focus-visible{color:var(--copper)}
/* rubric + method */
.rubric-row{display:grid;grid-template-columns:16px minmax(0,1fr);gap:var(--space-2);padding:var(--space-3) 0;border-bottom:1px solid var(--rule-hairline);max-width:var(--measure-prose)}
.rubric-row .cmark{margin-top:6px}
.rubric-row p{margin:var(--space-1) 0 0;font-size:16px;line-height:1.6;color:var(--text-support)}
.method-item{padding:var(--space-3) 0;border-bottom:1px solid var(--rule-hairline);max-width:var(--measure-prose)}
.method-item h3{margin:0 0 var(--space-1);font-size:18px;font-weight:500}
.method-item p{margin:0;font-size:16px;line-height:1.62;color:var(--text-support)}
/* provenance */
.key{margin:var(--gap-block) 0;max-width:var(--measure-prose);border-top:1px solid var(--rule-structural);border-bottom:1px solid var(--rule-structural)}
.key-row{display:grid;grid-template-columns:30px minmax(0,1fr);gap:var(--space-3);padding:var(--space-3) 0;border-bottom:1px solid var(--rule-hairline)}
.key-row:last-child{border-bottom:none}
.key-row strong{font-weight:500;color:var(--text-display)}
.key-row p{margin:2px 0 0;font-size:15px;line-height:1.55;color:var(--text-support)}
.glyph{display:block;flex-shrink:0}
.stages{margin:var(--gap-block) 0;max-width:var(--measure-prose)}
.stage{display:grid;grid-template-columns:30px minmax(0,1fr);gap:var(--space-3);padding:var(--space-3) 0;border-bottom:1px solid var(--rule-hairline)}
.stage[data-bridge=true] .stage-mark{border-left:1px dashed var(--ink-5);margin-left:-8px;padding-left:7px}
.stage-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:var(--space-2);margin:0 0 var(--space-1)}
.stage-head strong{font-weight:500;color:var(--text-display)}
.stage-body p:last-child{margin:0;font-size:15px;line-height:1.6;color:var(--text-support)}
/* ledger */
.ledger{max-width:var(--measure-prose)}
.ledger-item{margin:0;border-bottom:1px solid var(--rule-hairline)}
.ledger-item summary{border-top:none}
.ledger-item .ledger-title{flex:1;font-family:var(--font-body);text-transform:none;letter-spacing:0;font-size:16px;color:var(--text-body);overflow-wrap:anywhere}
.ledger-item p{margin:0 0 var(--space-2);font-size:15px;line-height:1.6;color:var(--text-support)}
.ledger-item p:last-child{margin-bottom:var(--space-3)}
/* tables */
.wide{width:100%;margin-top:var(--gap-section);padding-top:var(--gap-section);border-top:1px solid var(--rule-structural)}
.wide h2{font-family:var(--font-display);font-weight:400;font-size:var(--type-h2-size);line-height:var(--type-h2-line);color:var(--text-display);margin:0 0 var(--gap-heading-body)}
.wide>p{max-width:var(--measure-prose)}
.sources-wrap{max-width:100%;min-width:0;overflow-x:auto}
table.data{width:100%;border-collapse:collapse;margin:var(--gap-block) 0;font-family:var(--font-body);font-size:15px;line-height:1.5}
table.data th,table.data td{text-align:left;padding:var(--space-2) var(--space-3) var(--space-2) 0;border-bottom:1px solid var(--rule-hairline);vertical-align:top}
table.data th{font-family:var(--font-mono);text-transform:uppercase;letter-spacing:var(--type-label-track-sm);font-size:var(--type-label-size-sm);color:var(--text-label);font-weight:400;border-bottom:1px solid var(--rule-structural);white-space:nowrap;position:sticky;top:0;background:var(--surface-page);z-index:1}
table.data td strong{display:block;font-weight:500;color:var(--text-display)}
table.data td span{display:block;color:var(--text-support);font-size:14px}
table.data td a{font-family:var(--font-mono);font-size:var(--type-label-size-sm);letter-spacing:var(--type-label-track-sm);color:var(--text-label);text-decoration:none}
table.data td a:hover,table.data td a:focus-visible{color:var(--copper)}
.source-search{width:100%;max-width:var(--measure-prose);font-family:var(--font-body);font-size:15px;color:var(--text-body);background:transparent;border:0;border-bottom:1px solid var(--rule-structural);padding:var(--space-2) 0;border-radius:0}
/* closing */
.closing{max-width:var(--contents-max);margin:var(--gap-section) 0 0 auto;padding-top:var(--gap-section);border-top:1px solid var(--rule-structural)}
.closing h2{font-size:var(--type-h2-size);line-height:var(--type-h2-line);margin:0 0 var(--gap-heading-body)}
.closing p{max-width:var(--measure-prose)}
.colophon{width:100%;margin-top:var(--gap-section);padding-top:var(--gap-block);border-top:1px solid var(--rule-hairline);display:flex;gap:var(--space-4);flex-wrap:wrap}
/* theme toggle */
.theme-toggle{position:fixed;bottom:var(--space-4);right:var(--space-4);display:inline-flex;align-items:center;gap:var(--space-1);background:var(--surface-page);border:1px solid var(--rule-hairline);cursor:pointer;padding:var(--space-2) var(--space-3);color:var(--text-label);font-family:var(--font-mono);text-transform:uppercase;letter-spacing:var(--type-label-track-sm);font-size:var(--type-label-size-sm);z-index:10}
.theme-toggle:hover{color:var(--text-display)}
${LIVING_CSS}${FIGURES_CSS}@media(max-width:980px){
.frame{grid-template-columns:minmax(0,1fr)}
.leftnav{display:none}
.closing{margin-left:0}
.wide,.colophon{width:100%}
.watch-grid{grid-template-columns:minmax(0,1fr)}
}
@media(max-width:640px){
:root{--type-entry-size:34px;--type-h2-size:25px;--type-body-size:17px}
.page{padding:var(--space-5) var(--space-3) var(--space-7)}
.theme-toggle{position:absolute;top:var(--space-2);right:var(--space-2);bottom:auto}
.student-guide-head .mono:last-child{width:100%;margin-left:0}
.student-guide-grid{grid-template-columns:minmax(0,1fr)}
.controls{grid-template-columns:minmax(0,1fr)}
.record{grid-template-columns:minmax(0,1fr)}
.record-index{display:none}
.record-marks{flex-direction:row;flex-wrap:wrap;gap:var(--space-3);margin:0 0 var(--space-2);order:-1}
.category-bar{grid-template-columns:minmax(0,1fr) 34px;grid-template-areas:'label count' 'bar bar';gap:var(--space-1) var(--space-2)}
.category-bar .mono{grid-area:label}
.category-bar b{grid-area:count}
.category-bar i{grid-area:bar}
.signal,.watch{grid-template-columns:minmax(0,1fr)}
}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}*,*:before,*:after{animation:none!important;transition:none!important}}
@media print{
.theme-toggle,.leftnav,.controls{display:none!important}
body{background:#fff;color:#000}
.frame{grid-template-columns:1fr}
.record,.watch,.signal{break-inside:avoid}
.record details,.ledger-item{display:block}
.record details>*,.ledger-item>*{display:block}
.sources-wrap{overflow:visible}
a[href^=http]:after{content:' [' attr(href) ']';font-size:8px;word-break:break-all}
}
</style></head><body data-event-count="${data.events.length}" data-baseline-count="${data.baselines.length}" data-record-count="${records.length}" data-source-count="${data.sources.length}" data-watch-count="${data.watchlist.length}" data-briefing-count="${briefings.length}" data-register-count="${living.register.length}" data-register-unverified-count="${livingFacts.registerUnverified}" data-backfill-count="${living.backfill.events.length}" data-followup-count="${livingFacts.followupTotal}" data-punjab-event-count="${living.punjab.events.length}" data-promise-count="${living.punjab.promises.length}" data-living-as-of="${living.asOf}">
<a class="skip" href="#main">Skip to report</a>
<button class="theme-toggle" id="themeToggle" type="button" aria-label="Toggle dark mode" aria-pressed="false">Dark</button>
<main id="main" tabindex="-1"><div class="page">

<div class="frame">
<nav class="leftnav" aria-label="Contents">
  <div class="leftnav-inner"><span class="mono sm faint">Contents</span><a class="start-link" href="#student-guide"><span class="mono sm">Start</span><span class="t">For students</span></a><a href="#reading-guide"><span class="mono sm">↔</span><span class="t">On paper, and what runs</span></a>${contentsNav}</div>
</nav>

<div class="content">

<header class="hero">
  <div class="hero-eyebrow">
    <svg class="hero-glyph" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="var(--ink-5)" stroke-width="1"/><ellipse cx="12" cy="12" rx="11" ry="4.5" fill="none" stroke="var(--ink-7)" stroke-width=".9"/><circle cx="23" cy="12" r="1.6" fill="var(--copper)"/></svg>
    <span class="mono">Entry III — Project — Pakistan AI Policy Observatory</span>
  </div>
  <p class="masthead"><span class="mono">Living edition · last updated ${esc(asOfLong)}</span><span class="mono faint">Verified window ${esc(periodLabel)} · retrospective backfill to ${esc(asOfLong)}</span></p>
  <h1>Pakistan’s AI policy is becoming infrastructure. Almost none of it can be shown to run.</h1>
  <p class="thesis">Fifteen days of verified record produced ${records.length} entries. ${publishedRung.total} are published rules. ${operatingRung.total} claim something is operating — and ${operatingRung.byConfidence.High === 0 ? `not one of those ${operatingRung.total} carries high confidence` : `only ${spell(operatingRung.byConfidence.High)} of those ${operatingRung.total} carries high confidence`}.</p>
  <p class="lead">This is a source-bounded reading of what Pakistan’s state actually did on AI, data and digital infrastructure between ${dayMonth(start)} and ${dayMonth(end)} ${end.getUTCFullYear()}. Every record is placed on the rung its own stated status puts it on, scored for evidence quality, and shown next to the source that supports it. Where the evidence stops, the record stops.</p>
  <p class="lead">This living edition sets that record beside the state’s policy on paper — ${livingFacts.registerTotal} instruments from the PakTechPolicy register — and carries it forward to ${asOfLong} with a labelled retrospective backfill and a lane for the Punjab Office of AI. The verified window stays exactly as it was; everything after it is marked as compiled after the fact.</p>
  <div class="meta-row">
    <span class="mono">Verified window — ${esc(periodLabel)} UTC</span>
    <span class="mono">Search cutoff — ${esc(cutoffLabel)}</span>
    <span class="mono">Backfill — ${esc(formatDate(living.backfill.window.from, 'day'))}–${esc(asOfLong)}, retrospective</span>
    <span class="mono">Status — source-bounded, not a census</span>
  </div>
</header>

<div class="tldr">
  <span class="mono lg">The short version</span>
  <ul>
    <li>Of ${records.length} verified records, only <strong>${publishedRung.total}</strong> are published, operative instruments. <strong>${rungRows.find(r=>r.key==='signalled').total}</strong> are still announcements, drafts or meetings.</li>
    <li><strong>${rungRows.find(r=>r.key==='procuring').total}</strong> procurements are in flight. <strong>No award</strong> was verified inside the window.</li>
    <li>${dominant(operatingRung) ? `Every one of the <strong>${operatingRung.total}</strong> records claiming something is running is ${dominant(operatingRung)} confidence.` : `Only <strong>${operatingRung.byConfidence.High}</strong> of the ${operatingRung.total} records claiming something is running is High confidence.`} ${dominant(publishedRung) ? `Every one of the <strong>${publishedRung.total}</strong> published rules is ${dominant(publishedRung)}.` : `<strong>${publishedRung.byConfidence.High}</strong> of the ${publishedRung.total} published rules are High.`}</li>
    <li>Monitoring coverage was <strong>${coverageShare.toFixed(2)}%</strong> of the observed span — ${briefings.length} briefing units against ${number(audit.nominal_expected_briefings_for_exactly_15_days_at_15_minute_cadence)} nominal intervals.</li>
    <li>Absence is not evidence: a consequential 1 September cyber MoU was missed by the corpus entirely and recovered only by verification search.</li>
  </ul>
  <span class="mono lg tldr-sub">Since then — living edition, ${esc(asOfLong)}</span>
  <ul>
    <li>On paper, the register holds <strong>${livingFacts.registerTotal}</strong> instruments across ${livingFacts.registerDomains} domains; <strong>${livingFacts.registerUnverified}</strong> are carried as Unverified because their current status could not be established from an opened official source.</li>
    <li>A retrospective backfill adds <strong>${livingFacts.backfillTotal}</strong> events from ${esc(formatDate(living.backfill.window.from, 'day'))} to ${esc(asOfLong)}: ${['High','Medium','Low'].map(c => `${livingFacts.backfillByConfidence[c] || 0} ${c.toLowerCase()}`).join(', ')} confidence. It was compiled in one pass, not monitored as it happened.</li>
    <li>Of the <strong>${livingFacts.followupTotal}</strong> watchlist items followed up, ${Object.entries(livingFacts.followupByStatus).sort(([a],[b]) => a < b ? -1 : 1).map(([s, n]) => `${n} ${s.charAt(0).toLowerCase()}${s.slice(1)}`).join('; ')}.</li>
    <li>Punjab’s AI Roadmap timeline set <strong>${livingFacts.promiseTotal}</strong> dated milestones; as of ${esc(asOfLong)}, ${Object.entries(livingFacts.promiseByStatus).sort(([a],[b]) => a < b ? -1 : 1).map(([s, n]) => `${n} ${s.replace(/ as of .*/, '').toLowerCase()}`).join(', ')} in the sources opened. Not evidenced is a gap in the record, not proof of non-delivery.</li>
  </ul>
</div>

<section class="student-guide" id="student-guide" aria-labelledby="student-guide-title">
  <div class="student-guide-head">
    <span class="mono lg">For students</span>
    <span class="mono sm faint">Read · test · reuse</span>
  </div>
  <h2 id="student-guide-title">A field guide to the observatory</h2>
  <p>Use this as an evidence observatory, not a news feed. No code is required: begin with one claim, follow it to the underlying source, and move into the repository only when you need the data, method or citation record.</p>

  <div class="student-guide-grid">
    <article class="student-guide-card">
      <span class="mono sm">01 · Use the report</span>
      <h3>Move from the argument to the evidence.</h3>
      <p>Read the <a href="#sec-2">lifecycle ladder</a>, then search or filter the <a href="#sec-5">evidence ledger</a>. Expand an evidence dossier to compare verified facts, source claims, confidence and unresolved issues, then follow its source IDs into the <a href="#sec-10">source register</a>.</p>
    </article>

    <article class="student-guide-card">
      <span class="mono sm">02 · Navigate GitHub</span>
      <h3>Each folder has a different job.</h3>
      <p>Start at the <a href="https://github.com/Omarzaf/PDP-2026">GitHub repository</a> and its <a href="./README.md">README</a>. <span class="mono sm">intermediate/</span> holds the reviewed data, <span class="mono sm">tools/</span> holds reproducible builders and checks, and <span class="mono sm">outputs/</span> holds reader-ready artifacts. The <a href="./intermediate/REPRODUCIBILITY.md">reproducibility note</a> explains the refresh sequence.</p>
    </article>

    <article class="student-guide-card">
      <span class="mono sm">03 · Access the data</span>
      <h3>Choose the file that matches the question.</h3>
      <p>Use the <a href="./intermediate/research_dataset.json">original-window JSON model</a> for nested, machine-readable records; the <a href="./intermediate/evidence_register.csv">evidence CSV</a> for event-level analysis; the <a href="./intermediate/source_register.csv">source CSV</a> for provenance; and the <a href="./intermediate/briefing_units.csv">briefing</a> plus <a href="./intermediate/coverage_gaps.csv">coverage</a> tables for missingness. The <a href="./intermediate/watchlist.csv">watchlist</a> records what to verify next, while the <a href="./outputs/01a0653c-96d7-7c92-918b-3975d6716164/Pakistan_AI_Policy_Monitor_Evidence_Register_and_Coverage_Log_2026-08-18_to_2026-09-03.xlsx">XLSX workbook</a> is the frozen 18 Aug–3 Sep audit layer.</p>
      <p>The living edition adds the <a href="./register/policies.json">instrument register</a> and its <a href="./register/PROVENANCE.md">import provenance</a>, the <a href="./intermediate/backfill_2026-09-03_to_2026-10-09.json">retrospective backfill and watchlist follow-ups</a>, and the <a href="./intermediate/punjab_ai_office.json">Punjab events and promises</a>. These datasets extend the web page; they do not revise the frozen report or workbook.</p>
    </article>

    <article class="student-guide-card">
      <span class="mono sm">04 · License and cite</span>
      <h3>Reuse the work without erasing its boundaries.</h3>
      <p>The <a href="./LICENSE">CC BY 4.0 license</a> applies to original report and observatory content and the derived dataset structure; original code in <span class="mono sm">tools/</span> uses the <a href="./tools/LICENSE">MIT license</a>. Linked source pages, documents and trademarks remain under their upstream terms. Use <a href="./CITATION.cff">CITATION.cff</a> for pre-release citation metadata, and do not describe it as a frozen public release until one is approved.</p>
    </article>
  </div>
</section>

${readingGuide(livingFacts, { ledgerRecords: records.length, windowLabel: `${dayMonth(start)}–${dayMonth(end)} ${end.getUTCFullYear()}` })}

${part(0)}

${registerSection(living.register, livingFacts, { num: numeral['sec-paper'], figNo: fig('register'), provenance: `branch ${living.registerSource.branch}, commit ${living.registerSource.commit}`, linkAudit })}

${part(1)}

<section id="sec-1">
  <span class="mono num">${numeral['sec-1']}.</span>
  <h2>What actually moved</h2>
  <p>Not a feed of announcements — the lifecycle changes that survived verification.</p>
  ${signalRows}
</section>

<section id="sec-2">
  <span class="mono num">${numeral['sec-2']}.</span>
  <h2>How far anything got</h2>
  <p>Every record sits somewhere between an intention and a working system. Placing all ${records.length} on the same ladder makes the shape of the period visible at once: the field is wide at the bottom and thin at the top, and the evidence thins in the opposite direction to the claims.</p>

  <figure class="figure-block">${ladderFigure}
    <figcaption><span class="mono sm fig-no">Fig. ${fig('ladder')}</span>Each point is one record, placed by the rung its own stated status describes. Filled points are high confidence, hollow medium, dashed low. ${barrenRungs.length === 1 ? 'The copper marker flags the one rung with no high-confidence record on it.' : `Copper markers flag the ${spell(barrenRungs.length)} rungs with no high-confidence record on them.`}</figcaption>
  </figure>

  ${note('On the word “operating”', `${spell(operatingRung.total).replace(/^./, c => c.toUpperCase())} records claim a facility or system is running. Not one of them carries a high-confidence rating. That gap is the finding, not a footnote to it.`)}

  <div class="callout">
    <span class="mono">The inversion</span>
    <p>${dominant(publishedRung) ? `The ${publishedRung.total} published rules are <em>all</em> ${dominant(publishedRung).toLowerCase()} confidence` : `${publishedRung.byConfidence.High} of the ${publishedRung.total} published rules are high confidence`}: a notified regulation is a document you can open. ${dominant(operatingRung) ? `The ${operatingRung.total} records claiming a facility or system is running are <em>all</em> ${dominant(operatingRung).toLowerCase()}` : `Of the ${operatingRung.total} records claiming a facility or system is running, ${operatingRung.byConfidence.High} are high confidence`}: an inauguration, a launch claim or an authority’s own report of operation is not premises-level, load-level or assurance-level evidence. The strongest claims rest on the weakest record.</p>
  </div>

  <p>This is not an accusation of overstatement. It is a measurement problem. Rules publish themselves; operation does not. Until utilisation, accepted load, staffing or independent assurance is disclosed, the top rung stays medium no matter how many ribbons are cut.</p>

  ${figs.groundLead}

  ${figs.ground}

  ${figs.corridorLead}

  ${figs.corridor}
</section>

<section id="sec-3">
  <span class="mono num">${numeral['sec-3']}.</span>
  <h2>The window we could see</h2>
  <p>The evidence base is extensive; the monitoring cadence is not. Both facts have to travel together, because the second one bounds every claim the first one can support.</p>

  <figure class="figure-block">${timelineFigure}
    <figcaption><span class="mono sm fig-no">Fig. ${fig('window')}</span>Dated records per day across the observed window (${days.length} calendar days), using the same confidence marks as Fig. ${fig('ladder')}. The lower rule carries the ${briefings.length} briefing windows in real time — the monitoring, not the events. Copper ticks mark days on which the record shows nothing: ${emptyDays.map(d => dayMonth(new Date(`${d}T00:00:00Z`))).join(', ')}. A further ${carriedIn} records are carry-in baselines or carry no single resolvable date.</figcaption>
  </figure>

  ${note('On absence', `The corpus covers ${coverageShare.toFixed(2)}% of the observed span, in ${briefings.length} bounded windows. ${gapStatement} A quiet day in the briefings is not a quiet day in the country.`)}

  ${figs.fieldLead}

  ${figs.field}
</section>

<section id="sec-4">
  <span class="mono num">${numeral['sec-4']}.</span>
  <h2>Where the state is concentrating</h2>
  <p>Counts include events and baselines. Activity is not equivalent to implementation — a domain can be busy and deliver nothing. Select a domain to carry it into the ledger below.</p>
  <div class="category-bars">${categoryBars}</div>
  ${note('Why counts are not progress', `${spell(procuringRung.total).replace(/^./, c => c.toUpperCase())} procurement records is ${spell(procuringRung.total)} procedures underway, not ${spell(procuringRung.total)} capabilities delivered. No award was verified inside the window.`)}
</section>

<section id="sec-5">
  <span class="mono num">${numeral['sec-5']}.</span>
  <h2>The evidence ledger</h2>
  <p>All ${records.length} records, unflattened. Each carries its stated status, its rung, its confidence and the sources behind it.</p>
  ${figs.orrery}
  ${note('A note on reading this', 'Every record carries the rung its own stated status places it on, next to that status verbatim. Disagree with a placement and the evidence to argue with is in the same row.')}
  <noscript><p class="mono sm">Filtering is unavailable without JavaScript; all ${records.length} records remain readable below.</p></noscript>
  <div class="controls">
    <label><span class="skip">Search records</span><input class="search" id="record-search" type="search" placeholder="Search title, institution, place, fact…"></label>
    <label><span class="skip">Filter by type</span><select class="select" id="type-filter"><option value="all">All records</option><option value="event">Events</option><option value="baseline">Baselines</option></select></label>
    <label><span class="skip">Filter by confidence</span><select class="select" id="confidence-filter"><option value="all">All confidence</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select></label>
  </div>
  <p class="explorer-count mono sm" aria-live="polite"><span id="record-count">${records.length}</span> of ${records.length} records shown</p>
  <p class="empty-state" id="record-empty" hidden>No record matches the current filters. <button type="button" id="record-reset">Clear filters</button></p>
  <div class="records">${recordRows}</div>
</section>

<section id="sec-6">
  <span class="mono num">${numeral['sec-6']}.</span>
  <h2>What would change the story</h2>
  <p>${data.watchlist.length} named triggers that turn uncertainty into a research agenda rather than a hedge. ${figs.calendarLead}</p>
  ${figs.calendar}
  <div class="watch-grid">${watches}</div>
</section>

${part(2)}

${backfillSection(living.backfill, livingFacts, { num: numeral['sec-since'], figNo: fig('backfill'), dotFor, confidenceMark, ledgerIds: living.ledgerIds, watchIds: living.watchIds, asOf: living.asOf })}

${punjabSection(living.punjab, livingFacts, { num: numeral['sec-punjab'], figNo: fig('punjab'), dotFor, confidenceMark, ledgerIds: living.ledgerIds, watchIds: living.watchIds, asOf: living.asOf })}

${part(3)}

<section id="sec-7">
  <span class="mono num">${numeral['sec-7']}.</span>
  <h2>Method and limits</h2>
  <p>The briefing corpus was a discovery index, never independent corroboration. Confidence attaches to the stated claim, not to eventual delivery.</p>
  ${rubricRows}
  ${figs.hierarchy}
  ${methodRows}
</section>

<section id="sec-8">
  <span class="mono num">${numeral['sec-8']}.</span>
  <h2>How this was made</h2>
  <p>The report asks what the state can show. It is only fair to ask the same of the report. These are the six stages the evidence passed through, marked by who drove each one: a script, a human and an AI agent working together, or a person alone. One stage carries a mark for something else — a method the record does not retain.</p>

  <div class="key">${driverKey}</div>

  <div class="stages">${stageRows}</div>

  <figure class="figure-block">${pipelineFigure}
    <figcaption><span class="mono sm fig-no">Fig. ${fig('pipeline')}</span>What happens after stage 06. One curated model generates all three artifacts — each by the script named beneath it — and all three clear the same offline checks. The copper point marks the last step, which is the only one no script performs.</figcaption>
  </figure>

  <div class="callout">
    <span class="mono">Where the agent stopped</span>
    <p>An agent can open ${data.sources.length} sources, hold a lifecycle vocabulary steady across ${records.length} records and refuse to let a handout count twice. It did not decide what was in scope, it did not recalculate the workbook in native Excel, and it did not decide to publish. Those stayed with the author, which is why the release gate ends in a person rather than a check.</p>
  </div>

  <h3>The living edition</h3>
  <p>Parts one and three did not pass through the six stages above. The register is imported byte-for-byte from the PakTechPolicy repository and is not re-researched here. The backfill and the Punjab lane were compiled in one retrospective pass on ${asOfLong}: web search, then each cited page opened directly, with official channels tried first. All three datasets are checked by their own validators — <span class="mono sm">register_contract.mjs</span> and <span class="mono sm">living_contract.mjs</span> — every time this page is built, and the page is not written if any of them fails. The DOCX and XLSX artifacts remain the frozen ${esc(periodLabel)} edition; only this page is living.</p>

  <h3>The release clock</h3>
  <p>Git and the filesystem record when files were packaged, not how long the work took. The distinction matters: the span below is wall clock, and most of it is not research.</p>

  <figure class="figure-block">${releaseFigure}
    <figcaption><span class="mono sm fig-no">Fig. ${fig('release')}</span>Local assembly and Git milestones in EDT, evenly spaced as a sequence — elapsed time is annotated rather than drawn to scale. The copper mark is the extracted Markdown, present at 23:11 with no record of the command that produced it.</figcaption>
  </figure>


  <p>Idle time, source-review labour and per-URL request times cannot be recovered from this record. Stating that is cheaper than implying a number.</p>
</section>

<section id="sec-9">
  <span class="mono num">${numeral['sec-9']}.</span>
  <h2>What was not counted</h2>
  <p>Exclusion is an explicit research decision, not disappearance. All ${data.exclusions.length} material exclusions remain inspectable.</p>
  <div class="ledger">${exclusionRows}</div>
</section>

</div>

</div>

<section class="wide" id="sec-10">
  <span class="mono num">${numeral['sec-10']}.</span>
  <h2>Source register — ${data.sources.length} assessed records</h2>
  <p>External links are inert until selected. Availability and limitations reflect the ${cutoffLong} verification cutoff.</p>
  <input id="source-search" class="source-search" type="search" placeholder="Filter publisher, document, type, availability or source ID…" aria-label="Filter source register">
  <div class="sources-wrap"><table class="data"><caption class="skip">Assessed sources, availability, and evidentiary limitations</caption><thead><tr><th scope="col">ID</th><th scope="col">Publisher / document</th><th scope="col">Type</th><th scope="col">Date</th><th scope="col">Availability</th><th scope="col">Limitation</th></tr></thead><tbody>${sourceRows}</tbody></table></div>
</section>

<section class="wide">
  <h2>Briefing provenance — ${briefings.length} observed units</h2>
  <p>Exact internal windows outrank filenames and filesystem timestamps. ${gapStatement}</p>
  <div class="sources-wrap"><table class="data"><caption class="skip">Observed briefing units and their verified UTC windows</caption><thead><tr><th scope="col">ID</th><th scope="col">Nominal date / unit</th><th scope="col">UTC window</th><th scope="col">Timing issue</th></tr></thead><tbody>${briefingRows}</tbody></table></div>
</section>

<section class="closing">
  <h2>The policy state is assembling itself in public.</h2>
  <p>The question is no longer whether Pakistan has an AI and digital-infrastructure agenda. It is whether the expanding architecture of rules, procurement, identity, data and partnerships can acquire the budgets, controls, transparency, interoperability and independent evidence required to become accountable capacity.</p>
  <p>On this record, the rules are arriving faster than the proof that anything built under them works.</p>
</section>

<div class="colophon">
  <span class="mono sm">Verified 15-Day Monitoring Report — ${esc(periodLabel)} UTC</span>
  <span class="mono sm">Comprehensive within supplied files</span>
  <span class="mono sm">Living edition — last updated ${esc(asOfLong)}; backfill retrospective</span>
  <span class="mono sm faint">MMXXVI</span>
</div>

</div></main>
<script>
(function(){
var root=document.documentElement,btn=document.getElementById('themeToggle');
function apply(theme){root.setAttribute('data-theme',theme);btn.textContent=theme==='dark'?'Light':'Dark';btn.setAttribute('aria-pressed',String(theme==='dark'));}
apply(root.getAttribute('data-theme')==='dark'?'dark':'light');
btn.addEventListener('click',function(){var next=root.getAttribute('data-theme')==='dark'?'light':'dark';apply(next);try{localStorage.setItem('mmm-theme',next);}catch(e){}});
})();
(function(){
var cards=[].slice.call(document.querySelectorAll('[data-record]')),count=document.querySelector('#record-count'),q=document.querySelector('#record-search'),type=document.querySelector('#type-filter'),conf=document.querySelector('#confidence-filter'),category='all';
var empty=document.querySelector('#record-empty'),reset=document.querySelector('#record-reset');
function filter(){var term=q.value.trim().toLowerCase(),shown=0;cards.forEach(function(card){var yes=(!term||card.dataset.search.indexOf(term)>-1)&&(type.value==='all'||card.dataset.type===type.value)&&(conf.value==='all'||card.dataset.confidence===conf.value)&&(category==='all'||card.dataset.category===category);card.hidden=!yes;if(yes)shown++;});count.textContent=shown;empty.hidden=shown!==0;}
reset.addEventListener('click',function(){q.value='';type.value='all';conf.value='all';category='all';document.querySelectorAll('[data-category-button]').forEach(function(x){x.setAttribute('aria-pressed','false');});filter();q.focus();});
[q,type,conf].forEach(function(el){el.addEventListener(el===q?'input':'change',filter);});
[].slice.call(document.querySelectorAll('[data-category-button]')).forEach(function(btn){btn.addEventListener('click',function(){var next=btn.dataset.categoryButton;category=category===next?'all':next;document.querySelectorAll('[data-category-button]').forEach(function(x){x.setAttribute('aria-pressed',String(x===btn&&category!=='all'));});filter();document.querySelector('#sec-5').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});});});
var sq=document.querySelector('#source-search'),rows=[].slice.call(document.querySelectorAll('[data-source]'));
sq.addEventListener('input',function(){var t=sq.value.trim().toLowerCase();rows.forEach(function(r){r.hidden=!!t&&r.dataset.search.indexOf(t)===-1;});});
function reveal(id){var el=document.getElementById(id);if(!el)return;
if(el.matches('[data-record]')){if(el.hidden){q.value='';type.value='all';conf.value='all';category='all';document.querySelectorAll('[data-category-button]').forEach(function(x){x.setAttribute('aria-pressed','false');});filter();}var dossier=el.querySelector('details');if(dossier)dossier.open=true;}
if(el.matches('[data-source]')&&el.hidden){sq.value='';sq.dispatchEvent(new Event('input'));}
if(el.matches('[data-record],[data-source]')||id.indexOf('watch-')===0)el.scrollIntoView();}
function revealHash(){try{reveal(decodeURIComponent(location.hash.slice(1)));}catch(e){}}
window.addEventListener('hashchange',revealHash);
document.addEventListener('click',function(e){var link=e.target.closest&&e.target.closest('a[href^="#rec-"],a[href^="#src-"],a[href^="#watch-"]');if(link)reveal(link.getAttribute('href').slice(1));});
revealHash();
})();
${LIVING_JS}
${figuresJs(RUNGS)}
</script>
</body></html>`;

html = enhanceReaderHtml(html, {living, records, rungRows, report: data.report, briefingCount: briefings.length, sourceCount: data.sources.length, linkAudit, heroReadout: heroReadout({ records, rungRows, coverageShare, periodLabel, esc })}, {css:fs.readFileSync(path.join(root,'tools/html/reader_experience.css'),'utf8'),js:fs.readFileSync(path.join(root,'tools/html/reader_workspace.js'),'utf8')});

// Empty optional fields leave indented blank lines; keep the artifact diff-clean.
fs.writeFileSync(pagePath, html.replace(/^[ \t]+$/gm, ''));

// The named path is kept working for anyone holding that link, but as a stub
// rather than a byte-for-byte second copy of a 320 KB document.
const alias = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>Pakistan AI Policy Observatory — ${esc(periodLabel)}</title>
<link rel="canonical" href="index.html">
<meta http-equiv="refresh" content="0; url=index.html">
<meta name="robots" content="noindex">
</head><body>
<p>This report now lives at <a href="index.html">index.html</a>.</p>
<script>location.replace('index.html');</script>
</body></html>
`;
fs.writeFileSync(aliasPath, alias);
console.log(`Wrote ${path.relative(root, pagePath)} (${Buffer.byteLength(html).toLocaleString()} bytes; ${records.length} records; ${data.sources.length} sources; ${data.watchlist.length} watch items; ${data.exclusions.length} exclusions; ${briefings.length} briefings) and ${path.relative(root, aliasPath)} (${Buffer.byteLength(alias).toLocaleString()}-byte redirect)`);
console.log(`Living: register ${living.register.length} (${livingFacts.registerUnverified} unverified) · backfill ${living.backfill.events.length} + ${livingFacts.followupTotal} follow-ups · Punjab ${living.punjab.events.length} events, ${living.punjab.promises.length} promises`);
console.log(`Rungs: ${rungRows.map(r => `${r.name} ${r.total}`).join(' · ')}`);

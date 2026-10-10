// SPDX-License-Identifier: MIT
// The six explanatory figures ported from PR #3 must each render once, in the
// section that hosts it, drawn from the data and described in text.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FIGURE_IDS, SOURCE_TIERS, explanatoryFigures, tierOf } from './html/explanatory_figures.mjs';
import { esc } from './html/format.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const html = read('index.html');
const data = JSON.parse(read('intermediate/research_dataset.json'));
const records = [...data.events, ...data.baselines];
const briefingRows = read('intermediate/briefing_units.csv').trim().split(/\r?\n/).length - 1;

const figure = id => {
  const matches = [...html.matchAll(new RegExp(`<figure\\b[^>]*\\bid="${id}"[^>]*>[\\s\\S]*?</figure>`, 'g'))];
  assert.equal(matches.length, 1, `${id} renders exactly once`);
  return matches[0][0];
};
const section = id => html.match(new RegExp(`<section\\b[^>]*\\bid="${id}"[^>]*>[\\s\\S]*?</section>`))[0];
const count = (s, re) => [...s.matchAll(re)].length;

const HOME = { orrery: 'sec-5', ground: 'sec-2', corridor: 'sec-2', field: 'sec-3', calendar: 'sec-6', hierarchy: 'sec-7' };

test('each of the six PR #3 figures renders once, in its host section, with a numbered caption', () => {
  assert.deepEqual(Object.keys(FIGURE_IDS).sort(), Object.keys(HOME).sort());
  for (const [key, id] of Object.entries(FIGURE_IDS)) {
    const fig = figure(id);
    assert.ok(section(HOME[key]).includes(`id="${id}"`), `${id} sits in ${HOME[key]}`);
    assert.match(fig, /<figcaption><span class="mono sm fig-no">Fig\. \d{2} — [^<]+<\/span>/, `${id} caption`);
    assert.match(fig, /<svg\b/, `${id} draws an SVG`);
  }
});

test('every figure SVG is described in text: labelledby targets resolve to non-empty title and desc', () => {
  for (const id of Object.values(FIGURE_IDS)) {
    const svgs = [...figure(id).matchAll(/<svg\b[^>]*aria-labelledby="([^"]+)"[^>]*>([\s\S]*?)<\/svg>/g)];
    assert.ok(svgs.length >= 1, `${id} has a labelled SVG`);
    for (const [, refs, body] of svgs) {
      for (const ref of refs.split(/\s+/)) {
        assert.equal(count(html, new RegExp(`\\bid="${ref}"`, 'g')), 1, `${ref} is unique`);
        assert.match(body, new RegExp(`<(title|desc) id="${ref}">[^<]{20,}</\\1>`), `${ref} carries text`);
      }
    }
  }
});

test('figures are drawn from the data: one mark per record, source, watch item and briefing window', () => {
  const recordLinks = s => count(s, /<a class="pt" href="#rec-[^"]+"/g);
  assert.equal(recordLinks(figure(FIGURE_IDS.orrery)), records.length, 'orrery: every record is a point');
  assert.equal(recordLinks(figure(FIGURE_IDS.ground)), records.length, 'grounding: every record sits on a ring');
  assert.equal(count(figure(FIGURE_IDS.hierarchy), /<a class="pt" href="#src-/g), data.sources.length, 'hierarchy: every source');
  assert.equal(count(figure(FIGURE_IDS.calendar), /<a class="pt" href="#watch-\d{2}"/g), data.watchlist.length, 'calendar: every trigger');
  assert.equal(count(figure(FIGURE_IDS.field), /<path d="M[^"]+" fill="none" stroke="var\(--ink-2\)" stroke-width="4\.2"/g), briefingRows, 'field of view: every briefing window');
  for (const [key, list] of [['orrery', /href="#(rec-[^"]+)"/g], ['calendar', /href="#(watch-\d{2})"/g], ['hierarchy', /href="#(src-[^"]+)"/g]]) {
    for (const [, target] of figure(FIGURE_IDS[key]).matchAll(list)) assert.match(html, new RegExp(`\\bid="${target}"`), `${key} link ${target} resolves`);
  }
  const tiers = SOURCE_TIERS.map(t => data.sources.filter(s => tierOf(s) === t.key).length);
  assert.equal(tiers.reduce((a, b) => a + b, 0), data.sources.length);
  for (const [i, t] of SOURCE_TIERS.entries()) assert.ok(figure(FIGURE_IDS.hierarchy).includes(`${t.name.toUpperCase()} · ${tiers[i]}`), `${t.name} count`);
});

test('wide figures scroll inside their own region instead of widening the page', () => {
  for (const id of [FIGURE_IDS.corridor, FIGURE_IDS.calendar]) assert.match(figure(id), /<div class="fig-body scroll-x" tabindex="0" role="region" aria-label="[^"]+">/);
  assert.match(html, /\.scroll-x\{min-width:0;max-width:100%;overflow-x:auto/);
});

test('figure numbers run 01, 02, ... in the built page reading order', () => {
  const numbers = [...html.matchAll(/class="mono sm fig-no">Fig\. (\d{2})/g)].map(m => Number(m[1]));
  assert.deepEqual(numbers, numbers.map((_, i) => i + 1));
  assert.ok(numbers.length >= Object.keys(FIGURE_IDS).length);
});

/* A minimal stand-in for the build's derived reading, enough to drive the figures. */
function figureContext(mutate) {
  const d = structuredClone(data);
  mutate(d);
  const recs = [...d.events, ...d.baselines];
  const RUNGS = ['signalled', 'committed', 'procuring', 'published', 'operating'].map(key => ({ key, name: key }));
  const rungOf = r => RUNGS[recs.indexOf(r) % RUNGS.length].key;
  const CONFIDENCE = ['High', 'Medium', 'Low'];
  const rungRows = RUNGS.map(r => { const members = recs.filter(x => rungOf(x) === r.key); return { ...r, members, total: members.length, byConfidence: Object.fromEntries(CONFIDENCE.map(c => [c, members.filter(m => m.confidence === c).length])) }; });
  const categories = [...new Set(recs.map(r => r.category))];
  return {
    data: d, records: recs, RUNGS, rungRows, rungOf, CONFIDENCE, sourceMap: new Map(d.sources.map(s => [s.source_id, s])),
    briefings: [{ briefing_id: 'B<1>&', window_start_utc: '2026-08-20T14:00:00Z', window_end_utc: '2026-08-20T14:30:00Z' }],
    days: ['2026-08-18', '2026-08-19', '2026-08-20'], start: new Date('2026-08-18T00:00:00Z'), end: new Date('2026-08-20T00:00:00Z'), windowStart: '2026-08-18',
    coverageShare: 1, categoryCounts: categories.map(category => ({ category, count: recs.filter(r => r.category === category).length })),
    dotFor: (c, x, y, r = 3.4) => `<circle cx="${x}" cy="${y}" r="${r}"/>`, esc, slug: v => String(v).toLowerCase().replace(/_/g, '-'),
    month: v => ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][v.getUTCMonth()], dayMonth: v => `${v.getUTCDate()} Sep`, fig: () => '01',
  };
}

test('data text reaching the figures is escaped: watch topics, category names, briefing ids', () => {
  const ctx = figureContext(d => { d.watchlist[0].topic = 'R&D <x>'; d.watchlist[8].topic = 'R&D <x>'; d.events[0].category = 'R&D <x>'; });
  const out = Object.values(explanatoryFigures(ctx)).filter(v => typeof v === 'string').join('\n');
  assert.ok(!out.includes('<x>'), 'raw markup leaked');
  assert.ok(!out.includes('<1>'), 'raw briefing id leaked');
  assert.ok(!/R&D|R&d/.test(out), 'raw ampersand leaked');
  assert.ok(out.includes('R&amp;D &lt;x&gt;'), 'watch topic escaped');
  assert.ok(out.includes('R&amp;d &lt;x&gt;'), 'category name escaped');
  assert.ok(out.includes('data-category="r&amp;d &lt;x&gt;"'), 'category attribute escaped');
});

test('ported literals follow the data: centre count, operating caveats and the calendar span', () => {
  const ctx = figureContext(() => {});
  const op = ctx.rungRows.find(r => r.key === 'operating');
  const figs = explanatoryFigures(ctx);
  assert.ok(figs.orrery.includes(`IN USE — ${op.byConfidence.High}`));
  assert.equal(figs.orrery.includes('No record reaches it.'), op.byConfidence.High === 0);
  assert.ok(!/inside the next month/.test(figs.calendarLead));
  assert.match(figs.calendarLead, /days after the .* search cutoff/);
});

test('the orrery key filters the ledger through the workspace state, and the hero readout is computed', () => {
  const js = read('tools/html/reader_workspace.js');
  assert.match(js, /button\?\.dataset\.orbCategory\)\{remember\(\);state\.category=/);
  assert.match(js, /\[data-orb-category\]'\)\.forEach\(b=>b\.setAttribute\('aria-pressed'/);
  const readout = html.match(/<aside class="hero-readout" aria-label="The record at a glance">([\s\S]*?)<\/aside>/);
  assert.ok(readout, 'hero readout present');
  const values = [...readout[1].matchAll(/<b>([^<]+)<\/b>/g)].map(m => m[1]);
  const audit = JSON.parse(read('intermediate/audit_summary.json'));
  assert.deepEqual(values.slice(0, 1).concat(values.slice(3)), [String(records.length), `${audit.observed_strict_window_share_of_span_percent.toFixed(2)}%`]);
  assert.equal(values.length, 4);
  assert.ok(html.indexOf('<aside class="hero-readout"') > html.indexOf('<div class="tldr">'), 'readout follows the TL;DR');
});

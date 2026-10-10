// SPDX-License-Identifier: MIT
// The six explanatory figures ported from PR #3 must each render once, in the
// section that hosts it, drawn from the data and described in text.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FIGURE_IDS, SOURCE_TIERS, tierOf } from './html/explanatory_figures.mjs';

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

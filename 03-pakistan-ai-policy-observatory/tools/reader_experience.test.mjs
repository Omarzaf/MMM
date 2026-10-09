import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {esc} from './html/format.mjs';
import {loadLiving} from './html/living_data.mjs';
import {STORY_COPY, DESTINATIONS, registerCells, evidenceCells, eventTimeline, originalTimeline, promiseBoard, sourceAccess} from './html/reader_experience.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const data=JSON.parse(read('intermediate/research_dataset.json'));
const living=loadLiving(root,data);
const records=[...data.events.map(r=>({...r,recordType:'Event'})),...data.baselines.map(r=>({...r,recordType:'Baseline'}))];
const html=read('index.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
const count=(s,re)=>[...s.matchAll(re)].length;
const words=s=>s.replace(/<[^>]*>/g,' ').trim().split(/\s+/).filter(Boolean).length;

test('short reading budgets are enforced, with one exact evidence destination per scene',()=>{
  assert.equal(STORY_COPY.length,5);
  for(const scene of STORY_COPY){assert.ok(words(scene.title)<=8,scene.title);assert.ok(words(scene.body)<=25,scene.id);assert.ok(ids.includes(scene.target),scene.target);assert.match(html,new RegExp('id="story-'+scene.id+'"'));}
  const tldr=html.match(/<div class="tldr">([\s\S]*?)<\/div>/)[1];
  assert.equal(count(tldr,/<li>/g),4);assert.ok(words(tldr)<=100,words(tldr));
  assert.equal(DESTINATIONS.length,5);
});

test('short-story numeric claims still agree with the unchanged populations',()=>{
  assert.equal(living.register.length,51);assert.equal(living.register.filter(r=>r.verification==='Unverified').length,9);
  assert.equal(data.events.length,36);assert.equal(data.baselines.length,16);
  assert.equal(living.backfill.events.length,16);assert.equal(living.backfill.events.filter(r=>r.confidence==='Low').length,9);
  assert.equal(living.punjab.promises.length,7);assert.equal(living.punjab.promises.filter(p=>p.status==='Partly evidenced').length,1);
  const followups=living.backfill.watchlist_followups;assert.equal(followups.length,8);
  assert.equal(followups.filter(r=>r.status==='Partly evidenced').length,2);
  assert.equal(followups.filter(r=>r.status.startsWith('No outcome')).length,5);
  assert.equal(followups.filter(r=>r.status==='Target superseded').length,1);
});

test('register cells are multi-domain membership counts, not extra instruments',()=>{
  const matrix=registerCells(living.register);const memberships=matrix.rows.flatMap(r=>r.cells.flatMap(c=>c.ids));
  assert.equal(memberships.length,83);assert.equal(new Set(memberships).size,51);
  for(const row of matrix.rows)for(const cell of row.cells)assert.deepEqual(cell.ids,living.register.filter(r=>r.domains.includes(row.domain)&&r.status===cell.status).map(r=>r.id));
  assert.match(html,/51 instruments, 83 domain memberships/);
});

test('evidence cells preserve disjoint category, confidence, and event/baseline populations',()=>{
  const cells=evidenceCells(records).flatMap(r=>r.cells);
  assert.equal(cells.flatMap(c=>c.records).length,52);
  assert.equal(new Set(cells.flatMap(c=>c.records.map(r=>r.event_id))).size,52);
  assert.equal(cells.flatMap(c=>c.records).filter(r=>r.recordType==='Event').length,36);
  assert.equal(cells.flatMap(c=>c.records).filter(r=>r.recordType==='Baseline').length,16);
  for(const c of cells)assert.ok(c.records.every(r=>r.confidence===c.confidence));
});

test('every evidence record, original source, and legacy structural anchor remains once',()=>{
  assert.equal(ids.length,new Set(ids).size,'duplicate HTML IDs');
  const expected=[...living.register.map(r=>'reg-'+r.id),...records.map(r=>'rec-'+r.event_id),...living.backfill.events.map(r=>r.id),...living.backfill.watchlist_followups.map(r=>'followup-'+r.watch_id),...living.punjab.events.map(r=>r.id),...living.punjab.promises.map(r=>r.id),...data.sources.map(r=>'src-'+r.source_id),...data.watchlist.flatMap((r,i)=>['watch-'+r.watch_id,'watch-'+String(i+1).padStart(2,'0')]),'figRt','figRd','figBt','figBd','figPt','figPd','fig1t','fig1d','fig2t','fig2d','fig3t','fig3d','fig4t','fig4d','student-guide','reading-guide',...Array.from({length:10},(_,i)=>'sec-'+(i+1))];
  for(const id of expected)assert.equal(ids.filter(x=>x===id).length,1,id);
  const missing=[...html.matchAll(/href="#([^"]+)"/g)].map(m=>m[1]).filter(id=>!ids.includes(id));
  assert.deepEqual([...new Set(missing)],[],'every plotted, source-access, and narrative hash resolves');
});

test('research summaries, verified facts and source claims remain in dossiers',()=>{
  for(const r of records)for(const field of ['what_changed','verified_facts','source_claims'])if(r[field])assert.ok(html.includes(esc(r[field])),r.event_id+':'+field);
  for(const r of living.register)assert.ok(html.includes(esc(r.summary)),r.id);
  for(const r of [...living.backfill.events,...living.punjab.events])for(const field of ['summary','verified_facts','source_claims','unresolved_issues'])if(r[field])assert.ok(html.includes(esc(r[field])),r.id+':'+field);
});

test('no-JavaScript evidence is not hidden or truncated in the generated document',()=>{
  for(const tag of html.matchAll(/<(?:article|tr)\b[^>]*(?:data-instrument|data-record|data-source|data-entry|data-promise)[^>]*>/g))assert.doesNotMatch(tag[0],/\bhidden\b/);
  assert.match(html,/<section id="research-panel"[^>]*>/);assert.doesNotMatch(html.match(/<section id="research-panel"[^>]*>/)[0],/hidden/);
  assert.equal(count(html,/class="reader-scene"/g),5);
  for(const group of ['register','implementation','updates','sources','access'])assert.equal(count(html,new RegExp('data-pager="'+group+'"','g')),1,group);
});

test('month precision stays a span and never becomes a first-of-month event claim',()=>{
  const chart=eventTimeline(living.backfill.events,'test-dates',{...living.backfill.window});
  for(const r of living.backfill.events){assert.ok(chart.includes('href="#'+r.id+'"'));if(r.date_precision==='month'){assert.ok(chart.includes(r.id+' · September 2026 · day unknown'));assert.ok(!chart.includes(r.id+' · 1 September 2026'));}}
  assert.match(chart,/3 month-precision records/);
});

test('ambiguous original dates remain explicit text and are not plotted on an invented day',()=>{
  const fixture=[{event_id:'ambiguous',normalized_event_title:'Multiple source dates',event_date:'issued 2026-08-25; posted 2026-08-27',confidence:'High'}, {event_id:'exact',normalized_event_title:'Exact date',event_date:'2026-08-26',confidence:'Medium'}];
  const chart=originalTimeline(fixture);const svg=chart.match(/<svg[\s\S]*?<\/svg>/)[0];
  assert.ok(svg.includes('#rec-exact'));assert.ok(!svg.includes('#rec-ambiguous'));assert.ok(chart.includes('issued 2026-08-25; posted 2026-08-27'));
  assert.ok(chart.includes('#rec-ambiguous'));
});

test('Punjab board keeps evidence status and the still-open October month',()=>{
  const chart=promiseBoard(living.punjab.promises,living.asOf,'test-promises');
  assert.equal(count(chart,/href="#PP-/g),7);assert.equal(count(chart,/>PARTLY EVIDENCED</g),1);assert.equal(count(chart,/>NOT EVIDENCED</g),6);
  assert.match(chart,/MONTH OPEN/);assert.match(chart,/due month still open/);
});

test('dated source-access categories use the audit, independent of source confidence',()=>{
  const audit=JSON.parse(read('intermediate/living_link_health_2026-10-09.json'));const access=sourceAccess(audit);
  assert.equal(audit.results.length,152);assert.equal(count(access,/data-access-category=/g),152);
  for(const [key,total]of Object.entries(audit.summary).filter(([key])=>audit.results.some(r=>r.category===key)))assert.equal(count(access,new RegExp('data-access-category="'+key+'"','g')),total);
  assert.match(access,/separate from claim verification or current legal status/);
  assert.match(access,/No live request/);
});

test('chart prose and source fields cannot introduce active markup',()=>{
  const chart=eventTimeline([{id:'BF-test',date:'2026-09-04',date_precision:'day',confidence:'High',title:'<img src=x onerror="bad()">'}],'test-safe',{from:'2026-09-03',to:'2026-10-09'});
  assert.doesNotMatch(chart,/<img/);assert.match(chart,/&lt;img/);
});

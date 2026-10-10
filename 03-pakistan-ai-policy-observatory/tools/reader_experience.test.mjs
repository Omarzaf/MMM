import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {esc} from './html/format.mjs';
import {LINK_AUDIT_PATH, loadLinkAudit, loadLiving} from './html/living_data.mjs';
import {DESTINATIONS, registerCells, evidenceCells, eventTimeline, originalTimeline, promiseBoard, sourceAccess, readerEntrance, readerFacts, storyCopy, evidenceMatrix, workspaceHeader} from './html/reader_experience.mjs';
import {registerSection, livingStats} from './html/living_sections.mjs';
import {utcStamp, shortDate, registerChecks, capitalise, words as numberWords} from './html/format.mjs';
const Words=n=>capitalise(numberWords(n));
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const data=JSON.parse(read('intermediate/research_dataset.json'));
const living=loadLiving(root,data);
const records=[...data.events.map(r=>({...r,recordType:'Event'})),...data.baselines.map(r=>({...r,recordType:'Baseline'}))];
const fullHtml=read('index.html');
const html=fullHtml.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'');
const audit=loadLinkAudit(root);
const auditLabel=shortDate(audit.summary.checked_at_utc)+' '+audit.summary.checked_at_utc.slice(0,4)+' audit';
// The 9 Oct snapshot stays committed as history; it is the fixture with register HTTP 404s.
const audit1009=loadLinkAudit(root,'intermediate/living_link_health_2026-10-09.json');
const rungFixture=recs=>[{key:'operating',name:'Reported running',members:recs.slice(0,6),total:6,byConfidence:{High:0,Medium:6,Low:0}}];
const ctxFor=(over={})=>({living,records,rungRows:rungFixture(records),report:data.report,briefingCount:14,sourceCount:data.sources.length,linkAudit:audit,...over});
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
const count=(s,re)=>[...s.matchAll(re)].length;
const words=s=>s.replace(/<[^>]*>/g,' ').trim().split(/\s+/).filter(Boolean).length;

test('short reading budgets are enforced, with one exact evidence destination per scene',()=>{
  const story=storyCopy(readerFacts(ctxFor()));
  assert.equal(story.length,5);
  for(const scene of story){assert.ok(words(scene.title)<=8,scene.title);assert.ok(words(scene.body)<=25,scene.id);assert.ok(ids.includes(scene.target),scene.target);assert.match(html,new RegExp('id="story-'+scene.id+'"'));}
  const tldr=html.match(/<div class="tldr">([\s\S]*?)<\/div>/)[1];
  assert.equal(count(tldr,/<li>/g),4);assert.ok(words(tldr)<=100,words(tldr));
  assert.equal(DESTINATIONS.length,5);
});

test('short-story numeric claims still agree with the unchanged populations',()=>{
  // Register counts are pinned to the import record, so a re-import updates them through PROVENANCE.md, not here.
  const [,total,verified,unverified]=read('register/PROVENANCE.md').match(/^- Records: (\d+) total, (\d+) Verified, (\d+) Unverified/m).map(Number);
  const provenance=read('register/PROVENANCE.md');
  const sha=f=>createHash('sha256').update(fs.readFileSync(path.join(root,'register',f))).digest('hex');
  for(const f of ['policies.json','content-schema.md'])assert.equal(sha(f),provenance.match(new RegExp('^- sha256 of `'+f.replace('.','\\.')+'`: `([0-9a-f]{64})`','m'))?.[1],f+' sha256 must match PROVENANCE.md');
  const domains=Number(provenance.match(/^- Records: .*\((\d+) domains\)/m)[1]);
  assert.equal(new Set(living.register.flatMap(r=>r.domains)).size,domains);
  assert.equal(living.register.length,total);assert.equal(living.register.filter(r=>r.verification==='Verified').length,verified);assert.equal(living.register.filter(r=>r.verification==='Unverified').length,unverified);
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
  const chart=originalTimeline(fixture,{start:'2026-08-18',end:'2026-09-03',briefings:14});const svg=chart.match(/<svg[\s\S]*?<\/svg>/)[0];
  assert.ok(svg.includes('#rec-exact'));assert.ok(!svg.includes('#rec-ambiguous'));assert.ok(chart.includes('issued 2026-08-25; posted 2026-08-27'));
  assert.ok(chart.includes('#rec-ambiguous'));
});

test('Punjab board keeps evidence status and the still-open October month',()=>{
  const chart=promiseBoard(living.punjab.promises,living.asOf,'test-promises');
  assert.equal(count(chart,/href="#PP-/g),7);assert.equal(count(chart,/>PARTLY EVIDENCED</g),1);assert.equal(count(chart,/>NOT EVIDENCED</g),6);
  assert.match(chart,/MONTH OPEN/);assert.match(chart,/due month still open/);
});

test('dated source-access categories use the audit, independent of source confidence',()=>{
  const access=sourceAccess(audit,{sourceCount:data.sources.length});
  assert.equal(audit.results.length,152);assert.equal(count(access,/data-access-category=/g),152);
  for(const [key,total]of Object.entries(audit.summary).filter(([key])=>audit.results.some(r=>r.category===key)))assert.equal(count(access,new RegExp('data-access-category="'+key+'"','g')),total);
  assert.match(access,/separate from claim verification or current legal status/);
  assert.match(access,/No live request/);
});

test('chart prose and source fields cannot introduce active markup',()=>{
  const chart=eventTimeline([{id:'BF-test',date:'2026-09-04',date_precision:'day',confidence:'High',title:'<img src=x onerror="bad()">'}],'test-safe',{from:'2026-09-03',to:'2026-10-09'});
  assert.doesNotMatch(chart,/<img/);assert.match(chart,/&lt;img/);
});

test('the reader TL;DR, scope line and update scene name the retrospective backfill',()=>{
  const tldr=html.match(/<div class="tldr">([\s\S]*?)<\/div>/)[1];
  assert.match(tldr,/retrospective backfill/);
  assert.match(html.match(/<p class="reader-scope">([\s\S]*?)<\/p>/)[1],/Retrospective backfill/);
  assert.match(html.match(/id="story-updates"[\s\S]*?<p class="scene-body">([\s\S]*?)<\/p>/)[1],/retrospective backfill/);
  assert.doesNotMatch(html,/retrospective update/i);
});

test('the reader hero keeps the verified search cutoff and the census disclaimer',()=>{
  const hero=html.match(/<header class="hero reader-hero">[\s\S]*?<\/header>/)[0];
  const d=new Date(data.report.search_cutoff_utc);
  const expected=`${String(d.getUTCDate()).padStart(2,'0')} ${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getUTCMonth()]} ${d.getUTCFullYear()} · ${String(d.getUTCHours()).padStart(2,'0')}:${String(d.getUTCMinutes()).padStart(2,'0')} UTC`;
  assert.equal(utcStamp(data.report.search_cutoff_utc),expected);
  assert.ok(hero.includes('Search cutoff — '+expected),expected);
  assert.ok(hero.includes('Status — source-bounded, not a census'));
});

test('register cards carry a dated warning for every source the audit could not reach',()=>{
  const card=id=>html.match(new RegExp('<article class="instrument" id="reg-'+id+'"[\\s\\S]*?</article>'))[0];
  const expected=new Map();
  for(const r of audit.results.filter(r=>r.category!=='healthy'))for(const ref of r.references.filter(x=>x.dataset==='register/policies.json')){
    const rec=living.register.find(x=>x.id===ref.record_id);
    const slot=ref.field_path.endsWith('primary_source_url')?'Primary source':'Source '+(rec.secondary_sources.indexOf(r.url)+1);
    const code=r.status?'HTTP '+r.status:'network error '+r.error_code;
    if(!expected.has(rec.id))expected.set(rec.id,[]);expected.get(rec.id).push([slot,code]);
  }
  assert.ok(expected.size>0);
  for(const [id,issues] of expected){
    const c=card(id);
    assert.equal(count(c,/data-link-warning=/g),issues.length,id);
    for(const [slot,code] of issues)assert.ok(new RegExp(slot+': [^<]*'+auditLabel+' \\('+code+'\\)').test(c),id+' '+slot+' '+code);
  }
  for(const r of living.register.filter(r=>!expected.has(r.id)))assert.equal(count(card(r.id),/data-link-warning=/g),0,r.id);
  assert.equal(LINK_AUDIT_PATH,'intermediate/living_link_health_2026-10-10.json');
  assert.match(card('punjab-transparency-rti-act-2013'),/Primary source: Link could not be checked in 10 Oct 2026 audit \(network error ETIMEDOUT\)/);
  assert.match(card('secp-cloud-adoption-guidelines-2021-draft'),/Primary source: Automated check blocked in 10 Oct 2026 audit \(HTTP 403\)/);
  assert.equal(count(card('wasl-reference-architecture-2026'),/data-link-warning=/g),0,'repaired upstream on 10 Oct 2026');
});

test('source-access rows use the same categories as their filters and only HTTP(S) links',()=>{
  const access=sourceAccess(audit,{sourceCount:data.sources.length});
  const filters=[...access.matchAll(/data-access-filter="([^"]+)"/g)].map(m=>m[1]).filter(k=>k!=='all');
  for(const key of filters)assert.equal(count(access,new RegExp('data-access-category="'+key+'"','g')),audit.summary[key],key);
  assert.doesNotMatch(access,/<span class="mono sm">(undefined)?<\/span>/);
  const bad={...audit,results:[{...audit.results[0],url:'javascript:alert(1)'}]};
  assert.throws(()=>sourceAccess(bad,{sourceCount:1}),/HTTP\(S\)/);
});

test('living numbers are computed: a perturbed population leaves no stale literal behind',()=>{
  const S=data.sources.length;
  const dropFirst=(list,pred)=>{const i=list.findIndex(pred);return list.filter((_,j)=>j!==i);};
  const register=dropFirst(living.register,r=>r.verification==='Unverified');
  const backfill={...living.backfill,events:dropFirst(living.backfill.events,e=>e.confidence==='Low'),watchlist_followups:dropFirst(living.backfill.watchlist_followups,f=>f.status.startsWith('No outcome'))};
  const punjab={...living.punjab,promises:dropFirst(living.punjab.promises,p=>p.status.startsWith('Not evidenced'))};
  const recs=dropFirst(dropFirst(dropFirst(records,r=>r.recordType==='Baseline'),r=>r.recordType==='Baseline'),r=>r.recordType==='Baseline');
  const auditLess={...audit,results:audit.results.slice(1)};
  const ctx=ctxFor({living:{...living,register,backfill,punjab},records:recs,rungRows:[{key:'operating',name:'Reported running',members:recs.slice(0,5),total:5,byConfidence:{High:0,Medium:5,Low:0}}],briefingCount:13,sourceCount:S-1,linkAudit:auditLess});
  const out=readerEntrance(ctx)+workspaceHeader(readerFacts(ctx))+evidenceMatrix(recs,readerFacts(ctx))+originalTimeline(recs,{start:'2026-08-18',end:'2026-09-03',briefings:13})+sourceAccess(auditLess,{sourceCount:S-1});
  // Every expected literal is derived from the unperturbed data, so a re-import moves the tripwire with it.
  const R=living.register.length,U=living.register.filter(r=>r.verification==='Unverified').length,N=records.length;
  const E=data.events.length,BS=data.baselines.length,B=living.backfill.events.length,BL=living.backfill.events.filter(e=>e.confidence==='Low').length;
  const P=living.punjab.promises.length,PN=living.punjab.promises.filter(p=>p.status.startsWith('Not evidenced')).length;
  const F=living.backfill.watchlist_followups.length,FN=living.backfill.watchlist_followups.filter(f=>f.status.startsWith('No outcome')).length,A=audit.results.length;
  for(const stale of [`All ${R}`,`${U} unverified`,`All ${N}`,'6 running claims',`All ${B}`,`${BL} low confidence`,`${R} INSTRUMENTS`,`${U} UNVERIFIED`,`${Words(R)} instruments`,Words(N),`${Words(B)} events`,'Six original-window',`${Words(P)} milestones`,`${Words(P)} reported promises`,`${Words(F)} watchlist`,`${Words(F)} original watch`,`${Words(FN)} watch`,`${E} events and ${BS} baselines`,`${N} RECORDS`,'14 briefing units',`All ${A}`,`checked ${A}`,`${S}-source`,`${R} instruments`,`${numberWords(U)} remain`,`adds ${B}`,`${numberWords(PN)} are not`])assert.ok(!out.includes(stale),'stale literal: '+stale);
  for(const fresh of [`All ${R-1}`,`${U-1} unverified`,`All ${N-3}`,'5 running claims',`All ${B-1}`,`${BL-1} low confidence`,`${R-1} INSTRUMENTS`,`${R-U} VERIFIED`,`${U-1} UNVERIFIED`,`${Words(R-1)} instruments`,`${Words(N-3)} original-window`,`${Words(B-1)} events`,'Five original-window',`${Words(P-1)} milestones`,`${Words(F-1)} watchlist`,`${Words(FN-1)} watch items`,`${E} events and ${BS-3} baselines`,`${N-3} RECORDS`,'13 briefing units',`All ${A-1}`,`${S-1}-source`])assert.ok(out.includes(fresh),'missing computed value: '+fresh);
  const stats=livingStats({register,backfill,punjab,asOf:living.asOf});
  const reg=registerSection(register,stats,{num:1,figNo:1,provenance:'x',linkAudit:{...audit1009,results:audit1009.results.filter(r=>r.status!==404||r.url!==audit1009.results.find(x=>x.status===404).url)}});
  assert.match(reg,/twenty-five register source URLs could not be reached, including ten that returned HTTP 404; three more returned access-protection responses/);
  const js=read('tools/html/reader_workspace.js');
  assert.doesNotMatch(js,/'[^']*\b(51|52|36|16|152|111)\b[^']*'/,'workspace script must read counts from the page');
  assert.doesNotMatch(js,/\/ 05|5 \/ 5|of 5:/);
});

test('history restore compares hashes instead of racing a timer, and hidden beats JS-only display',()=>{
  const js=read('tools/html/reader_workspace.js');
  assert.doesNotMatch(js,/setTimeout\(\(\)=>\{skipHash=false/);
  assert.match(js,/location\.hash===handledHash/);
  const css=read('tools/html/reader_experience.css');
  assert.doesNotMatch(css,/\.reader-ready \.reader-js-only\{display:flex!important\}/);
  assert.match(css,/\.reader-ready \.reader-js-only:where\(:not\(\[hidden\]\)\)\{display:flex!important\}/);
  assert.match(css,/\.reader-ready :where\(button,p\)\.reader-js-only:where\(:not\(\[hidden\]\)\)\{display:revert!important\}/);
});

test('register check dates are computed: link re-checks never extend the legal-status date',()=>{
  const checks=registerChecks(living.register);
  assert.equal(checks.statusDate,'2026-07-25');
  assert.deepEqual(checks.linkRechecks,[{date:'2026-10-10',count:15}]);
  const tldr=html.match(/<div class="tldr">([\s\S]*?)<\/div>/)[1];
  assert.match(tldr,/Legal status was last checked upstream on 25 July 2026; source links for 15 records were re-checked on 10 October 2026, not their legal status\./);
  assert.doesNotMatch(html,/last checked upstream in (July|October)/);
  assert.doesNotMatch(html,/OCTOBER STATUS SNAPSHOT/);
  assert.match(html,/51 INSTRUMENTS · JULY STATUS SNAPSHOT/);
  const sec=html.match(/<section id="sec-paper"[^>]*>[\s\S]*?<\/section>/)[0];
  assert.match(sec,/which confirms the links, not legal status\. This edition did not re-check legal status\./);
  assert.equal(count(sec,/Verified — legal status last checked upstream 25 July 2026; source links re-checked 10 October 2026|Unverified — legal status last checked upstream 25 July 2026; source links re-checked 10 October 2026/g),15);
  // With one shared date there is no re-check clause, and that single date is the status date.
  const flat=living.register.map(r=>({...r,last_verified:'2026-07-25'}));
  const f=readerFacts(ctxFor({living:{...living,register:flat}}));
  assert.deepEqual(f.linkRechecks,[]);
  const out=readerEntrance(ctxFor({living:{...living,register:flat}}));
  assert.match(out,/Legal status was last checked upstream on 25 July 2026\.<\/li>/);
  assert.doesNotMatch(out,/re-checked/);
});

test('the page reports the 10 Oct audit counts, including register URLs that still fail',()=>{
  const s=audit.summary;
  assert.equal(audit.results.length,s.source_count);
  const sec=html.match(/<section id="sec-paper"[^>]*>[\s\S]*?<\/section>/)[0];
  const reg=audit.results.filter(r=>r.references.some(x=>x.dataset==='register/policies.json'));
  const failing=reg.filter(r=>!['healthy','allowlisted-waf'].includes(r.category)).length;
  if(failing)assert.ok(sec.includes('10 October 2026 link audit</a>, '+(failing===3?'three':String(failing))+' register source URL'),'register failures must be stated');
  assert.ok(html.includes('The 10 October 2026 audit checked '+s.source_count+' unique URLs'));
  assert.ok(html.includes('living_link_health_2026-10-10.md'));
  assert.ok(!html.includes('living_link_health_2026-10-09'),'the page points at the newest snapshot only');
});

test('allowlist policy: SBP and SECP 403 are browser-confirmed; commerce.gov.pk is not allowlisted',()=>{
  const policy=JSON.parse(read('intermediate/link_health_policy.json'));
  const byHost=new Map(policy.waf_allowlist.map(e=>[e.host,e]));
  for(const host of ['www.sbp.org.pk','www.secp.gov.pk']){
    assert.ok(byHost.get(host)?.statuses.includes(403),host);
    assert.match(byHost.get(host).rationale,/2026-10-10/);
  }
  assert.ok(![...byHost.keys()].some(h=>/commerce\.gov\.pk$/.test(h)),'commerce.gov.pk was never confirmed in a browser');
});

test('an upstream verification note is shown on its register card',()=>{
  const noted=living.register.filter(r=>r.verification_note);
  assert.ok(noted.length>0,'the reconciled register carries at least one verification_note');
  for(const r of noted){const card=html.match(new RegExp('<article\\b[^>]*id="reg-'+r.id+'"[\\s\\S]*?</article>'));assert.ok(card,r.id);assert.ok(card[0].includes(esc(r.verification_note)),r.id+' note missing');}
});

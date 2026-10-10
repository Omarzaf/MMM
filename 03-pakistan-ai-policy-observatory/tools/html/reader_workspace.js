/* SPDX-License-Identifier: MIT */
/* READER_WORKSPACE_INIT: one state owner for story, evidence, filters and history. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  if (!$('story-panel') || !$('research-panel')) return;
  const destinations = {register:'sec-paper',implementation:'sec-5',updates:'sec-since',punjab:'sec-punjab',methods:'sec-10'};
  // Location lines are rendered from the data at build time; the script only moves them.
  const locations = Object.fromEntries(all('.workspace-nav [data-destination]').map(a=>[a.dataset.destination,a.dataset.location]));
  const scenes = all('.reader-scene');
  all('details').forEach((el,i)=>{if(!el.id)el.id='reader-dossier-'+i;});
  all('.reader-point,.reader-matrix a').forEach((el,i)=>{if(!el.id)el.id='reader-selection-'+i;});
  const groups = {
    register: {items:all('[data-instrument]'), controls:['reg-search','reg-domain','reg-status'], count:'reg-count', empty:'reg-empty'},
    implementation: {items:all('[data-record]'), controls:['record-search','type-filter','confidence-filter','rung-filter'], count:'record-count', empty:'record-empty'},
    updates: {items:all('#sec-since [data-entry]'), controls:['updates-confidence'], results:'updates-results'},
    sources: {items:all('[data-source]'), controls:['source-search'], results:'sources-results'},
    access: {items:all('[data-access-category]'),controls:[],results:'access-results'},
  };
  const state = {panel:'story',scene:0,destination:'register',category:'all',access:'all',pages:{register:0,implementation:0,updates:0,sources:0,access:0},emphasis:{paper:'all',operation:'all',updates:'all'}};
  const size = 12;
  let handledHash = null;
  let lastResearchScroll = 0;
  const values = () => Object.fromEntries(Object.values(groups).flatMap(g => g.controls).map(id => [id,$(id).value]));
  function snapshot() { return {readerWorkspace:true, state:JSON.parse(JSON.stringify(state)), values:values(), y:window.scrollY, hash:location.hash, researchY:lastResearchScroll, focusId:document.activeElement?.id, expanded:all('details[open]').map(el=>el.id), selected:document.querySelector('.reader-selected')?.id}; }
  function remember() { history.replaceState(snapshot(), '', location.href); }
  function matches(key, el) {
    if (key === 'register') return (!value('reg-search') || el.dataset.search.includes(value('reg-search'))) && (value('reg-domain') === 'all' || el.dataset.domains.includes('|'+value('reg-domain')+'|')) && (value('reg-status') === 'all' || el.dataset.status === value('reg-status'));
    if (key === 'implementation') return (!value('record-search') || el.dataset.search.includes(value('record-search'))) && (value('type-filter') === 'all' || el.dataset.type === value('type-filter')) && (value('confidence-filter') === 'all' || el.dataset.confidence === value('confidence-filter')) && (value('rung-filter') === 'all' || el.dataset.rung === value('rung-filter')) && (state.category === 'all' || el.dataset.category === state.category);
    if (key === 'access') return state.access==='all'||el.dataset.accessCategory===state.access;
    if (key === 'updates') return value('updates-confidence') === 'all' || el.dataset.confidence === value('updates-confidence');
    return !value('source-search') || el.dataset.search.includes(value('source-search'));
  }
  function value(id) { return $(id).value.trim().toLowerCase(); }
  function clear(key) {
    groups[key].controls.forEach(id => { const el=$(id); el.value=el.tagName==='SELECT'?'all':''; });
    if(key==='implementation') state.category='all';
    if(key==='access')state.access='all';
    state.pages[key]=0;
  }
  function renderGroup(key) {
    const g=groups[key], filtered=g.items.filter(el=>matches(key,el));
    const pages=Math.max(1,Math.ceil(filtered.length/size));
    state.pages[key]=Math.max(0,Math.min(state.pages[key],pages-1));
    const visible=new Set(filtered.slice(state.pages[key]*size,(state.pages[key]+1)*size));
    g.items.forEach(el=>{el.hidden=!visible.has(el);});
    if(g.count) $(g.count).textContent=filtered.length;
    if(g.empty) $(g.empty).hidden=filtered.length!==0;
    if(g.results) $(g.results).textContent=`${filtered.length} of ${g.items.length} ${key==='access'?'URLs':key==='sources'?'sources':'records'} match${filtered.length ? '' : '. Clear the filter to restore the records'}.`;
    const pager=document.querySelector('[data-pager="'+key+'"]');
    if(pager){pager.querySelector('[data-page-label]').textContent=`${filtered.length ? state.pages[key]*size+1 : 0}–${Math.min((state.pages[key]+1)*size,filtered.length)} of ${filtered.length} · page ${state.pages[key]+1} / ${pages}`;pager.querySelector('[data-page-step="-1"]').disabled=state.pages[key]===0;pager.querySelector('[data-page-step="1"]').disabled=state.pages[key]>=pages-1;}
    if(key==='access')all('[data-access-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.accessFilter===state.access)));
    if(key==='register') $('register-filter-status').textContent=[value('reg-domain')==='all'?'All domains':$('reg-domain').selectedOptions[0].textContent,value('reg-status')==='all'?'All statuses':$('reg-status').selectedOptions[0].textContent].join(' · ');
    if(key==='implementation') {
      $('evidence-filter-status').textContent=(state.category==='all'?'All categories':state.category.replace(/-/g,' '))+' · '+$('type-filter').selectedOptions[0].textContent+' · '+$('confidence-filter').selectedOptions[0].textContent+' · '+$('rung-filter').selectedOptions[0].textContent;
      all('[data-category-button]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.categoryButton===state.category)));
      // The orrery key is a second view of the same category filter.
      all('[data-orb-category]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.orbCategory===state.category)));
      const orrery=document.querySelector('.orrery');
      if(orrery){orrery.classList.toggle('is-focus',state.category!=='all');all('.orb-pt',orrery).forEach(p=>p.classList.toggle('on',p.dataset.category===state.category));}
      all('[data-matrix-count]').forEach(count=>{const a=count.closest('a');const n=Number(a.dataset['matrix'+(value('type-filter')==='all'?'All':value('type-filter')==='event'?'Event':'Baseline')]);count.textContent=n;a.setAttribute('aria-label',a.dataset.evidenceCategory.replace(/-/g,' ')+', '+a.dataset.evidenceConfidence+': '+n+' '+(value('type-filter')==='all'?'records':value('type-filter')+' records'));all('[data-dot-type]',a).forEach(dot=>{dot.style.display=value('type-filter')==='all'||dot.dataset.dotType===value('type-filter')?'':'none';});});
    }
  }
  function renderAll() { Object.keys(groups).forEach(renderGroup); }
  function showDestination(key) {
    state.destination=key;
    all('[data-reader-destination]').forEach(el=>{el.hidden=el.dataset.readerDestination!==key;});
    all('[data-destination]').forEach(a=>{if(a.dataset.destination===key)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
    $('workspace-select').value=key;
    $('workspace-location').textContent=locations[key];
  }
  function showPanel(panel) {
    state.panel=panel;
    $('story-panel').hidden=panel!=='story'; $('research-panel').hidden=panel!=='research';
    ['story','research'].forEach(key=>{$(key+'-tab').setAttribute('aria-selected',String(key===panel));$(key+'-tab').tabIndex=key===panel?0:-1;});
    if(panel==='research')showDestination(state.destination);
  }
  function showScene(index, announce=false) {
    state.scene=Math.max(0,Math.min(scenes.length-1,index));
    scenes.forEach((el,i)=>{el.hidden=i!==state.scene;});
    all('[data-story-index]').forEach(b=>{const on=Number(b.dataset.storyIndex)===state.scene;if(on)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');b.tabIndex=on?0:-1;});
    $('reader-progress').textContent=String(state.scene+1).padStart(2,'0')+' / '+String(scenes.length).padStart(2,'0');
    $('story-prev').disabled=state.scene===0;
    $('story-next').textContent=state.scene===scenes.length-1?'Explore the evidence →':'Next →';
    $('story-completion').textContent=state.scene===scenes.length-1?'Story complete · '+scenes.length+' / '+scenes.length:'Policy → evidence → limits';
    if(announce)$('reader-announce').textContent='Scene '+(state.scene+1)+' of '+scenes.length+': '+scenes[state.scene].querySelector('h2').textContent;
    renderEmphasis();
  }
  function renderEmphasis() {
    all('[data-story-emphasis]').forEach(b=>b.setAttribute('aria-pressed',String(state.emphasis[b.dataset.scene]===b.dataset.storyEmphasis)));
    all('[data-story-mark]').forEach(mark=>{const choice=state.emphasis[mark.dataset.storyMark]||'all';mark.classList.toggle('reader-muted',choice!=='all'&&mark.dataset.highlight!==choice);});
  }
  function parentDestination(el) { return el.closest('[data-reader-destination]')?.dataset.readerDestination || (el.closest('#research-panel')?'methods':null); }
  function revealRecord(target) {
    for(const [key,g] of Object.entries(groups)){
      const row=g.items.find(el=>el===target||el.contains(target));
      if(!row)continue;
      if(!matches(key,row))clear(key);
      const filtered=g.items.filter(el=>matches(key,el));
      state.pages[key]=Math.floor(filtered.indexOf(row)/size);
      renderGroup(key);
      row.classList.add('reader-selected');
      const details=row.querySelector('details');if(details)details.open=true;
    }
    for(let el=target;el&&el!==document.body;el=el.parentElement)if(el.tagName==='DETAILS')el.open=true;
    if(target.matches('[data-promise],[data-entry],[data-followup]')){const details=target.querySelector('details');if(details)details.open=true;target.classList.add('reader-selected');}
  }
  function focusTarget(target) {
    const focus=target.tagName==='DETAILS'?target.querySelector('summary'):target;
    if(!focus.hasAttribute('tabindex')&&!/^(A|BUTTON|INPUT|SELECT|SUMMARY)$/.test(focus.tagName))focus.tabIndex=-1;
    target.scrollIntoView({block:'start',behavior:'instant'});focus.focus({preventScroll:true});
  }
  function navigate(id, {push=true,focus=true,saveDeparting=true}={}) {
    const target=$(id);if(!target)return false;

    if(push&&saveDeparting)remember();
    all('.reader-selected').forEach(el=>el.classList.remove('reader-selected'));
    if(id==='story-panel'||target.closest('#story-panel')){
      if(state.panel==='research')lastResearchScroll=window.scrollY;
      const scene=target.closest('.reader-scene');if(scene)showScene(Number(scene.dataset.sceneIndex),true);
      showPanel('story');
    } else if(id==='research-panel'||target.closest('#research-panel')){
      showPanel('research');showDestination(id==='research-panel'?state.destination:parentDestination(target)||state.destination);revealRecord(target);
    }
    if(push)history.pushState(snapshot(),'', '#'+encodeURIComponent(id));
    if(focus)focusTarget(target);
    if(push)remember();
    return true;
  }
  function restore(saved) {
    Object.assign(state,saved.state);lastResearchScroll=saved.researchY||0;
    Object.entries(saved.values||{}).forEach(([id,value])=>{if($(id))$(id).value=value;});
    renderAll();showScene(state.scene);showPanel(state.panel);
    all('details').forEach(el=>{el.open=(saved.expanded||[]).includes(el.id);});
    all('.reader-selected').forEach(el=>el.classList.remove('reader-selected'));if(saved.selected&&$(saved.selected))$(saved.selected).classList.add('reader-selected');
    requestAnimationFrame(()=>{const target=saved.focusId&&$(saved.focusId);if(target&&!target.closest('[hidden]'))target.focus({preventScroll:true});window.scrollTo({top:saved.y||0,behavior:'instant'});});
  }
  function openHash() {let id;try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}if(id)navigate(id,{push:false});}
  function enterScene(index) { remember();showScene(index,true);showPanel('story');history.pushState(snapshot(),'','#'+scenes[state.scene].id);const top=$('story-panel').getBoundingClientRect().top;if(top<0||top>window.innerHeight*.7)$('story-panel').scrollIntoView({block:'start',behavior:'instant'});remember(); }
  Object.entries(groups).forEach(([key,g])=>{
    g.controls.forEach(id=>$(id).addEventListener($(id).tagName==='INPUT'?'input':'change',()=>{state.pages[key]=0;renderGroup(key);remember();}));
    const pager=document.querySelector('[data-pager="'+key+'"]');
    if(pager)all('[data-page-step]',pager).forEach(b=>b.addEventListener('click',()=>{remember();state.pages[key]+=Number(b.dataset.pageStep);renderGroup(key);const row=g.items.find(el=>!el.hidden);if(row)focusTarget(row);remember();}));
  });
  document.addEventListener('click',event=>{
    if(event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
    const button=event.target.closest('button'), link=event.target.closest('a[href^="#"]');
    if(button?.dataset.accessFilter){state.access=button.dataset.accessFilter;state.pages.access=0;renderGroup('access');all('[data-access-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));remember();return;}
    if(button?.dataset.clear){clear(button.dataset.clear);renderGroup(button.dataset.clear);remember();return;}
    if(button?.id==='reg-reset'){clear('register');renderGroup('register');$('reg-search').focus();remember();return;}
    if(button?.id==='record-reset'){clear('implementation');renderGroup('implementation');$('record-search').focus();remember();return;}
    if(button?.classList.contains('reader-return')){navigate(scenes[state.scene].id);return;}
    if(button?.dataset.storyIndex!==undefined){enterScene(Number(button.dataset.storyIndex));return;}
    if(button?.dataset.storyEmphasis){state.emphasis[button.dataset.scene]=button.dataset.storyEmphasis;renderEmphasis();remember();return;}
    if(button?.dataset.orbCategory){remember();state.category=state.category===button.dataset.orbCategory?'all':button.dataset.orbCategory;state.pages.implementation=0;renderGroup('implementation');remember();return;}
    if(button?.dataset.categoryButton){remember();clear('implementation');state.category=button.dataset.categoryButton;renderGroup('implementation');navigate('sec-5',{saveDeparting:false});return;}
    if(!link)return;
    let target;try{target=decodeURIComponent(link.getAttribute('href').slice(1));}catch{return;}
    if(!$(target))return;
    event.preventDefault();
    // Save the departing state before applying a contextual selection.
    remember();
    if(link.dataset.registerDomain){clear('register');$('reg-domain').value=link.dataset.registerDomain;$('reg-status').value=link.dataset.registerStatus;renderGroup('register');}
    if(link.dataset.evidenceCategory){state.category=link.dataset.evidenceCategory;$('record-search').value='';$('confidence-filter').value=link.dataset.evidenceConfidence;$('rung-filter').value='all';state.pages.implementation=0;renderGroup('implementation');}
    if(link.dataset.storyDetail){const name=link.dataset.storyDetail;
      if(name==='paper'){clear('register');if(state.emphasis.paper==='unverified')$('reg-status').value='unverified';renderGroup('register');}
      if(name==='operation'){clear('implementation');if(state.emphasis.operation==='operating')$('rung-filter').value='operating';renderGroup('implementation');}
      if(name==='updates'){clear('updates');if(state.emphasis.updates==='low')$('updates-confidence').value='low';renderGroup('updates');}
    }
    navigate(target,{saveDeparting:false});
  });
  $('story-prev').addEventListener('click',()=>enterScene(state.scene-1));
  $('story-next').addEventListener('click',()=>state.scene===scenes.length-1?navigate('sec-paper'):enterScene(state.scene+1));
  all('[data-story-index]').forEach(b=>b.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    event.preventDefault();enterScene(event.key==='Home'?0:event.key==='End'?scenes.length-1:state.scene+(event.key==='ArrowRight'?1:-1));document.querySelector('[data-story-index="'+state.scene+'"]').focus();
  }));
  $('workspace-select').addEventListener('change',()=>navigate(destinations[$('workspace-select').value]));
  ['story','research'].forEach(panel=>{
    $(panel+'-tab').addEventListener('click',()=>{
      if(panel==='story')navigate(scenes[state.scene].id);
      else {navigate(destinations[state.destination]);if(lastResearchScroll)requestAnimationFrame(()=>window.scrollTo({top:lastResearchScroll,behavior:'instant'}));}
    });
    $(panel+'-tab').addEventListener('keydown',event=>{
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
      event.preventDefault();const next=event.key==='Home'?'story':event.key==='End'?'research':panel==='story'?'research':'story';$(next+'-tab').click();$(next+'-tab').focus();
    });
  });
  document.addEventListener('toggle',event=>{
    const detail=event.target;
    if(!detail.open||!detail.matches('article details'))return;
    const article=detail.closest('article');
    all('article details[open]', $('research-panel')).forEach(other=>{if(other!==detail&&other.closest('article')!==article)other.open=false;});
  },true);
  // popstate already applied this history entry; a hashchange for the same fragment is
  // its echo and is skipped. Any other fragment is a new navigation.
  window.addEventListener('popstate',event=>{const saved=event.state?.readerWorkspace?event.state:null;handledHash=saved?saved.hash:location.hash;if(saved)restore(saved);else openHash();});
  window.addEventListener('hashchange',()=>{const echo=handledHash!==null&&location.hash===handledHash;handledHash=null;if(!echo)openHash();});
  renderAll();showScene(0);showPanel('story');
  document.documentElement.classList.add('reader-ready');
  if(location.hash){
    openHash();
    // A cold fragment can move while the editorial webfonts settle. Re-align
    // that same target once, unless the reader has already started interacting.
    const initialHash=location.hash;
    let interacted=false;
    const markInteraction=()=>{interacted=true;};
    const events=['wheel','touchstart','pointerdown','keydown'];
    events.forEach(type=>window.addEventListener(type,markInteraction,{once:true,passive:true}));
    const loaded=document.readyState==='complete'?Promise.resolve():new Promise(resolve=>window.addEventListener('load',resolve,{once:true}));
    Promise.all([document.fonts?.ready||Promise.resolve(),loaded]).then(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
      events.forEach(type=>window.removeEventListener(type,markInteraction));
      if(interacted||location.hash!==initialHash)return;
      let target;try{target=$(decodeURIComponent(initialHash.slice(1)));}catch{return;}
      if(target&&!target.closest('[hidden]'))focusTarget(target);
    })));
  }
  remember();
  window.MMMReader=Object.freeze({state:()=>snapshot(),navigate:id=>navigate(id)});
})();

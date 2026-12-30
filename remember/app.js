import { orderReviewCards, reviewPair } from './review-pairs.js?v=1';

const brandLogo = document.querySelector('.brand');
const brandRays = brandLogo?.querySelectorAll('.brand-rays path');
let ticking = false;
brandLogo?.addEventListener('pointerenter', event => {
  if (ticking || event.pointerType === 'touch' || !brandRays.length ||
      matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  ticking = true;
  const start = performance.now();
  function tick(now) {
    const progress = Math.max(0, Math.min(1, (now - start) / 520));
    const offset = 36 * progress * progress * (3 - 2 * progress);
    brandRays.forEach(ray => {
      // Rotate in SVG coordinates around the same pivot as the original rays.
      const angle = Number(ray.dataset.angle ?? ray.getAttribute('transform').match(/-?\d+/)[0]);
      ray.dataset.angle = angle;
      const next = angle + offset;
      ray.setAttribute('transform', `rotate(${next} 50 56.5)`);
      // Let the horizon mask finish the transition after a gentle 35% fade.
      const edge = Math.min(1, Math.max(0, (Math.abs(next) - 78) / 12));
      ray.setAttribute('opacity', 1 - 0.35 * edge * edge * (3 - 2 * edge));
      if (progress === 1) ray.dataset.angle = next === 108 ? -108 : next;
    });
    if (progress < 1) requestAnimationFrame(tick);
    else ticking = false;
  }
  requestAnimationFrame(tick);
});

const inboxPath = '/remember/inbox';
if (location.pathname === inboxPath + '.html') history.replaceState(null, '', inboxPath);
const libraryPath = '/remember/library';
const reviewPath = '/remember/';
if (location.pathname === libraryPath + '.html') history.replaceState(null, '', libraryPath);
const API = 'https://cards-api.devonzuegel.com';
const $ = id => document.getElementById(id);

function showRich(el, value) {
  el.replaceChildren();
  let mask=0;
  function inline(target,text){
    for(const part of text.split(/([\uE000-\uE007])/)){
      if(!part) continue;
      if(/^[\uE000-\uE007]$/.test(part)){ mask=part.charCodeAt(0)-0xe000; continue; }
      let parent=target;
      for(const [bit,tag] of [[1,'b'],[2,'i'],[4,'u']]){
        if(mask&bit) parent=parent.appendChild(document.createElement(tag));
      }
      parent.append(document.createTextNode(part));
    }
  }
  const marker=/^([\uE000-\uE007]*)([ \t]*[•*-][ \t]+)/;
  const lines=value.split('\n');
  if(!lines.some(line=>marker.test(line)))return inline(el,value);
  let list,block,gap='';
  for(const line of lines){
    if(!line){gap+='\n';continue}
    const match=line.match(marker);
    if(match){
      if(!list){
        list=append(el,'ul');
        list.className='card-bullets';
      }
      block=append(list,'li');
      block.dataset.gap=gap;
      inline(block,match[1]);
      block.dataset.marker=match[2];
      block.dataset.mask=mask;
      inline(block,line.slice(match[0].length));
    }else if(list && (gap==='\n'||/^[ \t]/.test(line))){
      const detail=append(block,'span');
      detail.className='bullet-detail';
      detail.dataset.gap=gap;
      detail.dataset.indent=line.match(/^[ \t]*/)[0];
      inline(detail,line.slice(detail.dataset.indent.length));
    }else{
      list=null;
      block=append(el,'div');
      if(gap.length>1)block.className='card-paragraph';
      block.dataset.gap=gap;
      inline(block,line);
    }
    gap='\n';
  }
  if(gap.length>1)inline(block,gap.slice(1));
}
function readRich(el) {
  let result='',current=0;
  function write(text,mask){
    text=text.replace(/[\uE000-\uE007]/g,'');
    if(!text) return;
    if(current!==mask) result+=String.fromCharCode(0xe000+mask);
    current=mask;
    result+=text;
  }
  function walk(node,mask){
    if(node.nodeType===3) return write(node.data,mask);
    if(node.nodeType!==1) return;
    if(node.tagName==='BR') return node.nextSibling && write('\n',mask);
    const s=node.style;
    if(/^(B|STRONG)$/.test(node.tagName)||s.fontWeight==='bold'||Number(s.fontWeight)>=600) mask|=1;
    if(/^(I|EM)$/.test(node.tagName)||s.fontStyle==='italic') mask|=2;
    if(node.tagName==='U'||s.textDecoration.includes('underline')) mask|=4;
    if(node.dataset.gap!==undefined){
      result+=node.dataset.gap;
      if(node.tagName==='LI')write(node.dataset.marker||'• ',Number(node.dataset.mask)||0);
      if(node.dataset.indent)result+=node.dataset.indent;
    }else if(node.tagName==='LI')write((result?'\n':'')+'• ',mask);
    else if(node.previousSibling && /^(DIV|P)$/.test(node.tagName)) write('\n',0);
    node.childNodes.forEach(child=>walk(child,mask));
  }
  el.childNodes.forEach(child=>walk(child,0));
  return result+(current?'\uE000':'');
}

function richField(el,label){
  el.classList.add('rich-text');
  el.contentEditable='true';
  el.setAttribute('role','textbox');
  el.setAttribute('aria-multiline','true');
  el.setAttribute('aria-label',label);
  Object.defineProperty(el,'value',{get:()=>readRich(el),set:v=>showRich(el,v||'')});
  el.addEventListener('blur',()=>{
    const value=readRich(el);
    if(el.querySelector('ul')||/^[ \t]*[•*-][ \t]+/m.test(value))showRich(el,value);
  });
  el.onpaste=e=>{
    e.preventDefault();
    document.execCommand('insertText',false,e.clipboardData.getData('text/plain'));
  };
  el.ondrop=e=>e.preventDefault();
  el.onbeforeinput=e=>{
    if(e.inputType==='insertParagraph'){
      e.preventDefault();
      document.execCommand('insertLineBreak');
    }
  };
  el.onkeydown=e=>{
    const cmd={b:'bold',i:'italic',u:'underline'}[e.key.toLowerCase()];
    if(cmd && (e.metaKey||e.ctrlKey)){
      e.preventDefault();
      document.execCommand(cmd);
    }
  };
  el.addEventListener('focus',()=>{
    const bar=document.createElement('div');
    bar.className='format-bar';
    bar.setAttribute('role','toolbar');
    bar.setAttribute('aria-label','Text formatting');
    for(const cmd of ['Bold','Italic','Underline']){
      const btn=bar.appendChild(document.createElement('button'));
      btn.type='button';
      btn.title=cmd;
      btn.setAttribute('aria-label',cmd);
      btn.appendChild(document.createElement(cmd[0].toLowerCase())).textContent=cmd[0];
      btn.onmousedown=e=>e.preventDefault();
      btn.onclick=()=>{document.execCommand(cmd.toLowerCase());update()};
    }
    const host=el.closest('dialog')||document.body;
    host.append(bar);
    function update(){
      const rect=el.getBoundingClientRect();
      bar.style.left=Math.max(4,Math.min(rect.left,innerWidth-bar.offsetWidth-4))+'px';
      bar.style.top=Math.max(4,rect.top-bar.offsetHeight-4)+'px';
      for(const btn of bar.children) btn.setAttribute('aria-pressed',String(document.queryCommandState(btn.title.toLowerCase())));
    }
    update();
    document.addEventListener('selectionchange',update);
    document.addEventListener('scroll',update,true);
    el.addEventListener('blur',()=>{
      bar.remove();
      document.removeEventListener('selectionchange',update);
      document.removeEventListener('scroll',update,true);
    },{once:true});
  });
  return el;
}
richField($('review-edit-prompt'),'Question');
richField($('review-edit-answer'),'Answer');

let csrf = '', pushKey = null, demo = false, queue = [], reviewed = 0, total = 0, busy = false, revealed = false;
let registration;
let syncPromise;
let progressData, progressRequest = 0, historyDays = 7;
const pendingPrefix = 'cards-review:';
const groupDefaultsKey = 'sunshine-cards-default-groups';
const initialGroup = 'auto:fundraise';
let defaultGroups = [initialGroup];
try {
  const stored = JSON.parse(localStorage.getItem(groupDefaultsKey) || 'null');
  if (Array.isArray(stored)) defaultGroups = stored.filter(group => typeof group === 'string').slice(0, 100);
} catch {}
let scheduleStamp='', funOnly=false;
let activeGroups = [...defaultGroups], groupOptions, editingDefaults, tagTarget;
const legacyPendingKey = 'cards-pending-review';
const samples = [
  { id:'sample-1', prompt:'What makes spaced repetition work?', answer:'Practice retrieving an idea just as it starts to fade. Each successful recall strengthens the memory, so the next review can be further away.', tags:['Learning'], next:{ again:10/1440, hard:1, good:3, easy:4 } },
  { id:'sample-2', prompt:'What is the difference between recognition and recall?', answer:'Recognition is noticing that something looks familiar. Recall is bringing it to mind without seeing the answer first.\n\nPause and try to retrieve the answer before revealing it.', tags:['Memory'], next:{ again:10/1440, hard:1, good:1, easy:4 } },
  { id:'sample-3', prompt:'What is one small habit you want to remember tomorrow?', answer:'Choose something small enough to do even on a busy day. A few deliberate minutes, repeated often, can go a long way.', tags:['Practice'], next:{ again:10/1440, hard:1, good:1, easy:4 } },
];
function notice(message = '') { $('notice').textContent = message; }
function loadingStatus(element, message) {
  const sun=document.createElement('span');
  sun.className='orbit-sun orbit-inline';
  sun.setAttribute('aria-hidden','true');
  element.replaceChildren(sun,message);
}
function show(section) { for (const id of ['welcome','queue-loading','queue-error','review','complete']) $(id).hidden = id !== section; }
function intervalLabel(days) { return days < 1 ? `${Math.round(days*1440)} min` : `${days} ${days === 1 ? 'day' : 'days'}`; }
function pendingReviews() {
  const reviews = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key?.startsWith(pendingPrefix)) continue;
    const review = JSON.parse(localStorage.getItem(key));
    if (review) reviews.push(review);
  }
  reviews.sort((a, b) => (a.queuedAt ?? 0) - (b.queuedAt ?? 0));
  const legacy = JSON.parse(localStorage.getItem(legacyPendingKey) || 'null');
  if (legacy && !reviews.some(review => review.id === legacy.id)) reviews.unshift(legacy);
  return reviews;
}
function queueReview(review) {
  localStorage.setItem(pendingPrefix + review.id, JSON.stringify(review));
}
function removeReview(id) {
  localStorage.removeItem(pendingPrefix + id);
  if (JSON.parse(localStorage.getItem(legacyPendingKey) || 'null')?.id === id) {
    localStorage.removeItem(legacyPendingKey);
  }
}
async function api(path, options = {}) {
  const response = await fetch(`${API}${path}`, { credentials:'include', ...options, headers:{ ...(options.body ? { 'Content-Type':'application/json', 'X-CSRF-Token':csrf } : {}), ...options.headers } });
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.error || 'Could not complete that request.');
    error.status = response.status;
    if (response.status === 401) {
      const hadSession = Boolean(csrf);
      csrf = '';
      if (path === '/api/session') $('sign-in').hidden = data.signInReady !== true;
      if (hadSession) {
        $('sign-in').hidden = false;
        $('sign-in').textContent = 'Sign in again →';
      }
      if (!demo) show('welcome');
      $('private-actions').hidden = true;
      $('progress-open').hidden = true;
      $('inbox-open').hidden = true;
      hideInbox();
      $('inbox-list').replaceChildren();
      $('library-open').hidden = true;
      showLibrary(false);
      $('review-filters').hidden = true;
      showProgress(false);
    }
    throw error;
  }
  return data;
}
function setBusy(value) {
  busy = value;
  $('refresh').disabled=value;
  for (const el of document.querySelectorAll('#review button')) el.disabled = value;
  updateReviewEditControls();
}
const reviewFlag = 'Needs fact check';

function drawSources(container, sources = []) {
  container.replaceChildren();
  container.hidden = !sources.length;
  if (!sources.length) return;
  container.append(sources.length === 1 ? 'Source: ' : 'Sources: ');
  for (const [index, source] of sources.entries()) {
    if (index) container.append(' · ');
    const link = document.createElement('a');
    link.href = source.href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = source.label;
    container.append(link);
  }
}

function drawCard(focus = false) {
  if (!queue.length) return finish();
  const c = queue[0]; revealed = false;
  showRich($('prompt'), c.prompt);
  const pair = reviewPair(c.title);
  const hasCapitalizationContext = pair?.key === 'Esmeralda numbers — Total capitalization';
  $('capitalization-context').hidden = !hasCapitalizationContext;
  $('review-pair').hidden = !pair;
  if (pair) {
    for (const label of $('review-pair').children) {
      if (label.textContent === pair.scenario) label.setAttribute('aria-current', 'step');
      else label.removeAttribute('aria-current');
    }
  }
  showRich($('answer'), c.answer || 'No answer yet. Add one in Notion before reviewing this card.');
  drawSources($('answer-sources'), c.sources);
  $('tags-open').hidden = demo;
  $('review-edit-open').hidden = demo || !csrf;
  updateReviewEditControls();
  $('card-tags').textContent = (c.tags || []).join(' · ');
  $('due-label').textContent = demo ? 'Sample card' : c.due ? 'Ready to revisit' : 'New to your practice';
  $('notion-link').hidden = !c.url;
  if (c.url) $('notion-link').href = c.url;
  $('answer-area').hidden = true; $('rating-area').hidden = true; $('reveal-area').hidden = false;
  $('rating-hint').textContent = demo ? '1–4 to rate · Sample reviews aren’t saved.' : '1–4 to rate · Your review is saved to Notion.';
  $('review-filters').hidden = false;
  $('groups-open').hidden = demo;
  $('progress-label').textContent = `${reviewed} of ${total}`;
  $('refresh').hidden=demo;
  const track=$('round-track');
  track.classList.toggle('continuous',total>24);
  track.style.setProperty('--done',100*reviewed/Math.max(total,1)+'%');
  drawSegments(track,total>24?0:total,reviewed);
  for (const button of document.querySelectorAll('[data-rating]')) button.querySelector('small').textContent = intervalLabel(c.next[button.dataset.rating]);
  show('review');
  if (focus) { $('prompt').focus({ preventScroll:true }); $('review').scrollIntoView({ block:'start' }); }
}
function reveal(focus = true) {
  if (busy || !queue.length) return;
  revealed = true;
  $('answer-area').hidden = false; $('reveal-area').hidden = true;
  $('rating-area').hidden = !queue[0].answer;
  if (focus && queue[0].answer) document.querySelector('[data-rating="good"]').focus({ preventScroll:true });
}
function finish(early = false) {
  show('complete');
  $('complete-title').textContent = !early && !demo && activeGroups.length ? 'No more due cards in these groups.' : early ? 'A good place to pause.' : 'You’re all caught up.';
  $('complete-copy').textContent = `${reviewed ? `You reviewed ${reviewed} ${reviewed === 1 ? 'card' : 'cards'}. ` : ''}${early ? 'Come back whenever you’re ready.' : 'Come back later for your next review.'}`;
  if (demo) $('complete-copy').textContent = `You tried ${reviewed} sample ${reviewed === 1 ? 'card' : 'cards'}. Sign in to review your own Notion library.`;
}
function syncReviews() {
  if (syncPromise) return syncPromise;
  syncPromise = (async () => {
    $('retry-save').hidden = true;
    let conflicts = 0;
    let operation;
    while ((operation = pendingReviews()[0])) {
      $('save-status').textContent = 'Saving reviews to Notion…';
      try {
        await api('/api/review', { method:'POST', body:JSON.stringify(operation) });
      } catch (error) {
        if (error.status !== 404 && error.status !== 409) throw error;
        conflicts++;
        notice('A card changed in Notion or another review is pending. Refresh the queue to check what still needs review.');
      }
      removeReview(operation.id);
    }
    $('save-status').textContent = conflicts ? 'Some reviews could not be saved.' : 'Reviews saved to Notion.';
    return true;
  })().catch(() => {
    $('save-status').textContent = 'Reviews are queued on this device. Retry to finish saving.';
    $('retry-save').hidden = !csrf;
    return false;
  }).finally(() => {
    syncPromise = null;
    if (!$('progress-view').hidden && csrf) void loadProgress();
    else if(csrf) void refreshRewards();
  });
  return syncPromise;
}
async function fetchReviewCards() {
  const state=await api('/api/review-schedule');
  const params = new URLSearchParams();
  for (const group of activeGroups) params.append('group', group);
  const cards = [];
  let after;
  do {
    if (after) params.set('cursor', after);
    const page = await api(`/api/cards?${params}`);
    cards.push(...page.cards);
    after = page.cursor;
  } while (after);
  scheduleStamp=state.revision+'-'+state.day;
  funOnly=state.funOnly;
  showGroupSummary();
  return orderReviewCards(cards);
}
function groupLabel(key) {
  return groupOptions?.suggested.find(group => group.key === key)?.label ??
    (key === initialGroup ? 'Esmeralda fundraise' : key.slice(key.indexOf(':') + 1));
}
function showGroupSummary() {
  $('groups-summary').textContent = funOnly ? 'Fun only' : activeGroups.length
    ? activeGroups.map(groupLabel).join(', ')
    : 'All groups';
  $('priority-summary').textContent = defaultGroups.length
    ? defaultGroups.map(groupLabel).join(', ')
    : 'All groups';
}

async function loadQueue(preserveProgress = false) {
  if (busy) return;
  setBusy(true); notice('');
  $('refresh').classList.add('refreshing');
  $('review-age').textContent='Refreshing…';
  if(!demo) void refreshRewards();
  try {
    if (demo) queue = structuredClone(samples);
    else {
      if (syncPromise && !await syncPromise) return;
      // Overlap the queue request with the check for interrupted saves.
      const [serverPending, cards] = await Promise.all([api('/api/pending'), fetchReviewCards()]);
      const localIds = new Set(pendingReviews().map(review => review.id));
      if (localIds.size || serverPending.length) {
        for (const review of serverPending) {
          if (!localIds.has(review.id)) queueReview(review);
        }
        if (!await syncReviews()) return;
        queue = await fetchReviewCards();
      } else queue = cards;
    }
    if (preserveProgress !== true) reviewed = 0;
    queueUpdated=Date.now();
    total = reviewed + queue.length; drawCard();
  } catch (error) { notice(error.message || 'Cannot reach your cards. Please try again.'); }
  finally {
    setBusy(false);
    $('refresh').classList.remove('refreshing');
    updateQueueAge();
    if (!$('queue-loading').hidden) show('queue-error');
  }
}
$('queue-retry').onclick = () => {
  show('queue-loading');
  void loadQueue();
};
async function rate(rating) {
  if (busy || !revealed || !queue.length || !queue[0].answer || libraryDrafts.get(queue[0].id)?.saving) return;
  setBusy(true); notice('');
  const current = queue[0];
  try {
    if (!demo) {
      // Persist the operation identity, never card text, before starting the write.
      const pending = pendingReviews();
      if (!pending.some(review => review.cardId === current.id)) {
        queueReview({ id:crypto.randomUUID(), cardId:current.id, version:current.version, rating, queuedAt:Date.now() });
      }
      void syncReviews();
    }
    queue.shift();
    reviewed++;
    drawCard(true);
  } catch {
    notice('Could not queue your rating on this device. Please try again.');
  } finally { setBusy(false); }
}
async function start() {
  $('sign-in').href = `${API}/auth/login`;
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/remember/sw.js', { scope:'/remember/' }).then(r=>{ registration = r; }).catch(()=>{});
  show('queue-loading');
  try {
    const session = await api('/api/session'); csrf = session.csrf; pushKey = session.pushKey;
    if (demo) return;
    $('private-actions').hidden = false;
    $('progress-open').hidden = false;
    $('library-open').hidden = false;
    $('inbox-open').hidden = false;

    $('review-filters').hidden = false;
    showGroupSummary();
    if (!session.notionReady) { show('welcome'); notice('Your sign-in works. The Notion connection still needs to be configured.'); return; }
    try {
      if (location.pathname === reviewPath && sessionStorage.getItem('returnToInbox')) {
        history.replaceState(null, '', inboxPath);
      }
      sessionStorage.removeItem('returnToInbox');
      if (location.pathname === reviewPath && sessionStorage.getItem('returnToLibrary')) {
        history.replaceState(null, '', libraryPath);
      }
      sessionStorage.removeItem('returnToLibrary');
    } catch {}
    if (location.pathname === inboxPath) openInbox();
    else {
      void loadInbox(false);
      if (location.pathname === libraryPath) openLibrary(true);
    }
    void resumeLibraryEdits();
    await loadQueue();
  } catch (error) {
    if (!demo) show('welcome');
    if (error.status === 401 && $('sign-in').hidden) {
      $('connection-note').textContent = 'GitHub sign-in still needs to be set up. You can try a sample session now.';
    } else if (error.status !== 401) {
      $('connection-note').textContent = 'The card service couldn’t be reached. You can try a sample session now.';
    }
  }
}
$('sign-in').onclick = () => {
  try {
    if (location.pathname === inboxPath) sessionStorage.setItem('returnToInbox', '1');
    else sessionStorage.removeItem('returnToInbox');
    if (location.pathname === libraryPath) sessionStorage.setItem('returnToLibrary', '1');
    else sessionStorage.removeItem('returnToLibrary');
  } catch {}
};
$('try-demo').onclick = () => { demo = true; $('review-rewards').hidden=true; $('demo-banner').hidden = false; $('private-actions').hidden = true; $('progress-open').hidden = true; $('library-open').hidden = true; loadQueue(); };
$('exit-demo').onclick = () => location.reload();
$('retry-save').onclick = () => { void syncReviews(); };
$('reveal').onclick = reveal;
for (const button of document.querySelectorAll('[data-rating]')) button.onclick = () => rate(button.dataset.rating);
$('refresh').onclick = async () => {
  const openCard = revealed ? queue[0]?.id : null;
  await loadQueue(true);
  if (openCard && queue[0]?.id === openCard) reveal(false);
}; $('check-again').onclick = loadQueue;
$('end').onclick = () => { if (!busy) finish(true); };
const countFormat = new Intl.NumberFormat('en-US');
const shortDate = new Intl.DateTimeFormat('en-US', { month:'short', day:'numeric', timeZone:'UTC' });
const formatDay = date => shortDate.format(new Date(`${date}T00:00:00Z`));

function statRow(label, value) {
  const row = document.createElement('div');
  const term = document.createElement('dt');
  const description = document.createElement('dd');
  term.textContent = label;
  description.textContent = countFormat.format(value);
  row.append(term, description);
  return row;
}

const exclusions = new Map();
function trend(id,labels,colors,values,hidden=new Set()) {
  const root=$(id), days=progressData.days.slice(-historyDays);
  const rows=days.map(d=>values[d.date]);
  const plot=document.createElement('div'), readout=document.createElement('p'),axis=document.createElement('div');
  plot.className='trend-plot';
  axis.className='trend-axis';
  readout.className='trend-note';
  readout.append(document.createElement("span"));
  const line=labels.length===1;
  if(line){
    const peak=Math.max(1,...rows.map(row=>row[0]));
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 100 100');
    svg.setAttribute('preserveAspectRatio','none');
    const path=document.createElementNS(svg.namespaceURI,'polyline');
    path.setAttribute('points',rows.map((r,i)=>[(i+.5)*100/rows.length,99-97*r[0]/peak].join(',')).join(' '));
    path.setAttribute('vector-effect','non-scaling-stroke');
    svg.append(path);plot.append(svg);
  }
  let selected=days.length-1;
  const bars=days.map((day,i)=>{
    const bar=document.createElement('button');
    bar.className='trend-day';
    if(rows[i] && !line) for(const color of colors) {
      const piece=document.createElement('i');
      piece.style.background=color;
      bar.append(piece);
    }
    bar.onclick=bar.onfocus=bar.onmouseenter=()=>{
      selected=i;
      plot.querySelector('.chosen')?.classList.remove('chosen');
      bar.classList.add('chosen');
      readout.firstChild.textContent=bar.getAttribute('aria-label');
      readout.dataset.full=bar.dataset.full;
    };
    plot.append(bar);
    return bar;
  });
  function update(){
    const all=labels.map((_,i)=>i);
    const active=all.filter(i=>!hidden.has(i));
    const peak=Math.max(1,...rows.map(row=>row?active.reduce((sum,i)=>sum+row[i],0):0));
    bars.forEach((bar,i)=>{
      const row=rows[i],day=days[i];
      Array.from(bar.children).forEach((piece,j)=>{
        piece.style.height=(hidden.has(j)?0:row[j]*100/peak)+'%';
        piece.style.opacity=hidden.has(j)?'0':'1';
      });
      const note=indices=>formatDay(day.date)+' · '+(!row?'No snapshot':line?row[0]+' Rays (+'+day.earned+')':indices.map(j=>labels[j]+' '+row[j]).join(' · '));
      bar.dataset.full=note(all);
      bar.setAttribute('aria-label',note(active));
    });
    bars[selected].onfocus();
  }
  for(const d of [days[0],days.at(-1)]) {
    const span=document.createElement('span');span.textContent=d===days[0]?formatDay(d.date):'Today';axis.append(span);
  }
  root.replaceChildren(plot,axis,readout);
  update();
  if(rows.some(r=>!r)) {
    const tip=document.createElement('small');tip.textContent='Blank days have no snapshot.';root.append(tip);
  }
  return update;
}
function distribution(id,labels,counts,colors,hints) {
  const hidden=exclusions.get(id)||new Set();
  exclusions.set(id,hidden);
  const total=counts.reduce((a,b)=>a+b,0);
  const rows=labels.map((label,i)=>{
    const button=document.createElement('button');
    button.className='trend-key';
    button.style.setProperty('--dot',colors[i]);
    button.setAttribute('aria-pressed',String(!hidden.has(i)));
    button.textContent=label;
    const num=document.createElement('b'),hint=document.createElement('span');
    num.textContent=counts[i];hint.textContent=hints?.[i]??Math.round(100*counts[i]/Math.max(1,total))+'%';
    button.append(num,hint);
    button.title='Click to toggle · ⌘-click to show only '+label;
    button.onclick=event=>{
      if(event.metaKey){
        hidden.clear();
        labels.forEach((_,j)=>{ if(j!==i) hidden.add(j); });
      } else if(hidden.has(i)) hidden.delete(i);else hidden.add(i);
      if(hidden.size===labels.length) hidden.clear();
      refresh();
    };
    return button;
  });
  const reset=document.createElement('button');
  reset.className='quiet trend-reset';
  reset.disabled=!hidden.size;
  reset.textContent='Show all';
  reset.onclick=()=>{hidden.clear();refresh();rows[0].focus({preventScroll:true})};
  $(id).replaceChildren(...rows,reset);
  function refresh(){
    rows.forEach((button,i)=>button.setAttribute('aria-pressed',String(!hidden.has(i))));
    reset.disabled=!hidden.size;
    update();
  }
  const data=progressData;
  const values=hints?{...data.garden,[data.days.at(-1).date]:counts}:
    Object.fromEntries(data.days.map(d=>[d.date,data.dailyRatings?.[d.date]??[0,0,0,0]]));
  const update=trend(id+'-plot',labels,colors,values,hidden);
}
let queueUpdated, rewardRequest=0;
function updateQueueAge(){
  if($('refresh').classList.contains('refreshing')) return;
  const m=Math.floor((Date.now()-queueUpdated)/60000);
  $('review-age').textContent=!queueUpdated?'Refresh':m<1?'Just now':'Updated '+(m<60?m+'m':m<1440?Math.floor(m/60)+'h':Math.floor(m/1440)+'d')+' ago';
}
setInterval(updateQueueAge,15000);
function drawSegments(el,count,filled){
  el.replaceChildren(...Array.from({length:count},(_,i)=>{
    const segment=document.createElement('i');
    if(i<filled) segment.className='earned';
    return segment;
  }));
}
async function refreshRewards(){
  const id=++rewardRequest;
  try{
    const data=await api('/api/progress');
    if(id===rewardRequest && csrf && !demo) renderRewards(practiceStats(data));
  }catch{
    if(id===rewardRequest) $('review-rewards').hidden=true;
  }
}
function renderRewards({current,streak,rays}){
  const step=streak%7, left=7-step;
  $('review-streak').textContent=streak+'-day streak';
  $('review-goal').textContent=!current.target?'Rest day':current.reviews>=current.target?'✓ Safe today':current.reviews+'/'+current.target+' today';
  $('review-goal').classList.toggle('safe',current.target>0 && current.reviews>=current.target);
  drawSegments($('review-week'),7,step);
  $('review-freeze').textContent=left+(left===1?' day':' days')+' to earn a freeze';
  $('review-rays').textContent=countFormat.format(rays)+' Rays';
  $('review-earned').textContent='+'+countFormat.format(rays-current.before)+' today';
  $('review-rewards').hidden=demo||!csrf;
}
function practiceStats(data,cards) {
  const history = data.history || data.days;
  const today = history.at(-1).date;
  const records = new Map((data.practice||[]).map(r=>[r.day,{...r}]));
  const goal = Math.max(5,data.practice?.at(-1)?.target ?? 5);
  const frozen = new Set();
  for (const d of history) {
    const record = records.get(d.date) || {target:goal,bonus:0,cleared:0,reviews:0};
    record.reviews = Math.max(record.reviews,d.count);
    if (!record.target && record.reviews) record.target = Math.min(goal,record.reviews);
    records.set(d.date,record);
  }
  const current = records.get(today);
  if (cards && current.reviews < goal) {
    const date = new Intl.DateTimeFormat('sv-SE',{timeZone:data.timezone});
    const due = cards.filter(c=>!c.due || (c.due.length===10 ? c.due : date.format(new Date(c.due)))<=today).length;
    if (current.reviews < current.target || !current.reviews)
      current.target = Math.min(current.target || goal,current.reviews+due);
  }
  let streak=0, best=0, freezes=0, rays=0;
  for (const day of [...records.keys()].sort()) {
    const r=records.get(day);
    r.before=rays;
    rays+=5*r.reviews+r.bonus+50*r.cleared;
    if (!r.target) { r.balance=rays; continue; }
    if (r.reviews>=r.target) {
      streak++;
      best=Math.max(best,streak);
      rays+=25;
      if (streak%7===0) { freezes++; rays+=100; }
    } else if (day<today && streak) {
      if (freezes) { freezes--; frozen.add(day); }
      else streak=0;
    }
    r.balance=rays;
  }
  for(const day of data.days) {
    const record=records.get(day.date);
    day.balance=record.balance; day.earned=record.balance-record.before;
    day.status=frozen.has(day.date)?'Freeze used':record.target===0?'Rest day':record.reviews>=record.target?'Goal met':day.date===today?'In progress':'Goal missed';
  }
  return {current,streak,best,freezes,rays};
}
function drawStreak(data,cards){
  const stats=practiceStats(data,cards);
  const {current,streak,best,freezes,rays}=stats;
  renderRewards(stats);
  drawActivity();
  const left=current.target-current.reviews, step=streak%7;
  $('safe-status').textContent=!current.target?'Rest day':left<=0?'✓  Streak safe':left+' to go by midnight';
  $('streak-title').textContent=streak+'-day streak';
  $('streak-info').textContent=current.reviews+' reviewed today · Goal of '+current.target;
  $('streak-reward').textContent=(7-step)+' more '+(step===6?'day':'days')+' to earn a freeze';
  $('streak-step').textContent=step+' / 7';
  $('streak-track').replaceChildren(...Array.from({length:7},(_,i)=>{
    const segment=document.createElement('i');
    if(i<step) segment.className='earned';
    return segment;
  }));
  $('metric-best').textContent=best+(best===1?' day':' days');
  $('freezes').textContent=freezes;
  $('rays').textContent=countFormat.format(rays)+' Rays';
}

async function progressGarden(data,id) {
  const cards=[];
  let cursor;
  loadingStatus($('garden-total'),'Loading…');
  $('garden-list').replaceChildren();
  $('garden-list-plot').replaceChildren();
  try {
    do {
      const page=await api('/api/library'+(cursor?'?'+new URLSearchParams({cursor}):''));
      if(id!==progressRequest) return;
      cards.push(...page.cards.filter(c=>!c.tags?.includes('Needs fact check')));
      cursor=page.cursor;
    } while(cursor);
    const counts=[0,0,0,0,0,0];
    for(const card of cards) counts[[1,7,30,90,180].filter(t=>card.interval>=t).length]++;
    $('garden-total').textContent=cards.length+' cards';
    data.stages=counts;
    drawStreak(data,cards);
  } catch {
    if(id===progressRequest) $('garden-total').textContent='Unavailable · Try Refresh';
  }
}
function drawGarden(counts){
    distribution('garden-list',['Seed','Sprout','Growing','Established','Deeply rooted','Mastered'],counts,
      ['#eacaaa','#c35b19','#966044','#588880','#8378b6','var(--ink)'],['<1d','1–6d','7–29d','30–89d','90–179d','180d+']);
}
function drawActivity() {
  if (!progressData) return;
  const days = progressData.days.slice(-historyDays);
  const max = Math.max(1,...days.map(day=>day.count));
  if(progressData.stages) drawGarden(progressData.stages);
  $('ray-gain').textContent='+'+days.reduce((n,d)=>n+d.earned,0)+' in '+historyDays+' days';
  trend('ray-plot',['Total'],[],Object.fromEntries(days.map(d=>[d.date,[d.balance]])));
  const week=historyDays===7;
  const total=week?progressData.week:progressData.month;
  const active=days.filter(d=>d.count).length;
  const weekday=new Intl.DateTimeFormat('en-US',{weekday:'short',timeZone:'UTC'});
  $('activity-chart').replaceChildren(...days.map((day,i)=>{
    const bar=document.createElement('div');
    bar.className='activity-bar';
    bar.style.height=day.count?day.count/max*100+'%':'2px';
    bar.title=formatDay(day.date)+' · '+day.count+' reviews · '+day.status;
    if (!day.count) bar.dataset.empty='';
    if (i===days.length-1) bar.dataset.today='';
    if (week) bar.dataset.count=day.count;
    return bar;
  }));
  $('activity-dates').classList.toggle('week',week);
  const labels=week?days.map(d=>weekday.format(new Date(d.date+'T00:00:00Z'))):[formatDay(days[0].date),'Today'];
  labels[labels.length-1]='Today';
  $('activity-dates').replaceChildren(...labels.map(label=>{
    const span=document.createElement('span');span.textContent=label;return span;
  }));
  $('activity-counts').replaceChildren(...days.map(day=>statRow(formatDay(day.date)+" · "+day.status,day.count)));
  $('activity-summary').textContent=total+' reviews　 ·　 '+active+(active===1?' active day':' active days')+'　 ·　 '+Math.round(total/historyDays)+' per day';
  const weekly=week && progressData.weeklyRatings;
  const ratings=weekly||progressData.ratingCounts;
  $('rating-period').textContent=weekly?'Last 7 days':'Last 30 days';
  distribution('rating-breakdown',['Again','Hard','Good','Easy'],['again','hard','good','easy'].map(k=>ratings[k]),['#c97873','#daa548','#579674','#638cbe']);
  const rated=weekly?total:progressData.month;
  $('rating-summary').textContent=rated?(weekly?progressData.weeklyUnique:progressData.uniqueCards)+' distinct cards · '+Math.round(100*(ratings.good+ratings.easy)/rated)+'% Good or Easy':'No reviews in this period.';
}
async function loadProgress() {
  const id = ++progressRequest;
  $('progress-refresh').disabled = true;
  loadingStatus($('progress-notice'),'Loading review history…');
  try {
    const data = await api('/api/progress');
    if (id !== progressRequest) return;
    progressData = data;
    drawStreak(data);
    void progressGarden(data,id);
    $('progress-footnote').textContent = 'Days follow '+data.timezone.replaceAll('_',' ')+'. Goals and bonuses sync from the app.';
    $('progress-notice').textContent = data.month ? '' : 'No saved reviews in the last 30 days.';
    $('progress-data').hidden = false;
  } catch (error) {
    if (id === progressRequest) $('progress-notice').textContent = error.message || 'Could not load review history. Try refreshing.';
  } finally {
    if (id === progressRequest) $('progress-refresh').disabled = false;
  }
}

function showProgress(open) {
  hideInbox();
  $('progress-view').hidden = !open;
  if (open) showLibrary(false);
  $('study-view').hidden = open || !$('library-view').hidden;
  $('progress-open').textContent = open ? 'Back to review' : 'Progress';
  $('progress-open').setAttribute('aria-expanded', String(open));
}

$('progress-open').onclick = () => {
  const open = $('progress-view').hidden;
  if (location.pathname !== reviewPath) history.pushState(null, '', reviewPath);
  showProgress(open);
  if (open) {
    $('progress-title').focus();
    void loadProgress();
  }
};
$('progress-refresh').onclick = () => { void loadProgress(); };
for (const button of document.querySelectorAll('[data-history-days]')) {
  button.onclick = () => {
    historyDays = Number(button.dataset.historyDays);
    for (const option of document.querySelectorAll('[data-history-days]')) {
      option.setAttribute('aria-pressed', String(option === button));
    }
    drawActivity();
  };
}
$('sign-out').onclick = async () => {
  try { await api('/auth/logout', { method:'POST', body:'{}' }); queue=[]; $('prompt').textContent=''; $('answer').textContent=''; location.reload(); }
  catch (error) { notice(error.message); }
};
document.addEventListener('keydown', event => {
  if (event.target.isContentEditable || !$('study-view').hidden || document.querySelector('dialog[open]') || !$('progress-view').hidden || event.metaKey || event.ctrlKey || event.altKey || /INPUT|SELECT|TEXTAREA|BUTTON|A/.test(event.target.tagName) || $('review').hidden) return;
  if (!revealed && (event.code === 'Space' || event.key === 'Enter')) { event.preventDefault(); reveal(); }
  if (revealed && /^[1-4]$/.test(event.key)) { event.preventDefault(); rate(['again','hard','good','easy'][Number(event.key)-1]); }
});
// Rating shortcuts also work while a rating button has focus; Enter remains native.
document.querySelector('.ratings').addEventListener('keydown', event => {
  if (/^[1-4]$/.test(event.key) && !event.metaKey && !event.ctrlKey) { event.preventDefault(); rate(['again','hard','good','easy'][Number(event.key)-1]); }
});
for (let h=0; h<24; h++) { const option = document.createElement('option'); option.value=h; option.textContent=`${h%12 || 12}:00 ${h < 12 ? 'a.m.' : 'p.m.'}`; $('reminder-hour').append(option); }
$('reminder-hour').value='9';
$('settings-open').onclick = async () => {
  $('schedule-panel').hidden=demo||!csrf;
  if(!demo&&csrf)void editSchedule();
  $('settings').showModal(); $('settings-fields').disabled = true;
  $('groups-defaults').disabled = demo || !csrf;
  if (demo || !csrf) $('settings-note').textContent = 'Sign in to save reminders and enable notifications.';
  else loadingStatus($('settings-note'),'Loading your preferences…');
  if (demo || !csrf) return;
  try {
    const s = await api('/api/settings');
    $('reminder-enabled').checked=!!s.enabled; $('reminder-hour').value=s.hour;
    if (![...$('reminder-timezone').options].some(o=>o.value === s.timezone)) { const o=document.createElement('option'); o.value=s.timezone; o.textContent=s.timezone; $('reminder-timezone').append(o); }
    $('reminder-timezone').value=s.timezone; $('settings-fields').disabled=false;
    $('settings-note').textContent = s.last?.status?.startsWith('failed') ? 'The last reminder could not be confirmed. Try a test notification.' : '9 a.m. New York time is the default. You can change it here.';
  } catch (error) { $('settings-note').textContent=error.message; }
};
$('settings-close').onclick = () => $('settings').close();
async function settingsAction(fn) {
  $('settings-fields').disabled=true;
  try { $('settings-note').textContent=await fn(); } catch (error) { $('settings-note').textContent=error.message || 'That didn’t work. Please try again.'; }
  finally { $('settings-fields').disabled=!csrf; }
}
$('settings-save').onclick = () => settingsAction(async () => {
  await api('/api/settings',{ method:'POST', body:JSON.stringify({ enabled:$('reminder-enabled').checked, hour:Number($('reminder-hour').value), timezone:$('reminder-timezone').value }) });
  return $('reminder-enabled').checked ? 'Reminder saved. Enable this device below to receive it.' : 'Daily reminders are off.';
});
function pushSupport() {
  if (!('Notification' in window) || !('PushManager' in window) || !('serviceWorker' in navigator)) throw new Error('On iPhone, add Sunshine Cards to your Home Screen and open it from the icon first. Requires iOS 16.4 or later.');
  if (!registration?.active) throw new Error('Notification setup is loading. Try again in a moment.');
  if (!pushKey) throw new Error('The notification service still needs to be configured.');
}
function applicationKey(value) { const binary=atob(value.replaceAll('-','+').replaceAll('_','/')); return Uint8Array.from(binary,c=>c.charCodeAt(0)); }
$('push-enable').onclick = () => settingsAction(async () => {
  pushSupport();
  // Request permission immediately in the user's tap handler, before network work.
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('Notifications are not allowed. You can change this in your device’s notification settings.');
  const sub = await registration.pushManager.getSubscription() || await registration.pushManager.subscribe({ userVisibleOnly:true, applicationServerKey:applicationKey(pushKey) });
  await api('/api/subscription', { method:'POST', body:JSON.stringify({ subscription:sub.toJSON() }) });
  return 'This device is enabled. Save a daily reminder above, then send a test.';
});
$('push-test').onclick = () => settingsAction(async () => {
  pushSupport(); const sub=await registration.pushManager.getSubscription();
  if (!sub) throw new Error('Enable this device first.');
  await api('/api/push-test', { method:'POST', body:JSON.stringify({ subscription:sub.toJSON() }) });
  return 'Test accepted by the push service. Check your notifications.';
});
$('push-disable').onclick = () => settingsAction(async () => {
  if (!registration) throw new Error('Notification setup is still loading.');
  const sub=await registration.pushManager.getSubscription();
  if (sub) { await api('/api/subscription', { method:'DELETE', body:JSON.stringify({ subscription:sub.toJSON() }) }); await sub.unsubscribe(); }
  return 'Notifications are off for this device.';
});
async function openGroups(defaults) {
  if (!csrf || busy) return;
  editingDefaults = defaults;
  if ($('settings').open) $('settings').close();
  $('groups-title').textContent = defaults ? 'Priority groups' : 'Review groups';
  $('groups-help').textContent = defaults
    ? 'Choose one or more groups or tags. Your starting Review queue and Library will include cards that match any selection. Choices are saved in this browser.'
    : 'Choose any groups to review now. Cards matching any selected group are included.';
  $('groups-options').replaceChildren();
  loadingStatus($('groups-status'),'Loading groups…');
  $('groups-apply').disabled = true;
  $('groups-dialog').showModal();
  try {
    groupOptions = await api('/api/groups');
    showGroupSummary();
    const selected = new Set(defaults ? defaultGroups : activeGroups);
    const known = new Set();
    function option(parent, key, label) {
      known.add(key);
      const wrapper = document.createElement('label');
      wrapper.className = 'check-label';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.value = key;
      input.checked = selected.has(key);
      wrapper.append(input, document.createTextNode(label));
      parent.append(wrapper);
    }
    const options = $('groups-options');
    for (const [heading, entries] of [
      ['Suggested groups', groupOptions.suggested],
      ['Your Notion tags', groupOptions.tags.map(tag => ({key:`tag:${tag}`, label:tag}))],
    ]) {
      const title = document.createElement('h3');
      title.textContent = heading;
      options.append(title);
      if (!entries.length) {
        const empty = document.createElement('p');
        empty.textContent = 'Add tags from a card to create your own groups.';
        options.append(empty);
      }
      for (const {key, label} of entries) option(options, key, label);
    }
    for (const key of selected) {
      if (!known.has(key)) option(options, key, `${key.slice(4)} (unavailable)`);
    }
    $('groups-status').textContent = 'Leave all groups unchecked to review every due card.';
    $('groups-apply').disabled = false;
    $('groups-apply').textContent = defaults ? 'Save priorities' : 'Apply filters';
  } catch (error) { $('groups-status').textContent = error.message; }
}

$('groups-open').onclick = () => { if(funOnly){ $('settings-open').click(); $('schedule-panel').open=true; } else void openGroups(false); };
$('groups-defaults').onclick = () => { void openGroups(true); };
$('groups-close').onclick = () => $('groups-dialog').close();
$('groups-apply').onclick = () => {
  if (busy) return;
  const selected = [...$('groups-options').querySelectorAll('input:checked')].map(input => input.value);
  if (selected.length > 100) {
    $('groups-status').textContent = 'Choose at most 100 groups.';
    return;
  }
  if (editingDefaults) {
    try { localStorage.setItem(groupDefaultsKey, JSON.stringify(selected)); }
    catch { $('groups-status').textContent = 'This browser could not save your defaults.'; return; }
    defaultGroups = selected;
    $('library-filter').value = 'priority';
    drawLibrary();
  }
  activeGroups = selected;
  queue = [];
  show('queue-loading');
  $('try-demo').hidden = true;
  showGroupSummary();
  $('groups-dialog').close();
  void loadQueue();
};

$('tags-open').onclick = () => {
  if (!csrf || busy || !queue.length) return;
  tagTarget = queue[0];
  $('card-tags-input').value = tagTarget.tags.join(', ');
  $('tags-status').textContent = '';
  $('tags-dialog').showModal();
};
$('tags-close').onclick = () => $('tags-dialog').close();
$('tags-save').onclick = async () => {
  if (!tagTarget || busy) return;
  const target = tagTarget;
  const tags = $('card-tags-input').value.split(',').map(tag => tag.trim()).filter(Boolean);
  setBusy(true);
  $('tags-save').disabled = true;
  $('tags-status').textContent = 'Saving tags…';
  try {
    const updated = await api('/api/card-tags', {
      method:'POST', body:JSON.stringify({cardId:target.id, version:target.version, tags}),
    });
    Object.assign(target, updated);
    if (queue[0] === target) $('card-tags').textContent = updated.tags.join(' · ');
    $('tags-dialog').close();
    notice('Tags saved to Notion.');
  } catch (error) { $('tags-status').textContent = error.message; }
  finally { $('tags-save').disabled = false; setBusy(false); }
};

let libraryCards, libraryLoading = false;
const libraryDrafts = new Map();
const libraryEditPrefix = 'sunshine-library-edit:';
const libraryFields = ['title', 'prompt', 'answer', 'tags', 'importance'];
let libraryRetryTimer;
let reconnecting = false;

function newLibraryDraft(version) {
  return { version, changes:{}, base:{}, stored:{}, message:'' };
}

function readLibraryEdits() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(libraryEditPrefix)) continue;
      const [id, field] = key.slice(libraryEditPrefix.length).split(':');
      if (!/^[a-f0-9-]{36}$/i.test(id) || !libraryFields.includes(field)) continue;
      const raw = localStorage.getItem(key);
      let edit;
      try { edit = JSON.parse(raw); } catch { continue; }
      const valid = field === 'tags'
        ? Array.isArray(edit?.value) && Array.isArray(edit?.base)
          && [...edit.value, ...edit.base].every(tag => typeof tag === 'string')
        : typeof edit?.value === 'string' && typeof edit?.base === 'string';
      if (!valid) continue;
      const draft = libraryDrafts.get(id) ?? newLibraryDraft(edit.version);
      if (draft.saving || Object.hasOwn(draft.changes, field)) continue;
      draft.changes[field] = edit.value;
      draft.base[field] = edit.base;
      draft.stored[field] = raw;
      draft.ready = !draft.conflict;
      libraryDrafts.set(id, draft);
    }
  } catch {
    // In private browsing or when storage is unavailable, the open tab can still save online.
  }
}

function persistLibraryEdit(id, draft, field, overwrite = false) {
  const key = libraryEditPrefix + id + ':' + field;
  try {
    if (!overwrite && localStorage.getItem(key) !== (draft.stored[field] ?? null)) return;
    if (Object.hasOwn(draft.changes, field)) {
      const raw = JSON.stringify({
        value:draft.changes[field], base:draft.base[field], version:draft.version,
        token:crypto.randomUUID(),
      });
      localStorage.setItem(key, raw);
      draft.stored[field] = raw;
    } else {
      localStorage.removeItem(key);
      delete draft.stored[field];
      delete draft.base[field];
    }
    draft.storageError = false;
  } catch {
    draft.storageError = true;
    draft.message = 'This browser could not keep your edit on this device. Keep this tab open until it saves.';
  }
}

const sameLibraryValue = (left, right) => JSON.stringify(left) === JSON.stringify(right);

function stageLibraryEdit(card, draft, field, value) {
  if (!draft.conflict) draft.message = '';
  if (!Object.hasOwn(draft.base, field)) draft.base[field] = editableValue(card, field);
  if (!draft.saving && sameLibraryValue(value, editableValue(card, field))) delete draft.changes[field];
  else draft.changes[field] = value;
  persistLibraryEdit(card.id, draft, field, Object.hasOwn(draft.changes, field));
}

function reconcileLibraryDraft(card, draft) {
  let conflict = false;
  for (const field of Object.keys(draft.changes)) {
    const current = editableValue(card, field);
    if (sameLibraryValue(current, draft.changes[field])) {
      delete draft.changes[field];
      persistLibraryEdit(card.id, draft, field);
    } else if (!sameLibraryValue(current, draft.base[field])) conflict = true;
  }
  draft.version = card.version;
  draft.conflict = conflict;
  if (conflict) {
    draft.ready = false;
    draft.message = 'This field also changed in Notion. Your edit is kept here.';
  } else if (!Object.keys(draft.changes).length) {
    draft.ready = false;
    draft.message = '';
  }
}

async function resumeLibraryEdits() {
  clearTimeout(libraryRetryTimer);
  if (demo || !navigator.onLine) return;
  readLibraryEdits();
  if (![...libraryDrafts.values()].some(draft => Object.keys(draft.changes).length)) return;
  if (!csrf) {
    if (reconnecting) return;
    reconnecting = true;
    try { await start(); } finally { reconnecting = false; }
    return;
  }
  if (libraryLoading || [...libraryDrafts.values()].some(draft => draft.saving)) {
    scheduleLibraryRetry();
    return;
  }
  const activeEditor = document.activeElement?.closest('.library-editor');
  if (activeEditor || $('review-editor').open) {
    scheduleLibraryRetry();
    return;
  }
  for (const draft of libraryDrafts.values()) {
    if (Object.keys(draft.changes).length) draft.ready = true;
  }
  await loadLibrary();
}

function scheduleLibraryRetry() {
  clearTimeout(libraryRetryTimer);
  libraryRetryTimer = setTimeout(() => void resumeLibraryEdits(), 15000);
}

addEventListener('online', () => void resumeLibraryEdits());
let libraryToastTimer;
let libraryToastAction;
function hideLibraryToast() {
  clearTimeout(libraryToastTimer);
  libraryToastAction = undefined;
  $('library-toast').hidden = true;
}

function showLibraryToast(message, action, { label = 'Undo', error = false } = {}) {
  clearTimeout(libraryToastTimer);
  libraryToastAction = action;
  const toast = $('library-toast');
  const button = $('library-toast-action');
  toast.classList.toggle('library-toast-error', error);
  $('library-toast-message').textContent = message;
  button.textContent = label;
  button.hidden = !action;
  toast.hidden = false;
  libraryToastTimer = setTimeout(hideLibraryToast, 6000);
}

$('library-toast-action').onclick = () => {
  const action = libraryToastAction;
  hideLibraryToast();
  if (action) action();
};

function editableValue(card, field) {
  if (field === 'importance') return card.importance ?? 'Medium';
  return field === 'prompt' ? card.rawPrompt : card[field];
}

let reviewEditId;
const reviewEditFields = ['title', 'prompt', 'answer', 'importance'];
function updateReviewEditControls() {
  const card = queue[0];
  const draft = libraryDrafts.get(card?.id);
  const saving = Boolean(draft?.saving);
  const priority = $('card-priority');
  priority.hidden = !card || demo || !csrf;
  priority.disabled = busy;
  $('issue-open').hidden = priority.hidden;
  $('issue-open').disabled = busy || saving;
  if (card) {
    priority.value = draft?.changes.importance ?? editableValue(card, 'importance');
    $('priority-label').textContent = priority.value + ' priority';
  }
  $('review-edit-open').disabled = busy || saving;
  for (const button of document.querySelectorAll('#review [data-rating]')) button.disabled = busy || saving;
}

function reviewDraft(card) {
  const draft = libraryDrafts.get(card.id) ?? newLibraryDraft(card.version);
  if (!Object.keys(draft.changes).length && !draft.saving) draft.version = card.version;
  draft.card = card;
  libraryDrafts.set(card.id, draft);
  return draft;
}

function flagIssue(card) {
  const dialog=$('issue-dialog'), send=$('issue-send');
  $('issue-question').textContent=card.prompt;
  $('issue-note').value='';
  $('issue-error').textContent='';
  dialog.oncancel=e=>{if(send.disabled)e.preventDefault()};
  $('issue-close').onclick=()=>dialog.close();
  send.onclick=async()=>{
    send.disabled=$('issue-close').disabled=true;
    try {
      const updated=await api('/api/card',{method:'POST',body:JSON.stringify({
        cardId:card.id,version:card.version,tags:[...card.tags,reviewFlag],issueNote:$('issue-note').value
      })});
      Object.assign(card,updated);
      const cached=libraryCards?.find(c=>c.id===card.id);
      if(cached)Object.assign(cached,updated);
      if(queue.some(c=>c.id===card.id)){
        queue=queue.filter(c=>c.id!==card.id);
        total=reviewed+queue.length;
        drawCard();
      }
      dialog.close();
      if(libraryCards)drawLibrary();
      showLibraryToast('Card paused. Follow the revision request in Inbox → Requested.');
      void loadInbox(false);
    } catch(error){ $('issue-error').textContent=error.message }
    finally { send.disabled=$('issue-close').disabled=false }
  };
  dialog.showModal();
}
$('issue-open').onclick=()=>flagIssue(queue[0]);

const priorityCycle = ['Low', 'Medium', 'High'];
$('card-priority').onclick = async event => {
  const card = queue[0];
  if (!card || busy || demo || !csrf || event.currentTarget.disabled) return;
  const draft = reviewDraft(card);
  const index = priorityCycle.indexOf(event.currentTarget.value);
  const step = event.metaKey ? -1 : 1;
  const next = priorityCycle[(index + step + priorityCycle.length) % priorityCycle.length];
  stageLibraryEdit(card, draft, 'importance', next);
  updateReviewEditControls();
  await saveLibraryDraft(card.id);
  updateReviewEditControls();
};

$('review-edit-open').onclick = () => {
  const card = queue[0];
  if (!card || busy || demo || !csrf) return;
  const draft = reviewDraft(card);
  reviewEditId = card.id;
  for (const field of reviewEditFields) {
    const input = $('review-edit-' + field);
    input.value = draft.changes[field] ?? editableValue(card, field);
    input.oninput = () => stageLibraryEdit(card, draft, field, input.value);
  }
  drawSources($('review-edit-sources'), card.sources);
  $('review-editor').showModal();
  $('review-edit-prompt').focus();
};

$('review-edit-done').onclick = () => $('review-editor').close();
$('review-editor').addEventListener('close', () => {
  const id = reviewEditId;
  reviewEditId = undefined;
  if (id) void saveLibraryDraft(id);
  if (queue[0]?.id === id) $('review-edit-open').focus({preventScroll:true});
});

async function saveLibraryDraft(cardId, undoing = false) {
  const draft = libraryDrafts.get(cardId);
  const libraryCard = libraryCards?.find(item => item.id === cardId);
  const reviewCard = queue.find(item => item.id === cardId) ?? draft?.card;
  const card = libraryCard && (!reviewCard || libraryCard.version >= reviewCard.version) ? libraryCard : reviewCard;
  if (!draft || !card) return;
  draft.ready = true;
  if (draft.saving || libraryLoading || draft.conflict) return;
  draft.ready = false;
  const changes = { ...draft.changes };
  if (!Object.keys(changes).length) return;
  if (!navigator.onLine || !csrf) {
    draft.message = draft.storageError
      ? 'Keep this tab open. The edit could not be stored on this device.'
      : 'Edit kept on this device. It will sync when you’re online and signed in.';
    draft.render?.();
    showLibraryToast(draft.message, undefined, {error:true});
    return;
  }
  const previous = Object.fromEntries(Object.keys(changes).map(key => [key, editableValue(card, key)]));
  draft.saving = true;
  updateReviewEditControls();
  draft.message = '';
  draft.render?.();
  try {
    const updated = await api('/api/card', {
      method:'POST', body:JSON.stringify({cardId, version:draft.version, ...changes}),
    });
    const flagChanged = card.tags.includes(reviewFlag) !== updated.tags.includes(reviewFlag);
    Object.assign(card, updated);
    if (libraryCard && libraryCard !== card) Object.assign(libraryCard, updated);
    if (draft.card && draft.card !== card) Object.assign(draft.card, updated);
    for (const item of queue) if (item.id === cardId) Object.assign(item, updated);
    if (flagChanged) {
      queue = queue.filter(item => !item.tags.includes(reviewFlag));
      drawCard();
      void loadQueue(true);
    } else if (queue[0]?.id === cardId) {
      const wasRevealed = revealed;
      drawCard();
      if (wasRevealed) reveal(false);
    }
    draft.version = updated.version;
    for (const key of Object.keys(changes)) {
      if (sameLibraryValue(draft.changes[key], changes[key])) delete draft.changes[key];
      else draft.base[key] = editableValue(updated, key);
      persistLibraryEdit(cardId, draft, key);
    }
    if (undoing) showLibraryToast('Edit undone');
    else showLibraryToast('Saved to Notion', () => {
      const openDraft = libraryDrafts.get(cardId);
      if (!openDraft || openDraft.saving || Object.keys(openDraft.changes).length ||
          openDraft.version !== updated.version) {
        showLibraryToast('This card has newer edits.');
        return;
      }
      for (const [key, value] of Object.entries(previous)) stageLibraryEdit(card, openDraft, key, value);
      openDraft.render?.();
      void saveLibraryDraft(cardId, true);
    });
  } catch (error) {
    draft.conflict = error.status === 409;
    draft.message = draft.conflict
      ? 'Card changed in Notion. Checking for conflicts…'
      : !navigator.onLine
        ? 'You’re offline. Your edit is still pending.'
        : error.status
          ? `Couldn’t save to Notion. ${error.message}`
          : 'Couldn’t reach Notion. Your edit is still pending.';
    showLibraryToast(draft.message,
      draft.conflict ? undefined : () => void saveLibraryDraft(cardId, undoing),
      { label:'Retry', error:true },
    );
    draft.ready = false;
    if ((!error.status || error.status === 409 || error.status >= 500) && navigator.onLine) scheduleLibraryRetry();
  } finally {
    draft.saving = false;
    updateReviewEditControls();
    draft.render?.();
    if (draft.ready) void saveLibraryDraft(cardId);
  }
}

let librarySort = 'card', libraryAscending = true;

for (const key of ['card', 'due', 'added', 'edited']) {
  $('library-sort-' + key).onclick = () => {
    libraryAscending = librarySort !== key || !libraryAscending;
    librarySort = key;
    drawLibrary();
  };
}

function showLibrary(open) {
  hideInbox();
  $('library-view').hidden = !open;
  if (open) showProgress(false);
  $('study-view').hidden = open || !$('progress-view').hidden;
  $('library-open').setAttribute('aria-expanded', String(open));
  $('library-open').textContent = open ? 'Back to review' : 'Library';
}

function drawLibrary() {
  if (!libraryCards) return;
  const filter = $('library-filter');
  const selected = filter.value;
  const options = new Map([
    ['priority', defaultGroups.length === 1 ? `Priority · ${groupLabel(defaultGroups[0])}` : 'Priority groups'],
    ['', 'All cards'],
  ]);
  const priorityScopes = defaultGroups.map(key => key.startsWith('tag:') ? key : `group:${groupLabel(key)}`);
  for (const card of libraryCards) {
    for (const group of card.groups) options.set(`group:${group}`, `Suggested · ${group}`);
    for (const tag of card.tags) options.set(`tag:${tag}`, `Tag · ${tag}`);
  }
  filter.replaceChildren(...[...options].map(([value, label]) => new Option(label, value)));
  if (options.has(selected)) filter.value = selected;
  const search = $('library-search').value.trim().toLowerCase();
  const visible = libraryCards.filter(card => {
    const scopes = [...card.groups.map(group => `group:${group}`), ...card.tags.map(tag => `tag:${tag}`)];
    const matches = filter.value === 'priority'
      ? !priorityScopes.length || priorityScopes.some(scope => scopes.includes(scope))
      : !filter.value || scopes.includes(filter.value);
    return matches &&
      [card.title, card.prompt, card.answer, ...card.groups, ...card.tags].join(' ').replace(/[\uE000-\uE007]/g,'').toLowerCase().includes(search);
  });
  for (const key of ['card', 'due', 'added', 'edited']) {
    $('library-sort-' + key).parentElement.setAttribute('aria-sort',
      librarySort === key ? (libraryAscending ? 'ascending' : 'descending') : 'none');
  }
  visible.sort((a, b) => {
    const byTitle = a.title.localeCompare(b.title);
    if (librarySort === 'card') return libraryAscending ? byTitle : -byTitle;
    const field = { due:'due', added:'createdAt', edited:'version' }[librarySort];
    const left = a[field], right = b[field];
    if (!left || !right) return Number(!left) - Number(!right) || byTitle;
    return (libraryAscending ? 1 : -1) * left.localeCompare(right) || byTitle;
  });
  $('library-status').textContent = `${visible.length} of ${libraryCards.length} cards`;
  $('library-rows').replaceChildren(...visible.map(libraryRow));
}

async function loadLibrary() {
  if (libraryLoading || !csrf || [...libraryDrafts.values()].some(draft => draft.saving)) return;
  readLibraryEdits();
  libraryLoading = true;
  $('library-refresh').disabled = true;
  loadingStatus($('library-status'),'Loading cards from Notion…');
  try {
    const optionsRequest = groupOptions ? Promise.resolve(groupOptions) : api('/api/groups').catch(() => null);
    const cards = [];
    let cursor;
    do {
      const params = cursor ? '?' + new URLSearchParams({cursor}) : '';
      const page = await api('/api/library' + params);
      cards.push(...page.cards);
      cursor = page.cursor;
    } while (cursor);
    groupOptions = await optionsRequest || groupOptions;
    libraryCards = cards;
    let conflict;
    for (const card of cards) {
      const draft = libraryDrafts.get(card.id);
      if (!draft) continue;
      reconcileLibraryDraft(card, draft);
      if (draft.conflict) conflict ??= card;
    }
    if (conflict) {
      showLibraryToast('Notion changed a field you edited. Your edit is kept on this device.', () => {
        if (location.pathname !== libraryPath) history.pushState(null, "", libraryPath);
        showLibrary(true);
        $('library-filter').value = '';
        $('library-search').value = conflict.title;
        drawLibrary();
        $('library-title').focus();
      }, {label:'View edit', error:true});
    }
    showGroupSummary();
    drawLibrary();
  } catch (error) {
    $('library-status').textContent = error.message;
    if (navigator.onLine && csrf && [...libraryDrafts.values()].some(draft => draft.ready)) scheduleLibraryRetry();
    return;
  } finally {
    libraryLoading = false;
    $('library-refresh').disabled = false;
  }
  for (const [id, draft] of libraryDrafts) {
    if (draft.ready) void saveLibraryDraft(id);
  }
}

function openLibrary(open) {
  if (!open) showProgress(false);
  showLibrary(open);
  if (open) {
    $('library-title').focus();
    void loadLibrary();
  }
}
$('library-open').onclick = () => {
  const open = $('library-view').hidden;
  history.pushState(null, '', open ? libraryPath : reviewPath);
  openLibrary(open);
};
addEventListener('popstate', () => {
  if (!csrf || demo) return;
  if (location.pathname === inboxPath) openInbox();
  else openLibrary(location.pathname === libraryPath);
});
$('library-refresh').onclick = loadLibrary;
$('library-search').oninput = drawLibrary;
$('library-filter').onchange = drawLibrary;
function libraryRow(card) {
  const row = document.createElement('tr');
  const draft = libraryDrafts.get(card.id) ?? newLibraryDraft(card.version);
  libraryDrafts.set(card.id, draft);
  const fields = new Map();
  function pills(values, kind) {
    const list = document.createElement('div');
    list.className = 'library-pills';
    for (const value of values) {
      const pill = document.createElement('span');
      pill.className = 'library-pill ' + kind;
      pill.textContent = value;
      list.append(pill);
    }
    return list;
  }
  const status = document.createElement('div');
  status.className = 'fine';
  status.setAttribute('role', 'status');
  const retry = document.createElement('button');
  retry.className = 'quiet';
  retry.textContent = 'Retry';
  retry.onclick = () => {
    if (draft.conflict) {
      draft.conflict = false;
      draft.version = card.version;
      for (const field of Object.keys(draft.changes)) {
        draft.base[field] = editableValue(card, field);
        persistLibraryEdit(card.id, draft, field);
      }
    }
    void saveLibraryDraft(card.id);
  };

  function updateActions() {
    status.textContent = draft.message;
    status.hidden = !draft.message;
    retry.textContent = draft.conflict ? 'Use my edit' : 'Retry';
    retry.hidden = !draft.message || draft.saving || !Object.keys(draft.changes).length ||
      draft.message === 'Card changed in Notion. Checking for conflicts…';
  }

  function addField(cell, key, label, original) {
    const editor = document.createElement('div');
    editor.className = `library-editor library-${key}`;
    const measure = document.createElement('div');
    measure.setAttribute('aria-hidden', 'true');
    const field = key==='title' ? document.createElement('textarea') : richField(document.createElement('span'),label);
    field.rows = 1;
    field.maxLength = 2000;
    field.setAttribute('aria-label', `${label} for ${card.title}`);
    field.placeholder = `Add ${label.toLowerCase()}`;
    if(key!=='title') field.dataset.placeholder=field.placeholder;
    field.value = draft.changes[key] ?? original;
    function fit() {
      // The zero-width character keeps a final blank line measurable.
      measure.textContent = (field.value || field.placeholder) + '\u200b';
    }
    field.oninput = () => {
      fit();
      stageLibraryEdit(card, draft, key, field.value);
      updateActions();
    };
    field.onblur = () => void saveLibraryDraft(card.id);
    fit();
    fields.set(key, {field, fit});
    if(key==='title') editor.append(measure);
    editor.append(field);
    cell.append(editor);
  }

  const cardCell = row.insertCell();
  addField(cardCell, 'title', 'Title', card.title);
  addField(cardCell, 'prompt', 'Prompt', card.rawPrompt);
  const importance = document.createElement('select');
  importance.className = 'library-importance';
  importance.setAttribute('aria-label', 'Importance for ' + card.title);
  importance.title = 'High shortens intervals by about 25%. Low lengthens them by about 50%.';
  for (const value of ['High', 'Medium', 'Low']) importance.add(new Option(value + ' importance', value));
  importance.value = draft.changes.importance ?? editableValue(card, 'importance');
  importance.onchange = () => {
    stageLibraryEdit(card, draft, 'importance', importance.value);
    void saveLibraryDraft(card.id);
  };
  cardCell.append(importance);
  const answerCell = row.insertCell();
  answerCell.dataset.label = 'Answer';
  addField(answerCell, 'answer', 'Answer', card.answer);
  const sources = document.createElement('div');
  sources.className = 'card-sources';
  drawSources(sources, card.sources);
  answerCell.append(sources);
  const categories = row.insertCell();
  categories.dataset.label = 'Categories';
  const suggested = pills(card.groups, 'suggested');
  categories.append(suggested);
  const tagCell = document.createElement('div');
  tagCell.className = 'library-tag-cell';
  categories.append(tagCell);
  function drawTags(focus = false) {
    const tags = draft.changes.tags ?? card.tags;
    const flagged = tags.includes(reviewFlag);
    const ordinaryTags = tags.filter(tag => tag !== reviewFlag);
    const list = pills(ordinaryTags, 'tag');
    const flag = document.createElement('button');
    flag.type = 'button';
    flag.className = 'quiet library-flag';
    flag.setAttribute('aria-pressed', String(flagged));
    flag.textContent = flagged ? '⚑ Revision requested · Clear' : 'Request revision';
    flag.disabled = !flagged && tags.length >= 30;
    flag.onclick = () => {
      if(!flagged)return flagIssue(card);
      if(!confirm('Resolve this issue and return the card to review?'))return;
      changeTags(ordinaryTags);
      tagCell.querySelector('.library-flag').focus();
    };
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'tag-control';
    add.textContent = '+';
    add.setAttribute('aria-label', 'Add Notion tag');

    function changeTags(next) {
      stageLibraryEdit(card, draft, 'tags', next);
      drawTags(true);
      displayedTags = JSON.stringify(draft.changes.tags ?? card.tags);
      void saveLibraryDraft(card.id);
    }

    for (const [i, pill] of [...list.children].entries()) {
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'tag-control';
      remove.textContent = '×';
      remove.setAttribute('aria-label', `Remove tag ${ordinaryTags[i]}`);
      remove.onclick = () => changeTags(tags.filter(tag => tag !== ordinaryTags[i]));
      pill.append(remove);
    }

    add.onclick = () => {
      const input = document.createElement('input');
      input.className = 'tag-input';
      input.placeholder = 'Tag name';
      input.maxLength = 100;
      input.setAttribute('aria-label', 'New Notion tag');
      const confirm = document.createElement('button');
      confirm.type = 'button';
      confirm.className = 'tag-control';
      confirm.textContent = 'Add';
      confirm.onclick = () => {
        const name = input.value.trim();
        if (!name || name.includes(',')) {
          input.setCustomValidity('Enter one tag name without commas.');
          input.reportValidity();
        } else if (tags.some(tag => tag.toLowerCase() === name.toLowerCase())) {
          input.setCustomValidity('This tag is already on the card.');
          input.reportValidity();
        } else if (tags.length >= 30) {
          input.setCustomValidity('Remove a tag before adding another.');
          input.reportValidity();
        } else changeTags([...tags, name]);
      };
      input.oninput = () => input.setCustomValidity('');
      input.onkeydown = event => {
        if (event.key === 'Enter') { event.preventDefault(); confirm.click(); }
        if (event.key === 'Escape') { event.preventDefault(); drawTags(true); }
      };
      const cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.className = 'tag-control';
      cancel.textContent = 'Cancel';
      cancel.onclick = () => drawTags(true);
      add.replaceWith(input, confirm, cancel);
      input.focus();
    };
    list.append(add);
    tagCell.replaceChildren(flag, list);
    if (focus) add.focus();
  }
  drawTags();
  const dueCell = row.insertCell();
  dueCell.dataset.label = 'Due';
  dueCell.textContent = card.due?.slice(0, 10) ?? '—';
  const actions = document.createElement('div');
  actions.className = 'library-row-actions';
  dueCell.append(actions);
  function timestampCell(label) {
    const cell = row.insertCell();
    cell.dataset.label = label;
    return timestamp => {
      const date = new Date(timestamp);
      const valid = timestamp && Number.isFinite(date.getTime());
      cell.textContent = valid ? date.toLocaleDateString() : '—';
      cell.title = valid ? date.toLocaleString() : '';
    };
  }
  const showAdded = timestampCell('Added');
  const showEdited = timestampCell('Last edited');
  showAdded(card.createdAt);
  showEdited(card.version);
  const notion = document.createElement('a');
  notion.href = card.url;
  notion.target = '_blank';
  notion.rel = 'noopener noreferrer';
  notion.textContent = 'Notion ↗';
  actions.append(notion, status, retry);
  let displayedTags = JSON.stringify(draft.changes.tags ?? card.tags);
  let displayedGroups = JSON.stringify(card.groups);
  draft.render = () => {
    updateActions();
    importance.value = draft.changes.importance ?? editableValue(card, 'importance');
    for (const [key, {field, fit}] of fields) {
      const value = draft.changes[key] ?? editableValue(card, key);
      if (field.value !== value) {
        field.value = value;
        fit();
      }
    }
    const tags = JSON.stringify(draft.changes.tags ?? card.tags);
    if (tags !== displayedTags) {
      displayedTags = tags;
      if (!tagCell.contains(document.activeElement)) drawTags();
    }
    const groups = JSON.stringify(card.groups);
    if (groups !== displayedGroups) {
      displayedGroups = groups;
      suggested.replaceChildren(...pills(card.groups, 'suggested').children);
    }
    showEdited(card.version);
  };
  updateActions();
  return row;
}

start();

// Topics and drafts stay outside the study queue until individually approved.
const inbox = $('inbox'), inboxList = $('inbox-list'), inboxStatus = inbox.querySelector('[role=status]');
let stage = 'topic', inboxItems = [], inboxLoad = 0;
const stages = {topic:'Suggestions',requested:'Requested',draft:'Drafts'};
const inStage = key => inboxItems.filter(i => (i.state==='publishing'?'draft':i.state)===key);
function badge(){
  const n = inboxItems.filter(i=>i.state!=='requested').length;
  const count=$('inbox-count');
  count.hidden=!n;
  count.textContent=n || '';
}
async function loadInbox(display){
  const ticket=++inboxLoad;
  if(display) loadingStatus(inboxStatus,'Loading…');
  try {
    const items=await api('/api/inbox');
    if (!csrf || ticket!==inboxLoad) return;
    inboxItems=items;
    badge();
    if(display){
      if(!inStage(stage).length) stage=Object.keys(stages).find(k=>inStage(k).length)||'topic';
      drawInbox();
    }
  } catch(error){if(display) inboxStatus.textContent=error.message;}
}
// Poll only outstanding work. Keep local input values and focus during edits.
let pollingInbox=false;
async function checkDrafts(includeExternal=false){
  if(pollingInbox || inbox.hidden || document.hidden || !csrf || (!includeExternal && !inStage('requested').length))return;
  const ticket=inboxLoad;
  pollingInbox=true;
  try {
    const rows=await api('/api/inbox');
    if(ticket!==inboxLoad || inbox.hidden || !csrf || inboxList.querySelector('button:disabled'))return;
    if(stage==='draft' && (inboxList.contains(document.activeElement)||saveActive?.dirty?.()))return;
    const before=inStage('draft').map(i=>i.id+':'+i.revision).join(',');
    const prior=new Map(inboxItems.map(item=>[item.id,item]));
    const added=rows.filter(i=>i.state==='draft' && !prior.has(i.id)).length;
    inboxItems=rows.map(i=>{
      const prev=prior.get(i.id);

      return prev && prev.revision===i.revision && prev.state===i.state && i.state!=='requested'?prev:i;
    });
    badge();
    if(stage==='requested' || !inboxList.childElementCount || (stage==='draft' && before!==inStage('draft').map(i=>i.id+':'+i.revision).join(','))){
      if(!inStage(stage).length && inStage('draft').length)stage='draft';
      drawInbox();
    }else{
      inbox.querySelectorAll('nav button').forEach((tab,i)=>{
        const key=Object.keys(stages)[i];
        tab.textContent=stages[key]+' · '+inStage(key).length;
      });
    }
    if(added && stage==='draft' && inboxList.querySelector('aside')){
      renderSidebar(inboxList.querySelector('aside'));
    }
    if(added)inboxStatus.textContent=added+' new '+(added===1?'draft':'drafts')+' ready for review in Drafts.';
  }catch{inboxStatus.textContent='Unable to check drafting status. Retrying…'}
  finally{pollingInbox=false}
}
setInterval(checkDrafts,5000);
setInterval(()=>checkDrafts(true),30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void checkDrafts(true)});
function append(parent,tag,label=''){
  const el=document.createElement(tag); el.textContent=label; parent.append(el); return el;
}
let selectedDraft, mobileEditor=false, saveActive=null;
function refreshInboxAge(time){
  const minutes=Math.floor((Date.now()-Date.parse(time.dateTime))/60000);
  const [value,unit]=minutes<60?[minutes,'minute']:minutes<1440?[Math.floor(minutes/60),'hour']:[Math.floor(minutes/1440),'day'];
  const age=minutes<1?'just now':value+' '+unit+(value===1?'':'s')+' ago';
  time.textContent=(time.dataset.request?'Requested ':'Added ')+age+(time.classList.contains('exact')?' · '+time.title:'');
}
function inboxAge(parent,item,exact=false){
  if(!item.addedAt || !Number.isFinite(Date.parse(item.addedAt)))return;
  const date=new Date(item.addedAt);
  const time=append(parent,'time');
  time.className=exact?'inbox-age exact':'inbox-age';
  if(item.checkCard)time.dataset.request="true";
  time.dateTime=date.toISOString();
  time.title=date.toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
  refreshInboxAge(time);
}
setInterval(()=>document.querySelectorAll('.inbox-age').forEach(refreshInboxAge),30000);

function renderSidebar(side){
  side.replaceChildren();
  const drafts=inStage('draft');
  append(side,'strong',drafts.length+' '+(drafts.length===1?'draft':'drafts'));
  drafts.forEach((row,i)=>{
    const btn=append(side,'button');
    btn.type='button';
    btn.dataset.id=row.id;
    btn.setAttribute('aria-current',String(row.id===selectedDraft));
    append(btn,'small',String(i+1).padStart(2,'0'));
    const entry=append(btn,'div');
    append(entry,'span',row.title||'Untitled');
    if(row.checkCard){
      const meta=append(entry,'div');
      meta.className='fact-meta';
      append(meta,'b','Revision request');
      inboxAge(meta,row);
    }else inboxAge(entry,row);
    btn.onclick=async()=>{
      if(saveActive && !await saveActive())return;
      selectedDraft=row.id;
      mobileEditor=true;
      drawInbox();
    };
  });
}

function draftEditor(form,item,content,decisions,fields,meta,result,footer){
  const back=append(form,'button','‹  All drafts');
  back.type='button';back.className='quiet draft-back';
  form.prepend(back);
  back.onclick=async()=>{
    if(await saveActive()){mobileEditor=false;drawInbox()}
  };
  const title=fields.title;
  title.setAttribute('aria-label','Title');
  title.className='draft-title';
  const titleBox=title.parentElement;
  titleBox.replaceWith(title);
  for(const key of ['prompt','answer']){
    const el=fields[key];
    el.dataset.placeholder=key==='prompt'?'Question':'Answer';
    el.parentElement.replaceWith(el);
  }
  const details=append(content,'details');
  append(details,'summary','Edit source & details');
  details.append(fields.source.parentElement,fields.url.parentElement,content.querySelector('p'));
  content.insertBefore(meta,details);
  function citation(){
    meta.replaceChildren();
    if(item.url.startsWith('https://')){
      const link=append(meta,'a',item.source+' ↗');
      link.href=item.url;link.target='_blank';link.rel='noreferrer';
    }
  }
  citation();
  details.oninput=citation;
  decisions.querySelector('.draft-status').remove();
  const chips=decisions.querySelector('fieldset');
  const tagsBox=append(decisions,'div');
  chips.before(tagsBox);
  const pills=append(tagsBox,'div');
  pills.className='library-pills draft-tags';
  const picker=append(tagsBox,'div');
  picker.className='draft-picker';picker.hidden=true;
  const search=append(picker,'input');
  search.placeholder='Search or create a tag';
  search.setAttribute('aria-label',search.placeholder);
  const choices=append(picker,'div');
  let tags=[item.tag,...(item.extraTags||[])].filter(Boolean);
  function setTags(next){
    if(next.length>30){result.textContent='Choose up to 30 tags.';return}
    tags=next;
    item.tag=tags[0]||'';
    item.extraTags=tags.slice(1);
    renderTags();
    changed();
  }
  function renderTags(){
    pills.replaceChildren();
    tags.forEach(name=>{
      const pill=append(pills,'span',name);
      pill.className='library-pill tag';
      const x=append(pill,'button','×');
      x.type='button';x.className='tag-control';x.setAttribute('aria-label','Remove '+name);
      x.onclick=()=>{setTags(tags.filter(t=>t!==name));if(!tags.length)openPicker()};
    });
    const plus=append(pills,'button','+ Tag');
    plus.type='button';plus.className='tag-control';
    plus.onclick=openPicker;
  }
  function options(){
    choices.replaceChildren();
    const q=search.value.trim(), lower=q.toLowerCase();
    const names=new Set([...(groupOptions?.tags||[]),...inboxItems.flatMap(t=>[t.tag,...(t.extraTags||[])])].filter(Boolean));
    function option(name,create=false){
      const b=append(choices,'button',create?'＋ Create “'+name+'”':name);
      b.type='button';
      b.onclick=()=>{
        setTags([...tags,name]);
        picker.hidden=true;
        pills.lastElementChild.focus();
      };
    }
    const exists=name=>tags.some(t=>t.toLowerCase()===name.toLowerCase());
    for(const name of [...names].sort())if(!exists(name)&&name.toLowerCase().includes(lower))option(name);
    if(q && !q.includes(',') && q.length<=100 && ![...names].some(t=>t.toLowerCase()===lower))option(q,true);
    if(!choices.childElementCount)append(choices,'small',q?'No more matches':'Type to create a tag');
  }
  async function openPicker(){
    picker.hidden=false;search.value='';options();search.focus();
    if(!groupOptions)try{groupOptions=await api('/api/groups');options()}catch{append(choices,'small','Could not load Library tags.')}
  }
  search.oninput=options;
  search.onkeydown=e=>{
    if(e.key==='Enter'){e.preventDefault();choices.querySelector('button')?.click()}
    if(e.key==='Escape'){picker.hidden=true;pills.lastElementChild.focus()}
  };
  tagsBox.onfocusout=e=>{if(!tagsBox.contains(e.relatedTarget))picker.hidden=true};
  renderTags();

  if(item.checkCard){
    const badge=append(content,'small','Reviews paused');
    badge.className='check-paused';
    content.querySelector('.revision-header').append(badge);
    fields.notes.className='revision-note';
    fields.notes.setAttribute('aria-label','Revision request note');
    title.before(fields.notes);
    const comparison=append(content,'div');
    comparison.className='check-compare';
    fields.answer.before(comparison);
    const old=append(comparison,'div');
    append(old,'strong','Previous answer');
    showRich(append(old,'div'),item.originalAnswer||'Unavailable');
    const next=append(comparison,'div');
    const edit=append(next,'button','Proposed answer  ✎');
    edit.type='button';
    edit.onclick=()=>fields.answer.focus();
    next.append(fields.answer);
    fields.answer.setAttribute('aria-label','Proposed answer');
    const reason=details.querySelector('p');
    reason.replaceChildren();
    reason.className='check-reason';
    append(reason,'strong','What changed? ');
    for(const part of item.reason.split(/(https:\/\/[^\s]+[\w/])/g)){
      if(part.startsWith('https://')){
        try{
          const url=new URL(part);
          const link=append(reason,'a',url.hostname.replace(/^www\./,'')+' ↗');
          link.href=url.href;link.target='_blank';link.rel='noreferrer';
          continue;
        }catch{}
      }
      reason.append(part);
    }
    meta.before(reason);
    details.querySelector('summary').textContent='Edit title & source';
    details.querySelector('summary').after(title);
  }
  const notes=fields.notes;
  notes.hidden=!item.notes;
  const revise=footer.querySelector('[data-action=request]');
  const request=revise.onclick;
  revise.onclick=()=>{
    if(!notes.hidden && notes.value.trim())return request();
    notes.hidden=false;notes.focus();revise.textContent='Send request';
  };
  footer.append(footer.querySelector('[data-action=add]'));
  footer.prepend(footer.querySelector('[data-action=skip]'));
  const keys=['title','prompt','answer','source','url','notes','importance','tag','extraTags'];
  let pending=false, saving, timer;
  function changed(){
    pending=true;
    result.textContent='Unsaved changes';
    clearTimeout(timer);
    timer=setTimeout(flush,600);
    const current=inboxList.querySelector('.draft-side [aria-current=true] span');
    if(current)current.textContent=item.title||'Untitled';
  }
  async function flush(){
    clearTimeout(timer);
    if(saving)return saving;
    if(!pending)return true;
    saving=(async()=>{
      while(pending){

        pending=false;
        result.textContent='Saving…';
        const body={id:item.id,revision:item.revision,action:'save'};
        for(const k of keys)body[k]=item[k];
        try{
          const saved=await api('/api/inbox',{method:'POST',body:JSON.stringify(body)});
          item.revision=saved.revision??(item.revision+1);
          result.textContent='Draft saved';
        }catch(e){pending=true;result.textContent='Draft not saved. '+e.message;return false}
      }
      return true;
    })();
    try{return await saving}finally{saving=null}
  }
  flush.dirty=()=>Boolean(pending||saving);
  saveActive=flush;
  form.addEventListener('input',e=>{if(e.target!==search)changed()});
  form.addEventListener('change',e=>{if(e.target.type==='radio')changed()});
  form.addEventListener('focusout',()=>{if(pending)void flush()});
}

function drawInbox(){
  saveActive=null;
  inboxList.className='';
  const nav=inbox.querySelector('nav');
  nav.replaceChildren();
  inboxList.replaceChildren();

  for(const [key,label] of Object.entries(stages)){
    const tab=append(nav,'button',label+' · '+inStage(key).length);
    tab.className='quiet'; tab.setAttribute('aria-pressed',String(stage===key));
    tab.onclick=async()=>{if(saveActive && !await saveActive())return; stage=key;mobileEditor=false;drawInbox()};
  }
  inboxStatus.textContent=!inStage(stage).length?'Nothing waiting here.':stage==='requested'?
    'Finished cards appear in Drafts automatically.':stage==='topic'?'':'Only “Add to Library” creates a Notion card.';
  let rows=inStage(stage);
  if(stage==='draft' && rows.length){
    const active=rows.find(row=>row.id===selectedDraft)||rows[0];
    selectedDraft=active.id;
    inboxList.className='draft-workspace'+(mobileEditor?' editing':'');
    const side=append(inboxList,'aside');
    side.className='draft-side';
    renderSidebar(side);
    const current=side.querySelector('[aria-current=true]');
    if(current.offsetTop+current.offsetHeight>side.clientHeight)side.scrollTop=current.offsetTop-60;
    rows=[active];
  }
  for(const item of rows){
    const form=append(inboxList,'form');
    form.onsubmit=e=>e.preventDefault();
    form.className='inbox-'+item.state;
    const content=append(form,'div');
    content.className='inbox-content';
    if(item.checkCard){
      const header=append(content,'div');
      header.className='fact-meta revision-header';
      append(header,'b','Revision request');
      inboxAge(header,item,true);
      if(item.state==='requested' && item.notes)append(content,'blockquote',item.notes);
    }else inboxAge(content,item,true);
    const decisions=append(form,'div');
    decisions.className='inbox-decisions';
    if(item.state==='requested'||item.state==='draft'){
      const status=append(decisions,'strong',item.state==='draft'?'Ready for review':item.drafting?'Drafting':'Queued');
      status.className='draft-status';
      if(item.state==='requested'){
        const message=append(decisions,'p',item.checkCard?'Paused until resolved. Findings will appear in Drafts.':item.drafting?'Creating your cards now.':'Waiting for source research on your Mac. Checked hourly while available.');
        message.className='request-progress';
      }
    }
    const meta=append(content,'div');
    meta.className='inbox-meta';
    const fields={};
    function field(key,label,rows=0,parent=content){
      if(key==='importance'){
        const chips=append(decisions,'fieldset');
        chips.className='importance-chips';
        append(chips,'legend',label);
        for(const level of ['High','Medium','Low']){
          const chip=append(chips,'label');
          const radio=append(chip,'input');
          radio.type='radio'; radio.name='importance'; radio.value=level;
          radio.checked=item.importance===level;
          radio.onchange=()=>{item.importance=level};
          append(chip,'span',level);
        }
        fields.importance=form.elements.namedItem('importance');
        return;
      }
      const box=append(parent,'label',label);
      const control=rows ? richField(append(box,'div'),label) : append(box,'input');
      if(rows)control.rows=rows;
      control.value=item[key]; fields[key]=control;
      control.oninput=()=>{item[key]=control.value};
    }
    if(item.state==='draft'){
      field('title','Title'); field('prompt','Question',2); field('answer','Answer',4);
      field('source','Source label');field('url','Source URL');
    } else {
      append(content,'h3',item.title);
      const ul=append(content,'ul');
      for(const line of item.outline.split('\n'))append(ul,'li',line);
    }
    append(content,'p',item.reason);
    if(item.state==='topic'){
      const tag=append(meta,'input');
      tag.className='inbox-tag';
      tag.setAttribute('aria-label','Tag');
      tag.placeholder='Tag';
      tag.value=item.tag;
      tag.oninput=()=>{item.tag=tag.value};
      fields.tag=tag;
    }
    if(item.url.startsWith('https://')){
      const link=append(meta,'a',item.source+' ↗');link.href=item.url;link.target='_blank';link.rel='noreferrer';
    }
    if(['draft','topic'].includes(item.state)){
      field('importance','Importance');
      const notes=append(decisions,'textarea');
      notes.rows=2;
      notes.placeholder='Add instructions or feedback…';
      notes.setAttribute('aria-label','Instructions or feedback');
      notes.value=item.notes;
      notes.oninput=()=>{item.notes=notes.value};
      fields.notes=notes;
      if(item.state==='topic'){
        const choices=["One-off — unlikely to need this again","Already know this","Less like this","More like this","Never suggest this topic"];
        const group=append(decisions,'fieldset');
        group.className='inbox-checks';
        notes.before(group);
        append(group,'legend','Feedback');
        const lines=item.notes.split('\n');
        fields.notes.value=lines.filter(line=>!choices.includes(line)).join('\n');
        const checks=choices.map(choice=>{
          const label=append(group,'label');
          const box=append(label,'input');
          box.type='checkbox'; box.value=choice; box.checked=lines.includes(choice);
          label.append(choice);
          return box;
        });
        const syncNotes=()=>{
          item.notes=[fields.notes.value,...checks.filter(c=>c.checked).map(c=>c.value)].filter(Boolean).join('\n');
        };
        fields.notes.oninput=syncNotes;
        group.oninput=syncNotes;
      }
    } else append(decisions,'p',[item.importance,item.checkCard?'':item.notes].filter(Boolean).join(' · '));
    const result=append(decisions,'p');result.setAttribute('role','status');
    const footer=append(decisions,'footer');
    function action(key,label,primary=false){
      const button=append(footer,'button',label);button.type='button';button.dataset.action=key;button.className=primary?'button primary':'quiet';
      button.onclick=async()=>{
        const feedback=key==='skip' && fields.notes && item.notes.trim();
        if(key==='skip'&&!confirm(feedback?'Skip this item and save your feedback?':'Remove this item from your Inbox?'))return;
        if(item.state==='draft' && saveActive && !await saveActive())return;
        if(form.inert)return;
        form.inert=true;
        const controls=form.querySelectorAll('button,input,select,textarea');
        controls.forEach(el=>el.disabled=true);
        result.textContent='Saving…';
        try{
          const body={id:item.id,revision:item.revision,action:key==='skip'&&item.state==='requested'?'cancel':key};
          for(const [k,c] of Object.entries(fields))body[k]=k==='notes'?item.notes:c.value;
          if(item.state==='draft'){body.tag=item.tag;body.extraTags=item.extraTags||[]}
          await api('/api/inbox',{method:'POST',body:JSON.stringify(body)});
          if(item.state==='draft'){
            const drafts=inStage('draft'), index=drafts.indexOf(item);
            selectedDraft=(drafts[index+1]||drafts[index-1])?.id;
          }
          if(key==='save'){item.revision++;result.textContent='Saved';return}
          if(item.checkCard && key==='add')libraryCards=null;
          ++inboxLoad;
          if(key==='request'){item.state='requested';item.revision++;stage='requested'}
          else inboxItems=inboxItems.filter(i=>i!==item);
          badge();drawInbox();
          inboxStatus.textContent=key==='request'?'Request received. Checking progress…':key==='skip'?(feedback?'Skipped and feedback saved.':'Removed.'):'Added to Notion. Refresh Library to see it.';
          if(key==='request')setTimeout(checkDrafts,100);
        }catch(error){result.textContent=error.message+' Refresh Inbox to check its status.'}
        finally{form.inert=false;controls.forEach(el=>el.disabled=false)}
      };
    }
    if(item.state==='publishing'){
      action('check','Check Notion');
      const back=append(form,'button','‹ All drafts');
      back.type='button';back.className='draft-back quiet';
      back.onclick=()=>{mobileEditor=false;drawInbox()};
      continue;
    }
    if(item.state==='draft')action('add',item.checkCard?'Update card & resume':'Add to Library',true);
    if(item.state!=='requested'){
      action('request',item.state==='topic'?'Draft cards':'Request revision',item.state==='topic');
      if(item.state==='topic')action('save','Save edits');
    }
    if(item.checkCard && item.state==='requested')continue;
    action('skip',item.state==='requested'?'Cancel request':'Skip');
    if(fields.notes){
      const skip=footer.lastElementChild;
      skip.hidden=!!item.checkCard;
      const updateLabel=()=>{skip.textContent=item.notes.trim()?'Skip & save feedback':'Skip'};
      form.addEventListener('input',updateLabel);
      updateLabel();
    }
    if(item.state==='draft')draftEditor(form,item,content,decisions,fields,meta,result,footer);
  }
}
$('inbox-menu').onclick=()=>{
  const menu=$('inbox-menu');
  menu.setAttribute('aria-expanded',String(menu.getAttribute('aria-expanded')!=='true'));
};
function hideInbox(){
  $('inbox-menu').setAttribute('aria-expanded','false');
  inbox.hidden=true;
  $('inbox-open').removeAttribute('aria-current');
  document.title='Sunshine Cards · Devon Zuegel';
}
function openInbox(){
  showLibrary(false);
  showProgress(false);
  $('study-view').hidden=true;
  inbox.hidden=false;
  $('inbox-open').setAttribute('aria-current','page');
  document.title='Inbox · Sunshine Cards';
  $('inbox-title').focus({preventScroll:true});
  void loadInbox(true);
}
$('inbox-open').onclick=event=>{
  if(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if(location.pathname===inboxPath)return;
  history.pushState(null,'',inboxPath);
  openInbox();
  window.scrollTo(0,0);
};
$('inbox-refresh').onclick=async()=>{if(!saveActive || await saveActive())await loadInbox(true)};

async function editSchedule(){
  const area=$('schedule-controls'), status=$('schedule-status');
  area.replaceChildren();
  status.textContent='Loading schedule…';
  try {
    const [state,options]=await Promise.all([api('/api/review-schedule'),api('/api/groups')]);
    if(!$('settings').open)return;
    const {plan,revision}=state;
    const kinds=['Work','Fun','Miscellaneous'];
    function add(tag,text,parent=area){
      const el=document.createElement(tag); el.textContent=text; parent.append(el); return el;
    }
    status.textContent='';
    for(const [key,title] of [['vacation','Vacation · Fun only'],['weekends','Weekends · Fun only']]){
      const input=add('input','',add('label',title));
      input.type='checkbox'; input.checked=plan[key]; input.onchange=()=>plan[key]=input.checked;
    }
    add('p','Fun only overrides priority groups and review days. Cards must be marked Fun with no Work or Miscellaneous labels. Vacation stays on until you turn it off.');
    for(const kind of kinds){
      add('h3',kind);
      const row=add('div','');row.className='schedule-days';
      const days=new Set(plan.days[kind]??(kind==='Work'?[2,3,4,5,6]:[1,2,3,4,5,6,7]));
      for(const d of [2,3,4,5,6,7,1]){
        const day=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][d-1];
        const btn=add('button',day.slice(0,2),row);
        btn.setAttribute('aria-label',kind+' '+day);
        const paint=()=>btn.setAttribute('aria-pressed',String(days.has(d)));
        paint();btn.onclick=()=>{if(days.has(d))days.delete(d);else days.add(d);plan.days[kind]=[...days];paint()};
      }
    }
    add('p','Uses your reminder time zone. All assigned categories must allow the day. Unassigned cards follow your usual filters.');
    for(const [title,rows] of [['Groups',options.suggested],['Tags',options.tags.map(label=>({key:'tag:'+label,label}))]]){
      add('h3',title);
      for(const {key,label} of rows){
        const select=add('select','',add('label',label));
        for(const value of ['',...kinds])select.add(new Option(value||'Unassigned',value));
        select.value=plan.labels[key]||'';
        select.onchange=()=>{if(select.value)plan.labels[key]=select.value;else delete plan.labels[key]};
      }
    }
    const save=add('button','Save schedule');save.className='button primary wide';
    save.onclick=async()=>{
      save.disabled=true;status.textContent='Saving…';
      try {
        await api('/api/review-schedule',{method:'POST',body:JSON.stringify({plan,revision})});
        status.textContent='Schedule saved across devices.';
        scheduleStamp=''; await checkReviewSchedule();
      }catch(e){status.textContent=e.message}
      finally{save.disabled=false}
    };
  } catch(e){status.textContent=e.message}
}
async function checkReviewSchedule(){
  if(!csrf||demo||document.hidden||busy)return;
  try{
    const state=await api('/api/review-schedule');
    const stamp=state.revision+'-'+state.day;
    if(stamp!==scheduleStamp&&!busy&&csrf&&!demo)await loadQueue(true);
  }catch{/* Retry on the next foreground check. */}
}
setInterval(checkReviewSchedule,30000);
document.addEventListener('visibilitychange',checkReviewSchedule);

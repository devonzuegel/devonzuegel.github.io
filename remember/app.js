const API = 'https://cards-api.devonzuegel.com';
const $ = id => document.getElementById(id);
let csrf = '', pushKey = null, demo = false, queue = [], cursor = null, reviewed = 0, total = 0, busy = false, revealed = false;
let registration;
let syncPromise, prefetchedPage;
let progressData, progressRequest = 0, historyDays = 30;
const pendingPrefix = 'cards-review:';
const groupDefaultsKey = 'sunshine-cards-default-groups';
const initialGroup = 'auto:fundraise';
let defaultGroups = [initialGroup];
try {
  const stored = JSON.parse(localStorage.getItem(groupDefaultsKey) || 'null');
  if (Array.isArray(stored)) defaultGroups = stored.filter(group => typeof group === 'string').slice(0, 100);
} catch {}
let activeGroups = [...defaultGroups], groupOptions, editingDefaults, tagTarget;
const legacyPendingKey = 'cards-pending-review';
const samples = [
  { id:'sample-1', prompt:'What makes spaced repetition work?', answer:'Practice retrieving an idea just as it starts to fade. Each successful recall strengthens the memory, so the next review can be further away.', tags:['Learning'], next:{ again:10/1440, hard:1, good:3, easy:4 } },
  { id:'sample-2', prompt:'What is the difference between recognition and recall?', answer:'Recognition is noticing that something looks familiar. Recall is bringing it to mind without seeing the answer first.\n\nPause and try to retrieve the answer before revealing it.', tags:['Memory'], next:{ again:10/1440, hard:1, good:1, easy:4 } },
  { id:'sample-3', prompt:'What is one small habit you want to remember tomorrow?', answer:'Choose something small enough to do even on a busy day. A few deliberate minutes, repeated often, can go a long way.', tags:['Practice'], next:{ again:10/1440, hard:1, good:1, easy:4 } },
];
function notice(message = '') { $('notice').textContent = message; }
function show(section) { for (const id of ['welcome','review','complete']) $(id).hidden = id !== section; }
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
  for (const el of document.querySelectorAll('#review button')) el.disabled = value;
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
  $('prompt').textContent = c.prompt;
  $('answer').textContent = c.answer || 'No answer yet. Add one in Notion before reviewing this card.';
  drawSources($('answer-sources'), c.sources);
  $('tags-open').hidden = demo;
  $('card-tags').textContent = (c.tags || []).join(' · ');
  $('due-label').textContent = demo ? 'Sample card' : c.due ? 'Ready to revisit' : 'New to your practice';
  $('notion-link').hidden = !c.url;
  if (c.url) $('notion-link').href = c.url;
  $('answer-area').hidden = true; $('rating-area').hidden = true; $('reveal-area').hidden = false;
  $('rating-hint').textContent = demo ? '1–4 to rate · Sample reviews aren’t saved.' : '1–4 to rate · Your review is saved to Notion.';
  $('queue-label').textContent = `${queue.length}${cursor ? '+' : ''} ready to review`;
  $('progress-label').textContent = `${reviewed} reviewed`;
  $('progress').max = Math.max(1,total); $('progress').value = reviewed;
  for (const button of document.querySelectorAll('[data-rating]')) button.querySelector('small').textContent = intervalLabel(c.next[button.dataset.rating]);
  show('review');
  if (focus) { $('prompt').focus({ preventScroll:true }); $('review').scrollIntoView({ block:'start' }); }
  if (!demo && cursor && queue.length <= 8 && !prefetchedPage) {
    prefetchedPage = fetchPage(cursor).catch(() => null);
  }
}
function reveal() {
  if (busy || !queue.length) return;
  revealed = true;
  $('answer-area').hidden = false; $('reveal-area').hidden = true;
  $('rating-area').hidden = !queue[0].answer;
  if (queue[0].answer) document.querySelector('[data-rating="good"]').focus({ preventScroll:true });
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
  });
  return syncPromise;
}
function fetchPage(after) {
  const params = new URLSearchParams();
  if (after) params.set('cursor', after);
  for (const group of activeGroups) params.append('group', group);
  return api(`/api/cards?${params}`);
}
function groupLabel(key) {
  return groupOptions?.suggested.find(group => group.key === key)?.label ??
    (key === initialGroup ? 'Esmeralda fundraise' : key.slice(key.indexOf(':') + 1));
}
function showGroupSummary() {
  $('groups-summary').textContent = activeGroups.length
    ? activeGroups.map(groupLabel).join(', ')
    : 'All groups';
  $('priority-summary').textContent = defaultGroups.length
    ? defaultGroups.map(groupLabel).join(', ')
    : 'All groups';
}

async function loadQueue(preserveProgress = false) {
  if (busy) return;
  setBusy(true); notice('');
  try {
    prefetchedPage = null;
    if (demo) { queue = structuredClone(samples); cursor = null; }
    else {
      if (syncPromise && !await syncPromise) return;
      // Overlap the first queue request with the check for interrupted saves.
      const [serverPending, firstPage] = await Promise.all([api('/api/pending'), fetchPage()]);
      let page = firstPage;
      const localIds = new Set(pendingReviews().map(review => review.id));
      if (localIds.size || serverPending.length) {
        for (const review of serverPending) {
          if (!localIds.has(review.id)) queueReview(review);
        }
        if (!await syncReviews()) return;
        page = await fetchPage();
      }
      queue = page.cards;
      cursor = page.cursor;
    }
    if (preserveProgress !== true) reviewed = 0;
    total = reviewed + queue.length; drawCard();
  } catch (error) { notice(error.message || 'Cannot reach your cards. Please try again.'); }
  finally { setBusy(false); }
}
async function rate(rating) {
  if (busy || !revealed || !queue.length || !queue[0].answer) return;
  setBusy(true); notice('');
  const current = queue[0];
  let advanced = false;
  try {
    if (!demo) {
      // Persist the operation identity, never card text, before starting the write.
      const pending = pendingReviews();
      if (!pending.some(review => review.cardId === current.id)) {
        queueReview({ id:crypto.randomUUID(), cardId:current.id, version:current.version, rating, queuedAt:Date.now() });
      }
      void syncReviews();
    }
    queue.shift(); reviewed++; advanced = true;
    if (!queue.length && cursor && !demo) {
      const cached = prefetchedPage;
      prefetchedPage = null;
      const data = await cached || await fetchPage(cursor);
      if (!csrf) return;
      queue = data.cards; cursor = data.cursor; total += queue.length;
    }
    drawCard(true);
  } catch (error) {
    if (advanced && error.status !== 401) finish(true);
    notice(advanced ? 'Could not load the next cards. Check for due cards to retry.' : 'Could not queue your rating on this device. Please try again.');
  } finally { setBusy(false); }
}
async function start() {
  $('sign-in').href = `${API}/auth/login`;
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/remember/sw.js', { scope:'/remember/' }).then(r=>{ registration = r; }).catch(()=>{});
  show('welcome');
  try {
    const session = await api('/api/session'); csrf = session.csrf; pushKey = session.pushKey;
    if (demo) return;
    $('private-actions').hidden = false;
    $('progress-open').hidden = false;
    $('library-open').hidden = false;
    $('review-filters').hidden = false;
    showGroupSummary();
    if (!session.notionReady) { notice('Your sign-in works. The Notion connection still needs to be configured.'); return; }
    await loadQueue();
  } catch (error) {
    if (error.status === 401 && $('sign-in').hidden) {
      $('connection-note').textContent = 'GitHub sign-in still needs to be set up. You can try a sample session now.';
    } else if (error.status !== 401) {
      $('connection-note').textContent = 'The card service couldn’t be reached. You can try a sample session now.';
    }
  }
}
$('try-demo').onclick = () => { demo = true; $('demo-banner').hidden = false; $('private-actions').hidden = true; $('progress-open').hidden = true; $('library-open').hidden = true; loadQueue(); };
$('exit-demo').onclick = () => location.reload();
$('retry-save').onclick = () => { void syncReviews(); };
$('reveal').onclick = reveal;
for (const button of document.querySelectorAll('[data-rating]')) button.onclick = () => rate(button.dataset.rating);
$('refresh').onclick = loadQueue; $('check-again').onclick = loadQueue;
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

function drawActivity() {
  if (!progressData) return;
  const days = progressData.days.slice(-historyDays);
  const max = Math.max(1, ...days.map(day => day.count));
  const bars = days.map((day, i) => {
    const bar = document.createElement('div');
    bar.className = 'activity-bar';
    bar.style.height = day.count ? `${day.count / max * 100}%` : '2px';
    bar.title = `${formatDay(day.date)} · ${countFormat.format(day.count)} ${day.count === 1 ? 'review' : 'reviews'}`;
    if (!day.count) bar.dataset.empty = '';
    if (i === days.length - 1) bar.dataset.today = '';
    return bar;
  });
  $('activity-chart').replaceChildren(...bars);
  $('activity-dates').replaceChildren(...[formatDay(days[0].date), 'Today'].map(label => {
    const span = document.createElement('span');
    span.textContent = label;
    return span;
  }));
  $('activity-counts').replaceChildren(...days.map(day => statRow(formatDay(day.date), day.count)));
}

async function loadProgress() {
  const id = ++progressRequest;
  $('progress-refresh').disabled = true;
  $('progress-notice').textContent = 'Loading review history…';
  try {
    const data = await api('/api/progress');
    if (id !== progressRequest) return;
    progressData = data;
    $('metric-today').textContent = countFormat.format(data.today);
    $('metric-week').textContent = countFormat.format(data.week);
    $('metric-streak').textContent = `${data.currentStreak} ${data.currentStreak === 1 ? 'day' : 'days'}`;
    $('metric-best').textContent = `${data.bestStreak} ${data.bestStreak === 1 ? 'day' : 'days'}`;
    const goodOrEasy = data.ratingCounts.good + data.ratingCounts.easy;
    $('rating-summary').textContent = data.month
      ? `${countFormat.format(data.month)} reviews across ${countFormat.format(data.uniqueCards)} ${data.uniqueCards === 1 ? 'unique card' : 'unique cards'}. ${Math.round(100 * goodOrEasy / data.month)}% rated Good or Easy.`
      : 'Your rating breakdown will appear after your first saved review.';
    $('rating-breakdown').replaceChildren(...Object.entries(data.ratingCounts).map(([label, count]) =>
      statRow(label[0].toUpperCase() + label.slice(1), count)));
    $('progress-footnote').textContent = `Counts include reviews saved through Remember. Streaks look back 90 days. Days follow ${data.timezone.replaceAll('_', ' ')}.`;
    $('progress-notice').textContent = data.month ? '' : 'No saved reviews in the last 30 days.';
    drawActivity();
    $('progress-data').hidden = false;
  } catch (error) {
    if (id === progressRequest) $('progress-notice').textContent = error.message || 'Could not load review history. Try refreshing.';
  } finally {
    if (id === progressRequest) $('progress-refresh').disabled = false;
  }
}

function showProgress(open) {
  $('progress-view').hidden = !open;
  if (open) showLibrary(false);
  $('study-view').hidden = open || !$('library-view').hidden;
  $('progress-open').textContent = open ? 'Back to review' : 'Progress';
  $('progress-open').setAttribute('aria-expanded', String(open));
}

$('progress-open').onclick = () => {
  const open = $('progress-view').hidden;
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
  if (!$('library-view').hidden || document.querySelector('dialog[open]') || !$('progress-view').hidden || event.metaKey || event.ctrlKey || event.altKey || /INPUT|SELECT|TEXTAREA|BUTTON|A/.test(event.target.tagName) || $('review').hidden) return;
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
  $('settings').showModal(); $('settings-fields').disabled = true;
  $('groups-defaults').disabled = demo || !csrf;
  $('settings-note').textContent = demo || !csrf ? 'Sign in to save reminders and enable notifications.' : 'Loading your preferences…';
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
  $('groups-status').textContent = 'Loading groups…';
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

$('groups-open').onclick = () => { void openGroups(false); };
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
  show('welcome');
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
let librarySort = 'card', libraryAscending = true;

for (const key of ['card', 'due', 'added', 'edited']) {
  $('library-sort-' + key).onclick = () => {
    libraryAscending = librarySort !== key || !libraryAscending;
    librarySort = key;
    drawLibrary();
  };
}

function showLibrary(open) {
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
      [card.title, card.prompt, card.answer, ...card.groups, ...card.tags].join(' ').toLowerCase().includes(search);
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
  if (libraryLoading || [...libraryDrafts.values()].some(draft => draft.saving)) return;
  libraryLoading = true;
  $('library-refresh').disabled = true;
  $('library-status').textContent = 'Loading cards from Notion…';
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
    showGroupSummary();
    drawLibrary();
  } catch (error) {
    $('library-status').textContent = error.message;
  } finally {
    libraryLoading = false;
    $('library-refresh').disabled = false;
  }
}

$('library-open').onclick = () => {
  const open = $('library-view').hidden;
  showLibrary(open);
  if (open) {
    $('library-title').focus();
    void loadLibrary();
  }
};
$('library-refresh').onclick = loadLibrary;
$('library-search').oninput = drawLibrary;
$('library-filter').onchange = drawLibrary;
function libraryRow(card) {
  const row = document.createElement('tr');
  const draft = libraryDrafts.get(card.id) ?? {version:card.version, changes:{}, message:''};
  const fields = [];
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
  const save = document.createElement('button');
  save.className = 'quiet';
  save.textContent = 'Save';
  save.setAttribute('aria-label', `Save changes to ${card.title}`);
  const reset = document.createElement('button');
  reset.className = 'quiet';
  reset.textContent = 'Discard';
  const status = document.createElement('div');
  status.className = 'fine';
  status.setAttribute('role', 'status');

  function updateActions() {
    const dirty = Object.keys(draft.changes).length > 0;
    save.hidden = !dirty;
    save.disabled = !dirty || Boolean(draft.saving);
    reset.hidden = !dirty || Boolean(draft.saving);
    status.textContent = draft.message;
    for (const field of [...fields, ...tagCell.querySelectorAll("button, input")]) field.disabled = Boolean(draft.saving) || (field.classList.contains('library-flag') && (draft.changes.tags ?? card.tags).length >= 30 && field.getAttribute('aria-pressed') === 'false');
  }

  function addField(cell, key, label, original) {
    const field = document.createElement('textarea');
    field.className = 'tag-input';
    field.rows = key === 'answer' ? 3 : 2;
    field.maxLength = 2000;
    field.setAttribute('aria-label', `${label} for ${card.title}`);
    field.value = draft.changes[key] ?? original;
    field.oninput = () => {
      if (field.value === original && draft.version === card.version) delete draft.changes[key];
      else draft.changes[key] = field.value;
      draft.message = '';
      libraryDrafts.set(card.id, draft);
      updateActions();
    };
    const preview = document.createElement('button');
    preview.type = 'button';
    preview.className = `library-preview library-${key}`;
    preview.setAttribute('aria-label', `Edit ${label} for ${card.title}`);
    const expand = document.createElement('button');
    expand.type = 'button';
    expand.className = 'quiet';
    expand.setAttribute('aria-expanded', 'false');
    function showPreview() {
      preview.textContent = field.value || `Add ${label.toLowerCase()}`;
      const longAnswer = key === 'answer' && (field.value.length > 100 || field.value.includes('\n'));
      expand.hidden = !longAnswer;
      preview.classList.toggle('clamped', longAnswer && expand.getAttribute('aria-expanded') === 'false');
      expand.textContent = preview.classList.contains('clamped') ? 'Show more' : 'Show less';
    }
    expand.onclick = () => {
      expand.setAttribute('aria-expanded', String(expand.getAttribute('aria-expanded') === 'false'));
      showPreview();
    };
    field.hidden = true;
    preview.onclick = () => {
      preview.hidden = true;
      expand.hidden = true;
      field.hidden = false;
      field.focus();
    };
    field.onblur = () => {
      field.hidden = true;
      preview.hidden = false;
      showPreview();
    };
    fields.push(field, preview, expand);
    showPreview();
    cell.append(preview, field, expand);
  }

  const cardCell = row.insertCell();
  addField(cardCell, 'title', 'Title', card.title);
  addField(cardCell, 'prompt', 'Prompt', card.rawPrompt);
  const answerCell = row.insertCell();
  answerCell.dataset.label = 'Answer';
  addField(answerCell, 'answer', 'Answer', card.answer);
  const sources = document.createElement('div');
  sources.className = 'card-sources';
  drawSources(sources, card.sources);
  answerCell.append(sources);
  const categories = row.insertCell();
  categories.dataset.label = 'Categories';
  categories.append(pills(card.groups, 'suggested'));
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
    flag.textContent = flagged ? '⚑ Needs fact check · Clear' : 'Flag for fact check';
    flag.disabled = !flagged && tags.length >= 30;
    flag.onclick = () => {
      changeTags(flagged ? ordinaryTags : [...tags, reviewFlag]);
      tagCell.querySelector('.library-flag').focus();
    };
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'tag-control';
    add.textContent = '+';
    add.setAttribute('aria-label', 'Add Notion tag');

    function changeTags(next) {
      if (draft.version === card.version && JSON.stringify(next) === JSON.stringify(card.tags)) delete draft.changes.tags;
      else draft.changes.tags = next;
      draft.message = '';
      libraryDrafts.set(card.id, draft);
      drawTags(true);
      updateActions();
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
  for (const [label, timestamp] of [['Added', card.createdAt], ['Last edited', card.version]]) {
    const cell = row.insertCell();
    cell.dataset.label = label;
    const date = new Date(timestamp);
    cell.textContent = timestamp && Number.isFinite(date.getTime()) ? date.toLocaleDateString() : '—';
    if (timestamp && Number.isFinite(date.getTime())) cell.title = date.toLocaleString();
  }
  const notion = document.createElement('a');
  notion.href = card.url;
  notion.target = '_blank';
  notion.rel = 'noopener noreferrer';
  notion.textContent = 'Notion ↗';
  actions.append(save, reset, notion, status);
  reset.onclick = () => { libraryDrafts.delete(card.id); row.replaceWith(libraryRow(card)); };
  save.onclick = async () => {
    if (draft.saving || libraryLoading) return;
    const changes = {...draft.changes};
    draft.saving = true;
    draft.message = 'Saving…';
    updateActions();
    try {
      const updated = await api('/api/card', {
        method:'POST', body:JSON.stringify({cardId:card.id, version:draft.version, ...changes}),
      });
      const flagChanged = card.tags.includes(reviewFlag) !== updated.tags.includes(reviewFlag);
      Object.assign(card, updated);
      const current = libraryCards.find(item => item.id === updated.id);
      if (current) Object.assign(current, updated);
      for (const item of queue) if (item.id === updated.id) Object.assign(item, updated);
      prefetchedPage = null;
      if (flagChanged) {
        queue = queue.filter(item => !item.tags.includes(reviewFlag));
        drawCard();
        void loadQueue(true);
      } else if (queue[0]?.id === updated.id) drawCard();
      libraryDrafts.delete(card.id);
      drawLibrary();
      $('library-status').textContent += ' · Saved to Notion';
    } catch (error) {
      draft.message = error.status === 409
        ? 'Card changed. Copy your edits, discard the draft, then refresh and try again.'
        : error.message;
    } finally {
      draft.saving = false;
      updateActions();
      if (!row.isConnected && libraryDrafts.has(card.id)) drawLibrary();
    }
  };
  updateActions();
  return row;
}

start();

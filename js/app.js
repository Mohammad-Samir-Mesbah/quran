// رِفقة — نقطة البداية
import { initMeta, surahInfo, countOf } from './quran.js';
import { loadState, state, save, today, planFor, tasksDone, arNum, streak, setPlan, dateStr } from './store.js';
import { registerView, go, $, $$, toast, showLocalNotification, paintChrome, openSheet, closeSheet } from './dom.js';
import { renderToday, bindToday, renderProgress, bindProgress } from './ui.js';
import { renderMushafList, bindMushafList, renderSurah, bindSurah } from './mushaf.js';
import { renderTasmi3, bindTasmi3 } from './tasmi3.js';
import { renderSettings, bindSettings, applyBodyFlags, captureInstall } from './settings.js';
import { renderTajweed, bindTajweed } from './tajweed-guide.js';

async function boot() {
  loadState();
  await initMeta();
  applyBodyFlags();

  registerView('today', { render: renderToday, bind: bindToday });
  registerView('mushaf', {
    render: (p) => (p && p.s ? renderSurah(p) : renderMushafList()),
    bind: (p) => (p && p.s ? bindSurah(p) : bindMushafList())
  });
  registerView('tajweed', { render: renderTajweed, bind: bindTajweed });
  registerView('tasmi3', { render: renderTasmi3, bind: bindTasmi3 });
  registerView('progress', { render: renderProgress, bind: bindProgress });
  registerView('settings', { render: renderSettings, bind: bindSettings });

  $$('.tab').forEach((t) => t.addEventListener('click', () => go(t.dataset.tab, {})));
  window.addEventListener('hashchange', () => {
    const [t, arg] = (location.hash || '').replace('#', '').split('/');
    if (TABS.includes(t)) go(t, arg ? { s: +arg } : {});
  });

  window.__closeSheet = closeSheet;
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

  const TABS = ['today', 'mushaf', 'tajweed', 'tasmi3', 'progress', 'settings'];
  const startTab = TABS.includes(state.settings.lastTab)
    ? state.settings.lastTab : 'today';
  const q0 = location.search;
  if (q0.includes('seed=1') && !state.sessions.length) { seedDemo(); }
  const hash = (location.hash || '').replace('#', '');
  const [hTab, hArg] = hash.split('/');
  const tab = TABS.includes(hTab) ? hTab : startTab;
  await go(tab, hArg ? { s: +hArg } : {});

  const q = location.search;
  if (!localStorage.getItem('rifqa.onboarded') && !q.includes('nofirst=1')) onboarding();

  setupSW();
  setTimeout(checkReminder, 4000);
  setInterval(checkReminder, 60000);
  // roll over to a new day while the app stays open
  let curDay = today();
  setInterval(() => {
    if (today() !== curDay) { curDay = today(); if (document.querySelector('.tab.on')?.dataset.tab === 'today') go('today', {}); }
  }, 30000);
}

/* ---------------- demo seed (for previews) ---------------- */
function seedDemo() {
  const days = 9;
  let cursor = { s: 2, a: 1 };
  for (let i = days; i >= 1; i--) {
    const d = dateStr(addDaysBack(i));
    const r = { s: cursor.s, a1: cursor.a, a2: Math.min(cursor.a + 2, countOf(cursor.s)) };
    state.sessions.push({ d, s: r.s, a1: r.a1, a2: r.a2 });
    state.days[d] = { newDone: true, nearDone: i % 2 === 0, farDone: false, xp: 9, tasmi3: [] };
    state.stats.xp += 9;
    cursor = { s: r.s, a: r.a2 + 1 };
    if (cursor.a > countOf(cursor.s)) cursor = { s: cursor.s + 1, a: 1 };
  }
  state.cursor = cursor;
  state.stats.tasmi3Count = 3;
  state.stats.tasmi3Clean = 1;
  state.stats.bestScore = 97;
  state.seenBadges = ['first', 'tasmi3'];
  save();
}
function addDaysBack(n) { const d = new Date(); d.setDate(d.getDate() - n); return d; }

/* ---------------- first run ---------------- */
function onboarding() {
  const opts = Array.from({ length: 114 }, (_, i) => `<option value="${i + 1}" ${i + 1 === 2 ? 'selected' : ''}>${arNum(i + 1)} — ${surahInfo(i + 1).name}</option>`).join('');
  const daily = [1, 2, 3, 5, 7, 10].map((n) => `<option value="${n}" ${n === 3 ? 'selected' : ''}>${arNum(n)} آية</option>`).join('');
  const sheet = openSheet(`
    <h3>أهلًا بيك في رِفقة</h3>
    <p class="sub">رفيقك في حفظ القرآن. حدّد نقطة البداية والكمية اليومية، والباقي عليّا.</p>
    <div class="row"><div class="row-l"><b>أبدأ من سورة</b></div><div class="row-v"><select id="obS">${opts}</select></div></div>
    <div class="row"><div class="row-l"><b>الحفظ اليومي</b></div><div class="row-v"><select id="obD">${daily}</select></div></div>
    <button class="btn block primary" type="button" id="obGo" style="margin-top:14px">يلا بينا</button>
    <p class="tiny" style="margin-top:10px;text-align:center">كل حاجة على موبايلك. مفيش حساب ولا سيرفر.</p>`);
  sheet.querySelector('#obGo').addEventListener('click', () => {
    const s = +sheet.querySelector('#obS').value;
    const d = +sheet.querySelector('#obD').value;
    setPlan(s, 1, d);
    localStorage.setItem('rifqa.onboarded', '1');
    closeSheet();
    go('today', {});
    toast('الخطة جاهزة — بالتوفيق');
  });
}

/* ---------------- service worker ---------------- */
function setupSW() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('./sw.js', { scope: './' }).then((reg) => {
    reg.addEventListener('updatefound', () => {});
    navigator.serviceWorker.ready.then((r) => {
      if ('periodicSync' in r) {
        navigator.permissions?.query({ name: 'periodic-background-sync' }).then((p) => {
          if (p.state === 'granted') r.periodicSync.register('hifz-daily', { minInterval: 12 * 3600 * 1000 }).catch(() => {});
        }).catch(() => {});
      }
    });
  }).catch(() => {});
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); captureInstall(e); });
}

/* ---------------- daily reminder ---------------- */
function checkReminder() {
  const s = state.settings;
  if (!s.notify) return;
  const now = new Date();
  const [h, m] = (s.reminder || '20:00').split(':').map(Number);
  const due = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h || 20, m || 0, 0, 0);
  if (now < due) return;
  const day = state.days[today()];
  if (day && day.newDone) return;
  const key = 'rifqa.reminded.' + today();
  if (localStorage.getItem(key)) return;
  localStorage.setItem(key, '1');
  showLocalNotification('رِفقة — لسه مسمعتش', 'ورد النهارده مستنيك. افتح التطبيق وسمّع.');
}

boot().catch((e) => {
  document.getElementById('view').innerHTML = `<div class="empty">التطبيق مش قادر يقوم.<br><span class="tiny">${e.message}</span></div>`;
});

// رِفقة — أدوات الواجهة المشتركة: تنقّل، تنبيه، نافذة، صوت
import { audioUrl, ayahText } from './quran.js';
import { state, save, streak } from './store.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------------- router ---------------- */
const views = {};
let current = 'today';
export function registerView(name, view) { views[name] = view; }
export function currentTab() { return current; }

export async function go(name, params = {}) {
  current = name;
  state.settings.lastTab = name; save();
  try {
    const h = '#' + name + (params && params.s ? '/' + params.s : '');
    if (location.hash !== h) history.replaceState(null, '', h);
  } catch (e) {}
  $$('.tab').forEach((t) => t.classList.toggle('on', t.dataset.tab === name));
  const host = $('#view');
  host.innerHTML = '<div class="boot"><div class="boot-ring"></div></div>';
  try {
    const v = views[name];
    const html = await v.render(params || {});
    if (current !== name) return;
    host.innerHTML = html;
    host.classList.remove('fadein'); void host.offsetWidth; host.classList.add('fadein');
    window.scrollTo(0, 0);
    if (v.bind) v.bind(params || {});
  } catch (e) {
    host.innerHTML = `<div class="empty">حصلت مشكلة في فتح الصفحة.<br><span class="tiny">${esc(e.message)}</span></div>`;
  }
  paintChrome();
}

export function paintChrome() {
  const el = $('#streakNum');
  if (el) el.textContent = String(streak()).replace(/[0-9]/g, (x) => '٠١٢٣٤٥٦٧٨٩'[+x]);
}

/* ---------------- toast / sheet / confetti ---------------- */
let toastTimer = null;
export function toast(msg, ms = 2400) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}

export function openSheet(html) {
  const host = $('#sheetHost');
  host.innerHTML = `<div class="sheet"><div class="grab"></div>${html}</div>`;
  host.hidden = false;
  host.onclick = (e) => { if (e.target === host) closeSheet(); };
  return host.querySelector('.sheet');
}
export function closeSheet() {
  const host = $('#sheetHost');
  host.hidden = true;
  host.innerHTML = '';
}

export function confetti() {
  const wrap = document.createElement('div');
  wrap.className = 'confetti';
  const colors = ['#dcbb70', '#57c98a', '#8fd8a8', '#f2dcac', '#c9a2f5'];
  for (let i = 0; i < 46; i++) {
    const p = document.createElement('i');
    p.style.left = Math.random() * 100 + 'vw';
    p.style.top = '-20px';
    p.style.background = colors[i % colors.length];
    p.style.animationDelay = (Math.random() * 0.4) + 's';
    p.style.animationDuration = (1.1 + Math.random() * 0.8) + 's';
    wrap.appendChild(p);
  }
  document.body.appendChild(wrap);
  setTimeout(() => wrap.remove(), 2600);
}

/* ---------------- audio ---------------- */
let audio = null;
let seqToken = 0;

export function stopAudio() {
  seqToken++;
  if (audio) { audio.pause(); audio.currentTime = 0; }
}
export function playAyah(s, a, onEnd) {
  stopAudio();
  const token = seqToken;
  audio = new Audio(audioUrl(s, a, state.settings.reciter));
  audio.preload = 'auto';
  audio.onended = () => { if (onEnd && token === seqToken) onEnd(); };
  audio.play().catch(() => toast('مش قادر أشغّل الصوت — اتأكد من الاتصال'));
  return audio;
}
export async function playRange(range, onDone) {
  const token = ++seqToken;
  for (let a = range.a1; a <= range.a2; a++) {
    if (token !== seqToken) return;
    await new Promise((res) => {
      audio = new Audio(audioUrl(range.s, a, state.settings.reciter));
      audio.onended = res;
      audio.onerror = res;
      audio.play().catch(() => res());
    });
  }
  if (onDone && token === seqToken) onDone();
}

/* ---------------- notifications ---------------- */
export function notifySupported() { return 'Notification' in window; }
export async function askNotify() {
  if (!notifySupported()) return false;
  const p = await Notification.requestPermission();
  return p === 'granted';
}
export async function showLocalNotification(title, body) {
  if (!notifySupported() || Notification.permission !== 'granted') return;
  try {
    const reg = await navigator.serviceWorker?.ready;
    if (reg) return reg.showNotification(title, { body, icon: './icons/icon-192.png', badge: './icons/favicon-32.png', tag: 'hifz-daily' });
  } catch (e) {}
  try { new Notification(title, { body, icon: './icons/icon-192.png' }); } catch (e) {}
}

/* ---------------- misc ---------------- */
export async function shareApp() {
  const url = location.href.split('#')[0];
  const data = { title: 'رِفقة — رفيقك في حفظ القرآن', text: 'تطبيق حفظ ومراجعة القرآن', url };
  if (navigator.share) {
    try { await navigator.share(data); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); toast('اتنسخ اللينك'); }
  catch (e) { openSheet(`<h3>لينك التطبيق</h3><p class="sub">انسخه وابعته لأي حد</p><div class="card tight"><div style="word-break:break-all;font-size:12.5px">${esc(url)}</div></div><button class="btn block" type="button" onclick="window.__closeSheet&&window.__closeSheet()">تم</button>`); }
}

export function download(name, text) {
  const blob = new Blob([text], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export function pickFile(cb) {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = 'application/json,.json';
  inp.onchange = () => {
    const f = inp.files && inp.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => cb(String(r.result));
    r.readAsText(f);
  };
  inp.click();
}

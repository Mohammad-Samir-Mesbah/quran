// رِفقة — الحالة والخطة والتحفيز
import { countOf, initMeta, META } from './quran.js';

const KEY = 'rifqa.state.v1';

export const DEFAULT_PLAN = { startS: 2, startA: 1, daily: 3, nearCount: 5 };

const DEFAULT_STATE = () => ({
  v: 1,
  profile: { name: '' },
  plan: { ...DEFAULT_PLAN },
  cursor: { s: DEFAULT_PLAN.startS, a: DEFAULT_PLAN.startA },
  sessions: [],           // {d:'2027-01-01', s, a1, a2}
  days: {},               // '2027-01-01' -> {newDone,nearDone,farDone,newRange,xp,tasmi3:[]}
  farIdx: 0,
  stats: { xp: 0, tasmi3Count: 0, tasmi3Clean: 0, bestScore: 0 },
  settings: {
    reminder: '20:00', notify: false, tajweed: true, showMad: false,
    reciter: 'Alafasy_128kbps', qsize: 26, lastTab: 'today'
  },
  seenBadges: []
});

export let state = DEFAULT_STATE();

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw);
      state = Object.assign(DEFAULT_STATE(), s);
      state.plan = Object.assign({ ...DEFAULT_PLAN }, s.plan || {});
      state.settings = Object.assign(DEFAULT_STATE().settings, s.settings || {});
      state.stats = Object.assign(DEFAULT_STATE().stats, s.stats || {});
      if (!state.cursor || !state.cursor.s) state.cursor = { s: state.plan.startS, a: state.plan.startA };
    }
  } catch (e) { state = DEFAULT_STATE(); }
  return state;
}

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
}

export function resetState() { state = DEFAULT_STATE(); save(); }

/* ---------------- dates ---------------- */
export function dateStr(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function today() { return dateStr(new Date()); }
export function addDays(ds, n) {
  const [y, m, d] = ds.split('-').map(Number);
  const dt = new Date(y, m - 1, d + n);
  return dateStr(dt);
}
const AR_D = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const AR_M = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
export function prettyDate(ds) {
  const [y, m, d] = ds.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return `${AR_D[dt.getDay()]} ${d} ${AR_M[m - 1]}`;
}
export function arNum(n) { return String(n).replace(/[0-9]/g, (x) => '٠١٢٣٤٥٦٧٨٩'[+x]); }

/* ---------------- ranges ---------------- */
export function rangeLen(r) {
  if (!r) return 0;
  if (r.s !== r.s2 && r.s2) { // multi-surah range
    let n = 0;
    for (let s = r.s; s <= r.s2; s++) {
      const lo = s === r.s ? r.a1 : 1;
      const hi = s === r.s2 ? r.a2 : countOf(s);
      n += hi - lo + 1;
    }
    return n;
  }
  return r.a2 - r.a1 + 1;
}

export function rangeFrom(pos, count) {
  if (!pos || !count) return null;
  let s = pos.s, a = pos.a;
  const start = { s, a };
  let left = count;
  while (left > 0) {
    const c = countOf(s);
    const avail = c - a + 1;
    if (left <= avail) { a += left - 1; left = 0; break; }
    left -= avail; s++; a = 1;
    if (s > 114) return { s: start.s, a1: start.a, a2: countOf(start.s) };
  }
  return { s: start.s, a1: start.a, a2: a };
}

export function advancePos(pos, count) {
  let s = pos.s, a = pos.a, left = count;
  while (left > 0) {
    const c = countOf(s);
    const avail = c - a + 1;
    if (left <= avail) { a += left; left = 0; break; }
    left -= avail; s++; a = 1;
    if (s > 114) return null;
  }
  return { s, a };
}

export function rangeLabel(r) {
  if (!r) return '';
  const nm = (n) => (META ? META.surahs[n - 1].name : n);
  if (r.s === r.s2 && r.s2) return `سورة ${nm(r.s)}`;
  if (r.a1 === r.a2) return `سورة ${nm(r.s)} — الآية ${arNum(r.a1)}`;
  return `سورة ${nm(r.s)} — من ${arNum(r.a1)} إلى ${arNum(r.a2)}`;
}
export function rangeShort(r) {
  if (!r) return '';
  const nm = (n) => (META ? META.surahs[n - 1].name : n);
  return r.a1 === r.a2 ? `${nm(r.s)} ${arNum(r.a1)}` : `${nm(r.s)} ${arNum(r.a1)}–${arNum(r.a2)}`;
}

/* ---------------- the plan ---------------- */
export function dayOf(ds) {
  if (!state.days[ds]) state.days[ds] = { newDone: false, nearDone: false, farDone: false, xp: 0, tasmi3: [] };
  return state.days[ds];
}

export function planFor(ds = today()) {
  const day = state.days[ds] || { newDone: false, nearDone: false, farDone: false };
  const neu = day.newDone ? (day.newRange || null) : rangeFrom(state.cursor, state.plan.daily);
  const done = new Set(state.sessions.filter((x) => x.d === ds).map((x) => `${x.s}:${x.a1}`));
  const near = state.sessions
    .filter((x) => x.d !== ds)
    .slice(-state.plan.nearCount)
    .map((x) => ({ s: x.s, a1: x.a1, a2: x.a2 }));

  const older = state.sessions.slice(0, Math.max(0, state.sessions.length - state.plan.nearCount));
  let far = null;
  if (older.length) {
    const pick = older[state.farIdx % older.length];
    far = { s: pick.s, a1: pick.a1, a2: pick.a2 };
  }
  return { neu, near, far, day, nearDone: !!day.nearDone, farDone: !!day.farDone, newDone: !!day.newDone };
}

export function tasksDone(ds = today()) {
  const p = planFor(ds);
  let n = 0, t = 0;
  if (p.neu) { t++; if (p.newDone) n++; }
  if (p.near.length) { t++; if (p.nearDone) n++; }
  if (p.far) { t++; if (p.farDone) n++; }
  return { done: n, total: t };
}

export function completeNew(ds = today()) {
  const r = rangeFrom(state.cursor, state.plan.daily);
  if (!r) return null;
  const day = dayOf(ds);
  if (day.newDone) return day.newRange;
  const len = rangeLen(r);
  state.sessions.push({ d: ds, s: r.s, a1: r.a1, a2: r.a2 });
  state.cursor = advancePos(state.cursor, len) || state.cursor;
  day.newDone = true; day.newRange = r;
  addXp(len * 2, ds);
  bump('sessions');
  return r;
}

export function completeReview(kind, ds = today()) {
  const p = planFor(ds);
  const day = dayOf(ds);
  if (kind === 'near' && !day.nearDone) {
    day.nearDone = true;
    const len = p.near.reduce((a, r) => a + rangeLen(r), 0);
    addXp(Math.max(3, len), ds);
  } else if (kind === 'far' && !day.farDone && p.far) {
    day.farDone = true;
    state.farIdx++;
    addXp(Math.max(3, Math.round(rangeLen(p.far) * 0.8)), ds);
  }
  checkPerfectDay(ds);
  save();
}

export function addXp(n, ds = today()) {
  state.stats.xp += n;
  const day = dayOf(ds);
  day.xp = (day.xp || 0) + n;
  checkPerfectDay(ds);
  save();
}

function checkPerfectDay(ds) {
  const p = planFor(ds), day = state.days[ds];
  if (!day) return;
  const all = p.newDone && (!p.near.length || p.nearDone) && (!p.far || p.farDone);
  if (all && !day.bonus) { day.bonus = true; state.stats.xp += 10; day.xp += 10; }
}

/* ---------------- stats ---------------- */
export function memorizedMap() {
  const m = {};
  for (const x of state.sessions) {
    for (let a = x.a1; a <= x.a2; a++) {
      (m[x.s] = m[x.s] || new Set()).add(a);
    }
  }
  return m;
}
export function totalAyahs() {
  const m = memorizedMap();
  let n = 0;
  for (const k in m) n += m[k].size;
  return n;
}
export function streak() {
  let n = 0, ds = today(), i = 0;
  while (i < 4000) {
    const d = state.days[ds];
    const ok = d && (d.newDone || (d.nearDone && (d.farDone || true)));
    if (ok) n++;
    else if (i > 0) break;
    ds = addDays(ds, -1); i++;
  }
  return n;
}
export function level() {
  const xp = state.stats.xp;
  const lv = Math.floor(xp / 150) + 1;
  const names = ['مبتدئ', 'مثابر', 'ملتزم', 'ماهر', 'حافظ', 'متقن'];
  return { lv, name: names[Math.min(names.length - 1, Math.floor((lv - 1) / 3))], into: xp % 150, need: 150 };
}

export const BADGES = [
  { id: 'first', ico: '🌱', name: 'أول ورد', test: () => state.sessions.length >= 1 },
  { id: 'streak7', ico: '🔥', name: 'سبعة أيام', test: () => streak() >= 7 },
  { id: 'streak30', ico: '🏅', name: 'شهر كامل', test: () => streak() >= 30 },
  { id: 'ayah100', ico: '📖', name: '١٠٠ آية', test: () => totalAyahs() >= 100 },
  { id: 'ayah500', ico: '🌟', name: '٥٠٠ آية', test: () => totalAyahs() >= 500 },
  { id: 'surah', ico: '🕌', name: 'سورة كاملة', test: () => { const m = memorizedMap(); return Object.keys(m).some((s) => m[s].size >= countOf(+s)); } },
  { id: 'tasmi3', ico: '🎙️', name: 'أول تسميع', test: () => state.stats.tasmi3Count >= 1 },
  { id: 'clean', ico: '💎', name: 'تسميع بلا خطأ', test: () => state.stats.tasmi3Clean >= 1 },
  { id: 'perfect', ico: '✨', name: 'يوم كامل', test: () => Object.values(state.days).some((d) => d.bonus) }
];

export function newBadges() {
  const out = [];
  for (const b of BADGES) {
    if (!state.seenBadges.includes(b.id) && b.test()) {
      state.seenBadges.push(b.id);
      out.push(b);
    }
  }
  if (out.length) save();
  return out;
}

function bump() {}

/* ---------------- settings ---------------- */
export function setPlan(startS, startA, daily) {
  state.plan.startS = startS;
  state.plan.startA = startA;
  state.plan.daily = daily;
  state.cursor = { s: startS, a: startA };
  save();
}
export function setSetting(k, v) { state.settings[k] = v; save(); }

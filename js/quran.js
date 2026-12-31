// رِفقة — بيانات المصحف، تطبيع النص، ومحاذاة التسميع

export let META = null;

export async function initMeta() {
  const r = await fetch('./data/meta.json', { cache: 'force-cache' });
  META = await r.json();
  return META;
}
export function countOf(n) { return META ? META.surahs[n - 1].count : 7; }
export function nameOf(n) { return META ? META.surahs[n - 1].name : ''; }
export function surahInfo(n) { return META ? META.surahs[n - 1] : null; }

const cache = new Map();
export async function loadSurah(n) {
  if (cache.has(n)) return cache.get(n);
  const key = String(n).padStart(3, '0');
  const r = await fetch(`./data/surah/${key}.json`, { cache: 'force-cache' });
  const j = await r.json();
  cache.set(n, j.v);
  return j.v;
}
export async function ayahText(s, a) {
  const v = await loadSurah(s);
  return v[a - 1] || '';
}
export function isLoaded(n) { return cache.has(n); }
export function preload(n) { loadSurah(n).catch(() => {}); }

/* ---------------- audio ---------------- */
export const RECITERS = {
  Alafasy_128kbps: 'مشاري العفاسي',
  Husary_128kbps: 'محمود خليل الحصري',
  Minshawy_Murattal_128kbps: 'محمد صديق المنشاوي',
  Abdul_Basit_Murattal_192kbps: 'عبد الباسط عبد الصمد'
};
export function audioUrl(s, a, reciter = 'Alafasy_128kbps') {
  const k = String(s).padStart(3, '0') + String(a).padStart(3, '0');
  return `https://everyayah.com/data/${reciter}/${k}.mp3`;
}

/* ---------------- text normalisation ---------------- */
const DIAC = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08E1\u08E3-\u08FF]/g;
const MARKS = /\{[a-z/]\}/g;

export function stripMarkers(t) { return String(t).replace(MARKS, ''); }

export function normalize(t) {
  return stripMarkers(t)
    .replace(DIAC, '')
    .replace(/[\u0622\u0623\u0625\u0671\u0672\u0673\u0674]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
    .replace(/\u0626/g, '\u064A')
    .replace(/\u0624/g, '\u0648')
    .replace(/\u0629/g, '\u0647')
    .replace(/[\u0640\u200B-\u200F\u06DF\u06E0\u06E5\u06E6]/g, '')
    .replace(/[\u06DD\u06DE\u061C]/g, '')
    .replace(/[\u0621-\u064A]+/g, (w) => w)          // keep arabic letters
    .replace(/[^\u0621-\u064A\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function words(text) {
  const norm = normalize(text);
  return norm ? norm.split(' ') : [];
}

/* per-word view of an ayah: original display word + normalised form */
export function wordList(text) {
  const plain = stripMarkers(text);
  const raw = plain.split(/\s+/).filter(Boolean);
  const out = [];
  for (const w of raw) {
    const n = normalize(w);
    if (n) out.push({ raw: w, n });
  }
  return out;
}

/* ---------------- similarity + alignment ---------------- */
export function lev(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = new Array(n + 1);
  let cur = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    cur[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, cur] = [cur, prev];
  }
  return prev[n];
}

export function sim(a, b) {
  if (a === b) return 1;
  if (!a || !b) return 0;
  if (a.length > 2 && b.length > 2 && (a.includes(b) || b.includes(a))) return 0.9;
  const L = Math.max(a.length, b.length);
  return 1 - lev(a, b) / L;
}

const OK = 0.72;

/* align spoken words against the expected words.
   target: array of {s,a,w} ; heard: array of normalised strings
   returns {items:[{...target, status, heard}], extras:[string], score, missing, wrong} */
export function alignWords(target, heard) {
  const T = target.map((x) => x.n || x.w);
  const n = T.length, m = heard.length;
  const dp = Array.from({ length: n + 1 }, () => new Int16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      const eq = sim(T[i], heard[j]) >= OK ? 1 : 0;
      const best = Math.max(dp[i + 1][j], dp[i][j + 1], eq ? dp[i + 1][j + 1] + 1 : 0);
      dp[i][j] = best;
    }
  }
  const pairs = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    const eq = sim(T[i], heard[j]) >= OK;
    if (eq && dp[i][j] === dp[i + 1][j + 1] + 1) { pairs.push([i, j]); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }

  const items = target.map((t) => ({ ...t, status: 'miss', heard: null }));
  for (const [ti, hi] of pairs) items[ti] = { ...target[ti], status: 'ok', heard: heard[hi] };

  const extras = [];
  let prevT = -1, prevH = -1;
  for (const [ti, hi] of pairs.concat([[n, m]])) {
    const tMiss = [], hExtra = [];
    for (let k = prevT + 1; k < ti; k++) tMiss.push(k);
    for (let k = prevH + 1; k < hi; k++) hExtra.push(k);
    const k = Math.min(tMiss.length, hExtra.length);
    for (let q = 0; q < k; q++) {
      items[tMiss[q]] = { ...target[tMiss[q]], status: 'wrong', heard: heard[hExtra[q]] };
    }
    for (let q = k; q < hExtra.length; q++) extras.push(heard[hExtra[q]]);
    prevT = ti; prevH = hi;
  }

  const ok = items.filter((x) => x.status === 'ok').length;
  const wrong = items.filter((x) => x.status === 'wrong').length;
  const missing = items.filter((x) => x.status === 'miss').length;
  const score = n ? Math.max(0, Math.round(((ok + wrong * 0.4) / n) * 100)) : 0;
  return { items, extras, score, ok, wrong, missing, total: n };
}

/* build the flat target list for a range */
export async function buildTarget(range) {
  const out = [];
  const ayahs = [];
  for (let a = range.a1; a <= range.a2; a++) {
    const text = await ayahText(range.s, a);
    const wl = wordList(text);
    const arr = [];
    for (const w of wl) {
      const item = { s: range.s, a, w: w.raw, n: w.n };
      out.push(item); arr.push(item);
    }
    ayahs.push({ s: range.s, a, words: arr });
  }
  return { flat: out, ayahs };
}

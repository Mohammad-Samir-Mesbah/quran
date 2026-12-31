// رِفقة — التسميع بالصوت: تعرّف على الكلام + محاذاة مع النص
import { buildTarget, words, ayahText, surahInfo, countOf, alignWords } from './quran.js';
import {
  state, save, planFor, today, completeNew, completeReview, rangeLabel, rangeShort, arNum,
  rangeLen, dayOf, addXp, newBadges
} from './store.js';
import { renderAyah } from './tajweed.js';
import { $, esc, go, toast, confetti, openSheet, closeSheet, playRange, stopAudio } from './dom.js';

let ctx = { ranges: [], kind: null, target: null, rec: null, recording: false, final: '', interim: '' };

export function tasmi3Supported() {
  return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

function resolveRanges(params) {
  const p = planFor(today());
  if (params.range) return { ranges: [params.range], kind: params.kind || 'custom' };
  if (params.kind === 'near') return { ranges: p.near, kind: 'near' };
  if (params.kind === 'far') return { ranges: p.far ? [p.far] : [], kind: 'far' };
  if (params.kind === 'new') return { ranges: p.neu ? [p.neu] : [], kind: 'new' };
  if (p.neu) return { ranges: [p.neu], kind: 'new' };
  if (p.near.length) return { ranges: p.near, kind: 'near' };
  return { ranges: [], kind: null };
}

export async function renderTasmi3(params = {}) {
  const { ranges, kind } = resolveRanges(params);
  ctx.ranges = ranges; ctx.kind = kind;
  ctx.final = ''; ctx.interim = ''; ctx.target = null;

  if (!ranges.length) {
    const p = planFor(today());
    return `<div class="card">
      <div class="card-t">تسمّع إيه؟</div>
      <p class="card-s" style="margin:6px 0 14px">لسه مفيش ورد مظبوط. اختار حاجة تسمّعها.</p>
      ${p.near.length ? `<button class="opt" type="button" data-act="pick-near">🔁 مراجعة قريبة — ${arNum(p.near.length)} مقطع</button>` : ''}
      <button class="opt" type="button" data-act="pick-surah">📖 اختار سورة وآيات</button>
    </div>`;
  }

  const head = ranges.length === 1 ? rangeLabel(ranges[0]) : `${arNum(ranges.length)} مقاطع للمراجعة`;
  const kindLabel = { new: 'حفظ جديد', near: 'مراجعة قريبة', far: 'مراجعة بعيدة', custom: 'تسميع' }[kind] || 'تسميع';

  const previews = [];
  for (const r of ranges) {
    for (let a = r.a1; a <= r.a2; a++) {
      previews.push(`<div class="ayah">${renderAyah(await ayahText(r.s, a))}<span class="anum">${arNum(a)}</span></div>`);
    }
  }

  const supported = tasmi3Supported();
  const textCard = `<details class="card tight" style="margin-top:0">
    <summary style="cursor:pointer;font-size:14px;font-weight:600;color:var(--gold2)">اعرض النص (${arNum(previews.length)} آية)</summary>
    <div class="mushaf" id="tasmi3Text" style="--qsize:${Math.max(20, state.settings.qsize - 3)}px;margin-top:10px">${previews.join(' ')}</div>
    <div class="btn-row" style="margin-top:8px">
      <button class="btn small ghost" type="button" data-act="listen">▶ اسمع قبل ما تسمّع</button>
      <button class="btn small ghost" type="button" data-act="pick-surah">غيّر المقطع</button>
    </div>
  </details>`;

  return `
  <div class="card tight">
    <div class="card-h"><span class="card-t">${kindLabel}</span><span class="pill">${esc(head)}</span></div>
    ${supported ? `
    <div class="mic-wrap">
      <button class="mic" id="micBtn" type="button" aria-label="ابدأ التسميع">
        <svg viewBox="0 0 24 24"><path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/></svg>
      </button>
      <div class="mic-state" id="micState">اضغط المايك وابدأ تقرا من ذاكرتك</div>
    </div>
    <div class="live" id="liveBox" hidden></div>
    <div class="btn-row" id="stopRow" hidden>
      <button class="btn primary block" type="button" data-act="stop">خلصت — قيّم تسميعي</button>
    </div>
    <p class="tiny" style="margin-top:10px;text-align:center">بيسمعك ويقارن بالآيات: بيمسك الكلمة الناقصة والترتيب الغلط، مش أحكام التجويد.</p>` : `
    <p class="card-s" style="margin:8px 0 12px;line-height:1.8">المتصفح ده مش بيدعم التعرّف على الكلام. افتح التطبيق في <b>كروم</b> على أندرويد عشان تسمّع بالصوت.</p>
    <button class="btn block primary" type="button" data-act="self-check">سمّعت لنفسي — سجّل الورد</button>`}
  </div>

  ${textCard}

  <div id="resultBox"></div>`;
}

export function bindTasmi3() {
  const view = $('#view');
  view.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    const mic = e.target.closest('#micBtn');
    if (mic) return startRec();
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'listen') return playRange(ctx.ranges[0], () => toast('خلص الاستماع'));
    if (act === 'stop') return stopRec();
    if (act === 'pick-surah') return pickerSheet();
    if (act === 'self-check') return finishSelf();
    if (act === 'pick-near') return go('tasmi3', { kind: 'near' });
    if (act === 'again') return go('tasmi3', { range: ctx.ranges[0], kind: ctx.kind });
  });
}

/* ---------------- recognition ---------------- */
function startRec() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return;
  stopAudio();
  ctx.final = ''; ctx.interim = '';
  const rec = new SR();
  rec.lang = 'ar-SA';
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  ctx.rec = rec;

  const mic = $('#micBtn'), stateEl = $('#micState'), live = $('#liveBox'), stopRow = $('#stopRow');
  mic.classList.add('on');
  stateEl.textContent = 'بسمعك… اقرا براحتك';
  live.hidden = false; live.textContent = '…';
  stopRow.hidden = false;

  rec.onresult = (ev) => {
    let interim = '';
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const r = ev.results[i];
      if (r.isFinal) ctx.final += ' ' + r[0].transcript;
      else interim += ' ' + r[0].transcript;
    }
    ctx.interim = interim;
    live.textContent = (ctx.final + ' ' + interim).trim() || '…';
  };
  rec.onerror = (ev) => {
    if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
      toast('لازم تسمح بالمايك من إعدادات المتصفح');
      hardStop();
    } else if (ev.error === 'no-speech') {
      stateEl.textContent = 'مسمعتش حاجة — قرّب المايك وابدأ تاني';
    } else if (ev.error === 'network') {
      toast('التعرّف على الكلام محتاج إنترنت');
    }
  };
  rec.onend = () => {
    if (ctx.recording) { try { rec.start(); } catch (e) {} }
  };
  ctx.recording = true;
  try { rec.start(); } catch (e) { toast('مش قادر أشغّل المايك'); hardStop(); }
}

function hardStop() {
  ctx.recording = false;
  try { ctx.rec?.stop(); } catch (e) {}
  $('#micBtn')?.classList.remove('on');
  const stopRow = $('#stopRow'); if (stopRow) stopRow.hidden = true;
}

async function stopRec() {
  if (!ctx.recording && !ctx.final.trim()) return toast('لسه مسمعتش حاجة');
  ctx.recording = false;
  try { ctx.rec?.stop(); } catch (e) {}
  $('#micBtn')?.classList.remove('on');
  $('#micState').textContent = 'بقيّم…';
  const heard = words(ctx.final || '');
  if (!heard.length) {
    $('#micState').textContent = 'مسمعتش كلام واضح — جرّب تاني';
    $('#stopRow').hidden = true;
    return;
  }
  await evaluate(heard);
}

/* ---------------- evaluation ---------------- */
async function buildAll(ranges) {
  const flat = [], ayahs = [];
  for (const r of ranges) {
    const t = await buildTarget(r);
    flat.push(...t.flat);
    ayahs.push(...t.ayahs);
  }
  return { flat, ayahs };
}

async function evaluate(heard) {
  const { flat, ayahs } = await buildAll(ctx.ranges);
  const res = alignWords(flat, heard);
  renderResult(res, ayahs, heard);
  recordResult(res);
}

function renderResult(res, ayahs, heard) {
  const byAyah = new Map();
  res.items.forEach((it) => {
    const k = `${it.s}:${it.a}`;
    if (!byAyah.has(k)) byAyah.set(k, []);
    byAyah.get(k).push(it);
  });

  const blocks = [];
  for (const [k, items] of byAyah) {
    const [s, a] = k.split(':').map(Number);
    const w = items.map((it) => {
      const cls = it.status === 'ok' ? 'w-ok' : it.status === 'wrong' ? 'w-wrong' : 'w-miss';
      const title = it.status === 'wrong' ? `قلت: ${it.heard || ''}` : it.status === 'miss' ? 'ناقصة' : '';
      return `<span class="${cls}" title="${esc(title)}">${esc(it.w)}</span>`;
    }).join(' ');
    blocks.push(`<div style="margin-bottom:10px"><div class="tiny">${esc(surahInfo(s).name)} · ${arNum(a)}</div>
      <div class="result-word">${w}</div></div>`);
  }

  const issues = [];
  for (const it of res.items) {
    if (it.status === 'miss') issues.push(`<div class="issue">❌ <span>نسيت كلمة <b>«${esc(it.w)}»</b> — ${esc(surahInfo(it.s).name)} ${arNum(it.a)}</span></div>`);
    if (it.status === 'wrong') issues.push(`<div class="issue">⚠️ <span>قلت <b>«${esc(it.heard || '')}»</b> بدل <b>«${esc(it.w)}»</b> — ${esc(surahInfo(it.s).name)} ${arNum(it.a)}</span></div>`);
  }
  if (res.extras.length) issues.push(`<div class="issue">➕ <span>زيادة في الكلام: <b>${res.extras.slice(0, 6).map(esc).join(' ')}</b></span></div>`);

  const verdict = res.score >= 95 ? 'ما شاء الله، تسميع نظيف' : res.score >= 80 ? 'كويس، فيه حاجات صغيرة' : res.score >= 55 ? 'محتاج تعيد على الأجزاء دي' : 'الأحسن تعيد من الأول';

  $('#resultBox').innerHTML = `
    <div class="card">
      <div class="res-head">
        <div class="score">${arNum(res.score)}٪</div>
        <div><div class="card-t">${verdict}</div>
        <div class="card-s">${arNum(res.ok)} كلمة صح · ${arNum(res.missing)} ناقصة · ${arNum(res.wrong)} غلط</div></div>
      </div>
      <hr class="hr">
      ${blocks.join('')}
      ${issues.length ? `<hr class="hr">${issues.join('')}` : '<p class="tiny">مفيش أخطاء في الكلمات.</p>'}
      <hr class="hr">
      <div class="card-h"><span class="card-s">اللي سمعته</span></div>
      <p class="tiny">${esc(heard.join(' '))}</p>
      <div class="btn-row" style="margin-top:10px">
        <button class="btn small" type="button" data-act="again">سمّع تاني</button>
        <button class="btn small ghost" type="button" onclick="location.reload()">رجوع</button>
      </div>
    </div>`;
  $('#resultBox').scrollIntoView({ behavior: 'smooth', block: 'start' });
  if (res.score >= 95) confetti();
}

function recordResult(res) {
  const day = dayOf(today());
  state.stats.tasmi3Count++;
  state.stats.bestScore = Math.max(state.stats.bestScore || 0, res.score);
  if (res.score >= 95) state.stats.tasmi3Clean++;
  day.tasmi3 = day.tasmi3 || [];
  day.tasmi3.push({ at: Date.now(), score: res.score, kind: ctx.kind });
  addXp(Math.max(5, Math.round(res.score / 10)));

  if (res.score >= 80 && ctx.kind === 'new' && !day.newDone) {
    completeNew(today());
    toast('اتسجّل الحفظ الجديد ✓');
  }
  if (res.score >= 80 && (ctx.kind === 'near' || ctx.kind === 'far')) {
    completeReview(ctx.kind, today());
    toast('اتسجّلت المراجعة ✓');
  }
  save();
  for (const b of newBadges()) toast(`${b.ico} وسام جديد: ${b.name}`, 3200);
}

function finishSelf() {
  const day = dayOf(today());
  if (ctx.kind === 'new' && !day.newDone) completeNew(today());
  else if (ctx.kind === 'near' || ctx.kind === 'far') completeReview(ctx.kind, today());
  state.stats.tasmi3Count++;
  save();
  toast('اتسجّل ✓');
  go('today');
}

/* ---------------- picker ---------------- */
function pickerSheet() {
  const opts = Array.from({ length: 114 }, (_, i) => `<option value="${i + 1}">${arNum(i + 1)} — ${esc(surahInfo(i + 1).name)}</option>`).join('');
  const sheet = openSheet(`<h3>اختار مقطع</h3><p class="sub">السورة والآيات</p>
    <div class="row"><div class="row-l"><b>السورة</b></div><div class="row-v"><select id="pkS">${opts}</select></div></div>
    <div class="row"><div class="row-l"><b>من آية</b></div><div class="row-v"><input id="pkA1" type="number" min="1" value="1" style="width:80px"></div></div>
    <div class="row"><div class="row-l"><b>لآية</b></div><div class="row-v"><input id="pkA2" type="number" min="1" value="7" style="width:80px"></div></div>
    <button class="btn block primary" type="button" id="pkGo" style="margin-top:12px">ابدأ</button>`);
  sheet.querySelector('#pkGo').addEventListener('click', () => {
    const s = +sheet.querySelector('#pkS').value;
    const max = countOf(s);
    const a1 = Math.min(Math.max(1, +sheet.querySelector('#pkA1').value || 1), max);
    const a2 = Math.min(Math.max(a1, +sheet.querySelector('#pkA2').value || a1), max);
    closeSheet();
    go('tasmi3', { range: { s, a1, a2 }, kind: 'custom' });
  });
  sheet.querySelector('#pkS').addEventListener('change', (e) => {
    const s = +e.target.value;
    sheet.querySelector('#pkA2').value = countOf(s);
  });
}

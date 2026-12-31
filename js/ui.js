// رِفقة — شاشة اليوم وشاشة التقدم
import { META, countOf, surahInfo } from './quran.js';
import {
  state, save, planFor, tasksDone, completeNew, completeReview, rangeLabel, rangeShort,
  rangeLen, today, prettyDate, arNum, level, streak, totalAyahs, memorizedMap, BADGES, dayOf, addDays, newBadges
} from './store.js';
import { $, esc, go, toast, confetti, openSheet, closeSheet, playRange, stopAudio } from './dom.js';

const VERSES = [
  'وَلَقَدْ يَسَّرْنَا ٱلْقُرْءَانَ لِلذِّكْرِ فَهَلْ مِن مُّذَّكِرٍ',
  'إِنَّا نَحْنُ نَزَّلْنَا ٱلذِّكْرَ وَإِنَّا لَهُۥ لَحَٰفِظُونَ',
  'وَرَتِّلِ ٱلْقُرْءَانَ تَرْتِيلًا'
];

/* ================= today ================= */
export function renderToday() {
  const ds = today();
  const p = planFor(ds);
  const t = tasksDone(ds);
  const pct = t.total ? Math.round((t.done / t.total) * 100) : 0;
  const lv = level();
  const st = streak();
  const name = state.profile.name ? `، ${esc(state.profile.name)}` : '';
  const finished = !p.neu && p.newDone === false && !p.near.length;

  const task = (kind, icon, title, sub, r, done, actions) => `
    <div class="task ${done ? 'done' : ''}">
      <div class="task-ico">${icon}</div>
      <div class="task-body">
        <div class="task-k">${title}</div>
        <div class="task-r">${r || '—'}</div>
        <div class="task-m">${sub}</div>
      </div>
      ${done ? '<span class="pill">تم ✓</span>' : actions}
    </div>`;

  const newCard = p.newDone
    ? task('new', '📖', 'حفظ جديد', 'خلصته النهارده ✓', p.neu ? rangeLabel(p.neu) : '', true, '')
    : p.neu
      ? task('new', '📖', 'حفظ جديد', `${arNum(rangeLen(p.neu))} آية جديدة`, rangeLabel(p.neu), false,
        `<div class="task-acts">
           <button class="btn small primary" data-act="new-open">افتح</button>
           <button class="btn small" data-act="new-tasmi3">سمّع</button>
           <button class="btn small ghost" data-act="new-done" title="علّم كمنجز">✓</button>
         </div>`)
      : `<div class="task done"><div class="task-ico">🎉</div><div class="task-body"><div class="task-k">حفظ جديد</div><div class="task-r">خلصت المصحف كله</div></div></div>`;

  const nearList = p.near.length
    ? p.near.map((r) => `<span class="pill">${esc(rangeShort(r))}</span>`).join(' ')
    : '<span class="tiny">لسه مفيش مراجعة قريبة — أول ما تبدأ الحفظ هتظهر هنا.</span>';

  const nearCard = task('near', '🔁', 'مراجعة قريبة', p.near.length ? `${arNum(p.near.length)} مقاطع من آخر أيام` : 'مش متاحة بعد', nearList, p.nearDone,
    `<div class="task-acts">
       <button class="btn small" data-act="near-tasmi3" ${p.near.length ? '' : 'disabled'}>سمّع</button>
       <button class="btn small ghost" data-act="near-done" ${p.near.length ? '' : 'disabled'} title="علّم كمنجز">✓</button>
     </div>`);

  const farCard = task('far', '🌿', 'مراجعة بعيدة', p.far ? rangeLabel(p.far) : 'مش متاحة بعد',
    p.far ? `${arNum(rangeLen(p.far))} آية من اللي حفظته قبل كده` : 'هتظهر بعد ما يبقى عندك ورد قديم', p.farDone,
    `<div class="task-acts">
       <button class="btn small" data-act="far-tasmi3" ${p.far ? '' : 'disabled'}>سمّع</button>
       <button class="btn small ghost" data-act="far-done" ${p.far ? '' : 'disabled'} title="علّم كمنجز">✓</button>
     </div>`);

  return `
  <section class="hero">
    <div class="hero-top">
      <div class="ring" style="--p:${pct}">
        <div class="ring-txt"><b>${arNum(pct)}٪</b><span>ورد النهارده</span></div>
      </div>
      <div class="hero-txt">
        <h1>السلام عليكم${name}</h1>
        <p>${prettyDate(ds)} · ${esc(lv.name)} · ${arNum(lv.lv)} مستوى<br>
        ${st > 0 ? `🔥 ${arNum(st)} يوم متتالي` : 'ابدأ سلسلتك النهارده'}</p>
      </div>
    </div>
    <div class="hero-verse">${VERSES[new Date().getDate() % VERSES.length]}</div>
  </section>

  ${finished ? `<div class="card"><div class="card-t">ما شاء الله</div><p class="card-s" style="margin:6px 0 0">وصلت لآخر المصحف. تقدر ترجع تظبط الخطة من الإعدادات.</p></div>` : ''}

  <div class="card tight">
    <div class="card-h"><span class="card-t">ورد النهارده</span><span class="card-s">${arNum(t.done)} من ${arNum(t.total)}</span></div>
    ${newCard}
    ${nearCard}
    ${farCard}
  </div>

  <div class="card tight">
    <div class="card-h"><span class="card-t">مستواك</span><span class="card-s">${arNum(lv.into)} / ${arNum(lv.need)} XP</span></div>
    <div class="sbar" style="height:8px"><i style="width:${Math.round((lv.into / lv.need) * 100)}%"></i></div>
    <p class="tiny" style="margin:10px 0 0">${arNum(totalAyahs())} آية في رصيدك · ${arNum(state.stats.tasmi3Count)} تسميع</p>
  </div>

  <div class="btn-row">
    <button class="btn primary" style="flex:1" type="button" data-act="tasmi3-any">🎙️ سمّع الآن</button>
    <button class="btn ghost" type="button" data-act="open-mushaf">المصحف</button>
  </div>`;
}

export function bindToday() {
  const view = $('#view');
  view.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    const p = planFor(today());
    if (act === 'new-open' && p.neu) return go('mushaf', { s: p.neu.s });
    if (act === 'new-tasmi3' && p.neu) return go('tasmi3', { range: p.neu, kind: 'new' });
    if (act === 'near-tasmi3' && p.near.length) return go('tasmi3', { kind: 'near' });
    if (act === 'far-tasmi3' && p.far) return go('tasmi3', { range: p.far, kind: 'far' });
    if (act === 'new-done') {
      completeNew(today());
      confetti(); toast('تسجّل الحفظ الجديد ✓');
      for (const b of newBadges()) toast(`${b.ico} وسام جديد: ${b.name}`, 3200);
      return go('today', {});
    }
    if (act === 'near-done' || act === 'far-done') {
      completeReview(act === 'near-done' ? 'near' : 'far', today());
      confetti(); toast('تسجّلت المراجعة ✓');
      return go('today', {});
    }
    if (act === 'tasmi3-any') return go('tasmi3', {});
    if (act === 'open-mushaf') return go('mushaf', {});
  });
}

/* ================= progress ================= */
export function renderProgress() {
  const memo = memorizedMap();
  const total = totalAyahs();
  const lv = level();
  const st = streak();

  // heatmap: last 9 weeks (63 days), 7 rows
  const cells = [];
  const startDs = addDays(today(), -62);
  for (let i = 0; i < 63; i++) {
    const ds = addDays(startDs, i);
    const d = state.days[ds];
    const xp = d ? d.xp || 0 : 0;
    const lvl = xp === 0 ? '' : xp < 8 ? 'l1' : xp < 20 ? 'l2' : xp < 40 ? 'l3' : 'l4';
    cells.push(`<i class="${lvl}" title="${ds}${xp ? ' · ' + arNum(xp) + ' XP' : ''}"></i>`);
  }

  const badges = BADGES.map((b) => {
    const on = state.seenBadges.includes(b.id) || b.test();
    return `<div class="badge ${on ? '' : 'off'}"><i>${b.ico}</i><b>${esc(b.name)}</b></div>`;
  }).join('');

  const surahRows = Object.keys(memo)
    .map(Number)
    .sort((a, b) => a - b)
    .map((s) => {
      const done = memo[s].size, all = countOf(s);
      const pct = Math.round((done / all) * 100);
      return `<button class="srow" type="button" data-go-surah="${s}">
        <span class="snum">${arNum(s)}</span>
        <span class="sname">${esc(surahInfo(s).name)}
          <span class="smeta">${arNum(done)} من ${arNum(all)} آية${done === all ? ' · كاملة ✓' : ''}</span>
          <span class="sbar"><i style="width:${pct}%"></i></span>
        </span>
      </button>`;
    }).join('');

  return `
  <div class="stats">
    <div class="stat"><b>${arNum(total)}</b><span>آية محفوظة</span></div>
    <div class="stat"><b>${arNum(Math.round((total / 6236) * 1000) / 10)}٪</b><span>من المصحف</span></div>
    <div class="stat"><b>${arNum(st)}</b><span>يوم متتالي</span></div>
    <div class="stat"><b>${arNum(state.stats.xp)}</b><span>نقطة XP · ${esc(lv.name)}</span></div>
  </div>

  <div class="card tight">
    <div class="card-h"><span class="card-t">آخر ٩ أسابيع</span><span class="card-s">كل خلية يوم</span></div>
    <div class="heat">${cells.join('')}</div>
  </div>

  <div class="card tight">
    <div class="card-h"><span class="card-t">الأوسمة</span><span class="card-s">${arNum(state.seenBadges.length)} من ${arNum(BADGES.length)}</span></div>
    <div class="badges">${badges}</div>
  </div>

  <div class="card tight">
    <div class="card-h"><span class="card-t">السور اللي بدأتها</span><span class="card-s">${arNum(Object.keys(memo).length)} سورة</span></div>
    ${surahRows || '<p class="tiny">لسه مفيش حفظ مسجّل. ابدأ من شاشة اليوم.</p>'}
  </div>

  <div class="card tight">
    <div class="card-h"><span class="card-t">التسميع</span></div>
    <p class="tiny" style="margin:0">${arNum(state.stats.tasmi3Count)} مرة تسميع · أعلى نتيجة ${arNum(state.stats.bestScore)}٪</p>
  </div>`;
}

export function bindProgress() {
  $('#view').addEventListener('click', (e) => {
    const b = e.target.closest('[data-go-surah]');
    if (b) go('mushaf', { s: +b.dataset.goSurah });
  });
}

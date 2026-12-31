// رِفقة — قائمة السور وقراءة المصحف
import { META, loadSurah, countOf, surahInfo, RECITERS } from './quran.js';
import { state, save, memorizedMap, arNum } from './store.js';
import { renderAyah, rulesIn, legendHTML, fullLegendHTML } from './tajweed.js';
import { $, esc, go, openSheet, closeSheet, toast, playAyah, playRange, stopAudio } from './dom.js';

export function renderMushafList() {
  const memo = memorizedMap();
  const rows = META.surahs.map((s) => {
    const done = memo[s.n] ? memo[s.n].size : 0;
    const pct = Math.round((done / s.count) * 100);
    return `<button class="srow" type="button" data-go-surah="${s.n}" data-name="${esc(s.name)} ${esc(s.simple)}">
      <span class="snum">${arNum(s.n)}</span>
      <span class="sname">${esc(s.name)}
        <span class="smeta">${arNum(s.count)} آية · ${s.place === 'makkah' ? 'مكية' : 'مدنية'}${done ? ` · حفظت ${arNum(done)}` : ''}</span>
        <span class="sbar"><i style="width:${pct}%"></i></span>
      </span>
    </button>`;
  }).join('');

  return `<input class="search" id="surahSearch" type="search" placeholder="دوّر على سورة…" aria-label="بحث في السور">
    <div class="card tight" id="surahList">${rows}</div>
    <p class="tiny" style="text-align:center">المصحف كامل بالرسم العثماني وأحكام التجويد ملوّنة.</p>`;
}

export function bindMushafList() {
  const inp = $('#surahSearch');
  if (!inp) return;
  inp.addEventListener('input', () => {
    const q = inp.value.trim();
    const list = $('#surahList');
    const items = Array.from(list.querySelectorAll('[data-go-surah]'));
    items.forEach((el) => {
      const name = el.dataset.name || '';
      el.style.display = !q || name.includes(q) ? '' : 'none';
    });
    list.classList.toggle('empty', items.every((el) => el.style.display === 'none'));
  });
  $('#surahList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-go-surah]');
    if (b) go('mushaf', { s: +b.dataset.goSurah });
  });
}

export async function renderSurah({ s }) {
  const info = surahInfo(s);
  const verses = await loadSurah(s);
  const memo = memorizedMap();
  const set = memo[s] || new Set();
  const codes = new Set();
  const body = verses.map((t, i) => {
    const a = i + 1;
    rulesIn(t).forEach((c) => codes.add(c));
    return `<span class="ayah${set.has(a) ? ' mark' : ''}" data-a="${a}">${renderAyah(t)}<span class="anum">${arNum(a)}</span></span> `;
  }).join('');

  const bism = info.bismillah && s !== 1 && s !== 9
    ? `<div class="bismillah">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>` : '';

  return `<div class="surah-head">
      <h2>سورة ${esc(info.name)}</h2>
      <p>${arNum(info.count)} آية · ${info.place === 'makkah' ? 'مكية' : 'مدنية'} · ترتيب النزول ${arNum(info.order)}</p>
    </div>
    <div class="btn-row" style="justify-content:center;margin:10px 0 4px">
      <button class="btn small" type="button" id="playSurah">▶ استمع للسورة</button>
      <button class="btn small ghost" type="button" id="surahLegend">أحكام التجويد</button>
    </div>
    ${bism}
    <div class="mushaf" id="mushafBody" style="--qsize:${state.settings.qsize}px">${body}</div>
    <div class="btn-row" style="justify-content:space-between;margin-top:8px">
      <button class="btn small ghost" type="button" ${s <= 1 ? 'disabled' : ''} id="prevSurah">‹ السابقة</button>
      <button class="btn small ghost" type="button" ${s >= 114 ? 'disabled' : ''} id="nextSurah">التالية ›</button>
    </div>
    <p class="tiny" style="text-align:center;margin-top:14px">اضغط على أي آية للاستماع أو التسميع أو بدء الحفظ منها.</p>`;
}

export function bindSurah({ s }) {
  const body = $('#mushafBody');
  if (!body) return;

  $('#playSurah')?.addEventListener('click', () => {
    playRange({ s, a1: 1, a2: countOf(s) });
    toast('بسمع السورة…');
  });
  $('#surahLegend')?.addEventListener('click', () => {
    openSheet(`<h3>أحكام التجويد</h3><p class="sub">الألوان دي على حروف النص نفسه</p>
      <div class="legend">${fullLegendHTML()}</div>
      <p class="tiny" style="margin-top:12px">الألوان بتوريك مكان الحكم. تصحيح التجويد بالسماع مش متاح في التطبيق — التسميع بيتحقق من الكلمات الناقصة والغلط.</p>
      <button class="btn block" type="button" onclick="window.__closeSheet()">تمام</button>`);
  });
  $('#prevSurah')?.addEventListener('click', () => go('mushaf', { s: s - 1 }));
  $('#nextSurah')?.addEventListener('click', () => go('mushaf', { s: s + 1 }));

  body.addEventListener('click', (e) => {
    const el = e.target.closest('.ayah');
    if (!el) return;
    body.querySelectorAll('.ayah.sel').forEach((x) => x.classList.remove('sel'));
    el.classList.add('sel');
    const a = +el.dataset.a;
    const total = countOf(s);
    openSheet(`<h3>سورة ${esc(surahInfo(s).name)} — الآية ${arNum(a)}</h3>
      <p class="sub">${arNum(total)} آية في السورة</p>
      <button class="opt" type="button" data-act="play">▶ استمع للآية</button>
      <button class="opt" type="button" data-act="tasmi3-one">🎙️ سمّع الآية دي</button>
      <button class="opt" type="button" data-act="tasmi3-rest">🎙️ سمّع من هنا لآخر السورة</button>
      <button class="opt" type="button" data-act="start-here">📌 ابدأ الحفظ من هنا</button>
      <button class="opt" type="button" data-act="play-rest">🔁 استمع من هنا لآخر السورة</button>`);

    $('#sheetHost').querySelector('.sheet').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      closeSheet();
      if (act === 'play') playAyah(s, a);
      if (act === 'play-rest') playRange({ s, a1: a, a2: total });
      if (act === 'tasmi3-one') go('tasmi3', { range: { s, a1: a, a2: a }, from: 'mushaf' });
      if (act === 'tasmi3-rest') go('tasmi3', { range: { s, a1: a, a2: total }, from: 'mushaf' });
      if (act === 'start-here') {
        state.cursor = { s, a };
        state.plan.startS = s; state.plan.startA = a;
        save();
        toast(`الخطة هتبدأ من سورة ${surahInfo(s).name} آية ${arNum(a)}`);
      }
    });
  });
}

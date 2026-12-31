// رِفقة — الإعدادات
import { META, RECITERS, countOf } from './quran.js';
import { state, save, resetState, setPlan, setSetting, arNum, today } from './store.js';
import { $, esc, go, toast, openSheet, closeSheet, shareApp, download, pickFile, askNotify, notifySupported, confetti } from './dom.js';

export function renderSettings() {
  const s = state.settings;
  const opts = META.surahs.map((x) => `<option value="${x.n}" ${x.n === state.plan.startS ? 'selected' : ''}>${arNum(x.n)} — ${esc(x.name)}</option>`).join('');
  const daily = [1, 2, 3, 5, 7, 10].map((n) => `<option value="${n}" ${n === state.plan.daily ? 'selected' : ''}>${arNum(n)} آية</option>`).join('');
  const near = [3, 5, 7, 10].map((n) => `<option value="${n}" ${n === state.plan.nearCount ? 'selected' : ''}>${arNum(n)} أيام</option>`).join('');
  const recit = Object.entries(RECITERS).map(([k, v]) => `<option value="${k}" ${k === s.reciter ? 'selected' : ''}>${esc(v)}</option>`).join('');

  return `
  <div class="card tight">
    <div class="card-h"><span class="card-t">اسمك</span></div>
    <input class="search" id="pname" type="text" placeholder="اكتب اسمك (اختياري)" value="${esc(state.profile.name)}" style="margin:0">
  </div>

  <div class="card tight">
    <div class="card-h"><span class="card-t">خطة الحفظ</span><span class="card-s">البداية والكمية اليومية</span></div>
    <div class="row"><div class="row-l"><b>أبدأ من سورة</b></div><div class="row-v"><select id="planS">${opts}</select></div></div>
    <div class="row"><div class="row-l"><b>الآية</b><span>رقم الآية في السورة</span></div><div class="row-v"><input id="planA" type="number" min="1" max="286" value="${state.plan.startA}" style="width:88px"></div></div>
    <div class="row"><div class="row-l"><b>الحفظ اليومي</b><span>عدد الآيات الجديدة كل يوم</span></div><div class="row-v"><select id="planD">${daily}</select></div></div>
    <div class="row"><div class="row-l"><b>طول المراجعة القريبة</b><span>آخر كام يوم تراجعهم</span></div><div class="row-v"><select id="planN">${near}</select></div></div>
    <button class="btn block primary" type="button" id="applyPlan" style="margin-top:12px">طبّق الخطة</button>
    <p class="tiny" style="margin-top:8px">تغيير الخطة بيبدأ الحفظ من النقطة الجديدة. سجلك القديم بيفضل زي ما هو.</p>
  </div>

  <div class="card tight">
    <div class="card-h"><span class="card-t">التنبيه اليومي</span></div>
    <div class="row"><div class="row-l"><b>وقت التذكير</b><span>لو لسه مسمعتش، التطبيق يفكّرك</span></div><div class="row-v"><input id="remTime" type="time" value="${s.reminder}"></div></div>
    <div class="row"><div class="row-l"><b>تنبيهات الموبايل</b><span>${notifySupported() ? 'محتاج إذن من المتصفح' : 'المتصفح ده مش بيدعم التنبيهات'}</span></div>
      <div class="row-v"><div class="sw ${s.notify ? 'on' : ''}" id="notifySw" role="switch" aria-checked="${s.notify}"></div></div></div>
    <p class="tiny" style="margin-top:8px">التنبيه بيشتغل والتطبيق مفتوح أو مثبّت. التنبيه المضمون والتطبيق مقفول محتاج سيرفر صغير (ببلاش في حدود معينة) — قوللي لو عايزه.</p>
  </div>

  <div class="card tight">
    <div class="card-h"><span class="card-t">المصحف</span></div>
    <div class="row"><div class="row-l"><b>ألوان التجويد</b><span>تلوين أحكام التجويد على النص</span></div><div class="row-v"><div class="sw ${s.tajweed ? 'on' : ''}" id="tjSw" role="switch"></div></div></div>
    <div class="row"><div class="row-l"><b>إظهار المد الطبيعي</b><span>ملوّن كمان المد الطبيعي</span></div><div class="row-v"><div class="sw ${s.showMad ? 'on' : ''}" id="madSw" role="switch"></div></div></div>
    <div class="row"><div class="row-l"><b>حجم الخط</b><span>${arNum(s.qsize)} بكسل</span></div><div class="row-v"><input id="qsize" type="range" min="20" max="36" step="1" value="${s.qsize}" style="width:120px"></div></div>
    <div class="row"><div class="row-l"><b>القارئ</b><span>للاستماع</span></div><div class="row-v"><select id="reciter">${recit}</select></div></div>
  </div>

  <div class="card tight">
    <div class="card-h"><span class="card-t">الأوفلاين والمشاركة</span></div>
    <button class="btn block" type="button" id="dlAll" style="margin-bottom:8px">⬇ نزّل المصحف كامل للأوفلاين</button>
    <div class="btn-row">
      <button class="btn small" type="button" id="shareBtn" style="flex:1">شارك التطبيق</button>
      <button class="btn small" type="button" id="installBtn" style="flex:1" ${installReady() ? '' : 'hidden'}>ثبّت على الشاشة</button>
    </div>
    <div class="btn-row" style="margin-top:8px">
      <button class="btn small ghost" type="button" id="exportBtn" style="flex:1">صدّر سجلي</button>
      <button class="btn small ghost" type="button" id="importBtn" style="flex:1">استورد سجل</button>
    </div>
    <p class="tiny" style="margin-top:10px">البيانات كلها على موبايلك، مفيش حساب ولا سيرفر. لو مسحت التطبيق من غير تصدير، السجل بيضيع.</p>
  </div>

  <div class="card tight">
    <div class="card-h"><span class="card-t">عن التطبيق</span><span class="card-s">v1</span></div>
    <p class="tiny" style="margin:0 0 10px">رِفقة — رفيقك في حفظ القرآن. نص المصحف بالرسم العثماني وأحكام التجويد من بيانات مفتوحة، والتلاوة من everyayah.com.</p>
    <p class="tiny" style="margin:0 0 10px">التسميع بيقارن اللي بتقوله بنص الآية، فيمسك الكلمة الناقصة والترتيب الغلط. تصحيح التجويد بالسماع (مد، غنة، إخفاء) مش متاح.</p>
    <button class="btn small ghost" type="button" id="resetBtn">امسح كل البيانات</button>
  </div>`;
}

export function bindSettings() {
  const view = $('#view');
  view.addEventListener('click', async (e) => {
    const t = e.target;
    if (t.id === 'applyPlan') {
      const s = +$('#planS').value, a = +$('#planA').value, d = +$('#planD').value, n = +$('#planN').value;
      const max = countOf(s);
      const ay = Math.min(Math.max(1, a || 1), max);
      state.plan.nearCount = n;
      setPlan(s, ay, d);
      toast('الخطة اتظبطت');
      go('today');
    }
    if (t.id === 'tjSw') { const on = !state.settings.tajweed; setSetting('tajweed', on); t.classList.toggle('on', on); applyBodyFlags(); }
    if (t.id === 'madSw') { const on = !state.settings.showMad; setSetting('showMad', on); t.classList.toggle('on', on); applyBodyFlags(); }
    if (t.id === 'notifySw') {
      if (state.settings.notify) { setSetting('notify', false); t.classList.remove('on'); return; }
      const ok = await askNotify();
      if (!ok) return toast('المتصفح رفض الإذن — فعّله من إعدادات الموقع');
      setSetting('notify', true); t.classList.add('on'); toast('تمام، هفكّرك لو اتأخرت');
    }
    if (t.id === 'shareBtn') return shareApp();
    if (t.id === 'installBtn') return installNow();
    if (t.id === 'exportBtn') return download(`rifqa-${today()}.json`, JSON.stringify(state));
    if (t.id === 'importBtn') return pickFile((txt) => {
      try {
        const s = JSON.parse(txt);
        if (!s || !s.sessions) throw new Error('ملف غير صالح');
        localStorage.setItem('rifqa.state.v1', JSON.stringify(s));
        toast('تم الاستيراد — هعمل تحديث');
        setTimeout(() => location.reload(), 700);
      } catch (err) { toast('الملف مش صالح'); }
    });
    if (t.id === 'resetBtn') {
      openSheet(`<h3>امسح كل البيانات؟</h3><p class="sub">هيتشال سجل الحفظ والتقدم كله. مش هينفع نرجّعه.</p>
        <button class="opt" type="button" onclick="window.__doReset()">أيوه امسح كل حاجة</button>
        <button class="opt" type="button" onclick="window.__closeSheet()">لا، خلاص</button>`);
      window.__doReset = () => { closeSheet(); resetState(); location.reload(); };
    }
    if (t.id === 'dlAll') {
      const btn = t;
      btn.disabled = true;
      let done = 0;
      for (let n = 1; n <= 114; n++) {
        try { await fetch(`./data/surah/${String(n).padStart(3, '0')}.json`, { cache: 'force-cache' }); } catch (e) {}
        done++;
        btn.textContent = `بنزّل… ${arNum(done)} / ١١٤`;
      }
      btn.textContent = '✓ المصحف كامل على جهازك';
      toast('المصحف بقى متاح أوفلاين');
    }
  });

  view.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'pname') { state.profile.name = t.value.trim(); save(); }
    if (t.id === 'qsize') { setSetting('qsize', +t.value); const m = $('#mushafBody'); if (m) m.style.setProperty('--qsize', t.value + 'px'); }
  });
  view.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'remTime') setSetting('reminder', t.value);
    if (t.id === 'reciter') setSetting('reciter', t.value);
  });
}

export function applyBodyFlags() {
  document.body.classList.toggle('show-mad', !!state.settings.showMad);
}

let installEvt = null;
export function installReady() { return !!installEvt; }
export function captureInstall(ev) {
  installEvt = ev;
  const b = $('#installBtn');
  if (b) b.hidden = false;
}
export async function installNow() {
  if (!installEvt) return toast('التثبيت: من قائمة المتصفح اختار «إضافة إلى الشاشة الرئيسية»');
  installEvt.prompt();
  const r = await installEvt.userChoice;
  installEvt = null;
  if (r.outcome === 'accepted') { toast('اتثبّت على الشاشة الرئيسية'); confetti(); }
}

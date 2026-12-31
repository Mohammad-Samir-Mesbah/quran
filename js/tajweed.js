// رِفقة — أحكام التجويد: الأسماء والشرح وعرض النص الملوّن

export const RULES = {
  a: { cls: 'tj-a', name: 'همزة وصل', desc: 'تُنطق في الابتداء وتُسقَط في الوصل.' },
  b: { cls: 'tj-b', name: 'لام شمسية', desc: 'لا تُنطق، ويُشدَّد الحرف الذي بعدها.' },
  c: { cls: 'tj-c', name: 'مد طبيعي', desc: 'حركتان.' },
  d: { cls: 'tj-d', name: 'مد جائز', desc: 'منفصل أو بدل: ٢ أو ٤ أو ٦ حركات.' },
  e: { cls: 'tj-e', name: 'مد واجب', desc: 'متصل: ٤ أو ٥ حركات.' },
  f: { cls: 'tj-f', name: 'مد لازم', desc: '٦ حركات.' },
  g: { cls: 'tj-g', name: 'قلقلة', desc: 'حروف «قطب جد» عند السكون.' },
  h: { cls: 'tj-h', name: 'إخفاء', desc: 'نون ساكنة أو تنوين قبل خمسة عشر حرفًا، تُخفى مع غنة.' },
  i: { cls: 'tj-i', name: 'إخفاء شفوي', desc: 'ميم ساكنة قبل الباء.' },
  j: { cls: 'tj-j', name: 'إدغام بغنة', desc: 'نون ساكنة أو تنوين قبل (ي ن م و).' },
  k: { cls: 'tj-k', name: 'إدغام بغير غنة', desc: 'نون ساكنة أو تنوين قبل (ل ر).' },
  l: { cls: 'tj-l', name: 'إدغام شفوي', desc: 'ميم ساكنة قبل الميم.' },
  m: { cls: 'tj-m', name: 'إدغام متجانسين', desc: 'حرفان اتحدا مخرجًا واختلفا صفة.' },
  n: { cls: 'tj-n', name: 'إدغام متقاربين', desc: 'حرفان تقاربا مخرجًا وصفة.' },
  o: { cls: 'tj-o', name: 'غنة', desc: 'النون والميم المشددتان: غنة بمقدار حركتين.' },
  p: { cls: 'tj-p', name: 'إقلاب', desc: 'نون ساكنة أو تنوين قبل الباء، تُقلب ميمًا.' },
  q: { cls: 'tj-q', name: 'حرف صامت', desc: 'لا يُنطق (ألف صامتة ونحوها).' }
};

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };
const esc = (s) => s.replace(/[&<>]/g, (c) => ESC[c]);

/* turn a verse string with {x} … {/} markers into coloured HTML */
export function renderAyah(text) {
  let html = '', buf = '', open = null, last = 0;
  const re = /\{([a-z])\}|\{\/\}/g;
  const flush = () => {
    if (!buf) return;
    html += open ? `<span class="tj ${RULES[open].cls}">${esc(buf)}</span>` : esc(buf);
    buf = '';
  };
  let m;
  while ((m = re.exec(text))) {
    buf += text.slice(last, m.index);
    flush();
    open = m[1] || null;
    last = m.index + m[0].length;
  }
  buf += text.slice(last);
  flush();
  return html;
}

/* which rules appear in a verse */
export function rulesIn(text) {
  const out = new Set();
  const re = /\{([a-z])\}/g;
  let m;
  while ((m = re.exec(text))) out.add(m[1]);
  return out;
}

export function legendHTML(codes, compact = false) {
  return `<div class="legend">${codes
    .map((c) => {
      const r = RULES[c];
      if (!r) return '';
      return `<span class="lg"><i class="${r.cls}" style="background:currentColor"></i>${r.name}</span>`;
    })
    .join('')}</div>`;
}

export function fullLegendHTML() {
  return Object.entries(RULES)
    .map(([k, r]) => `<span class="lg"><i class="${r.cls}" style="background:currentColor"></i>${r.name}</span>`)
    .join('');
}

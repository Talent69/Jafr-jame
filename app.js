'use strict';

const $ = id => document.getElementById(id);

const ABJAD = {
  ا:1,أ:1,إ:1,آ:1,ء:1,ٱ:1,
  ب:2,پ:2,
  ج:3,چ:3,
  د:4,
  ه:5,ة:5,
  و:6,ؤ:6,
  ز:7,ژ:7,
  ح:8,
  ط:9,
  ي:10,ی:10,ى:10,ئ:10,
  ک:20,ك:20,گ:20,
  ل:30,
  م:40,
  ن:50,
  س:60,
  ع:70,
  ف:80,
  ص:90,
  ق:100,
  ر:200,
  ش:300,
  ت:400,
  ث:500,
  خ:600,
  ذ:700,
  ض:800,
  ظ:900,
  غ:1000
};

const MAP = {
  پ:'ب',چ:'ج',ژ:'ز',گ:'ک',
  أ:'ا',إ:'ا',آ:'ا',ٱ:'ا',
  ى:'ی',ي:'ی',ئ:'ی',
  ك:'ک',ة:'ه',ؤ:'و'
};

const STORE = 'jafr_oracle_v3_history';
const RULES = 'jafr_oracle_v3_rules';

let peopleCount = 0;
let lastRecord = null;

const fa = n => Number(n).toLocaleString('fa-IR');

function norm(s) {
  return [...String(s || '').normalize('NFC')].map(c => MAP[c] || c).join('');
}

function breakdown(s) {
  let out = [], unknown = [];
  for (const c of norm(s)) {
    if (/\s|[\u200c\u200f\u0640.,،؛:!?؟()\[\]{}\-_/\\]/u.test(c)) continue;
    if (ABJAD[c] !== undefined) out.push({ char: c, value: ABJAD[c] });
    else unknown.push(c);
  }
  return {
    items: out,
    unknown: [...new Set(unknown)],
    sum: out.reduce((a, x) => a + x.value, 0)
  };
}

function root(n) {
  n = Math.abs(Number(n) || 0);
  while (n > 9 && n !== 0) {
    n = String(n).split('').reduce((a, d) => a + Number(d), 0);
  }
  return n;
}

function mod28(n, zeroRule) {
  let q = Math.floor(n / 28);
  let r = n % 28;
  return {
    q,
    r,
    slot: (r === 0 && zeroRule === '28') ? 28 : r
  };
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function addPerson(name = '', mother = '') {
  peopleCount++;
  const id = peopleCount;
  const el = document.createElement('div');
  el.className = 'person-card';
  el.dataset.person = id;
  el.innerHTML = `
    <div class="person-head">
      <b>شخص ${fa(id)}</b>
      <button class="danger-outline remove-person" type="button">حذف</button>
    </div>
    <div class="person-fields">
      <label>نام<input class="pname" value="${esc(name)}" placeholder="نام کامل"></label>
      <label>نام مادر (اختیاری)<input class="pmother" value="${esc(mother)}" placeholder="نام مادر"></label>
    </div>`;
  el.querySelector('.remove-person').onclick = () => {
    if (document.querySelectorAll('.person-card').length === 1) {
      alert('حداقل یک شخص باید باقی بماند.');
      return;
    }
    el.remove();
  };
  $('people').appendChild(el);
}

function getPeople() {
  return [...document.querySelectorAll('.person-card')].map((el, i) => ({
    label: `شخص ${i + 1}`,
    name: el.querySelector('.pname').value.trim(),
    mother: el.querySelector('.pmother').value.trim()
  }));
}

function personCalc(p, includeMother) {
  const n = breakdown(p.name);
  const m = breakdown(p.mother);
  return {
    ...p,
    nameCalc: n,
    motherCalc: m,
    subtotal: n.sum + (includeMother ? m.sum : 0),
    includeMother
  };
}

function personHTML(p) {
  const line = x => x.items.map(i => `${esc(i.char)}=${fa(i.value)}`).join(' + ') || 'بدون حرف';
  return `
    <div class="person-result">
      <h3>${esc(p.label)} · ${esc(p.name)}</h3>
      <p class="letterline">حروف نام: ${line(p.nameCalc)} = <b>${fa(p.nameCalc.sum)}</b></p>
      ${p.mother ? `<p class="letterline">حروف مادر: ${line(p.motherCalc)} = <b>${fa(p.motherCalc.sum)}</b></p>` : ''}
      <p class="sumline">سهم در جمع: ${fa(p.subtotal)}</p>
      ${(p.nameCalc.unknown.length || p.motherCalc.unknown.length) ?
        `<p class="notice">حروف ناشناخته: ${esc([...p.nameCalc.unknown, ...p.motherCalc.unknown].join('، '))}</p>` : ''}
    </div>`;
}

function decideYesNo(total, rootVal, slot) {
  // قاعده قطعی oracle-v3
  // score = (total + root×7 + slot×3) mod 28
  // فرد = بله | زوج = خیر
  const score = (total + rootVal * 7 + slot * 3) % 28;
  const isYes = score % 2 === 1;
  return {
    score,
    answer: isYes ? 'بله' : 'خیر',
    isYes
  };
}

function calc() {
  const question = $('question').value.trim();
  const raw = getPeople();
  const include = $('includeMothers').checked;
  const useQuestion = $('useQuestion').checked;
  const zeroRule = $('zeroRule').value;

  if (!question) {
    alert('متن پرسش را وارد کن.');
    return;
  }
  if (!raw.length || raw.some(p => !p.name)) {
    alert('برای هر شخص یک نام وارد کن.');
    return;
  }

  const persons = raw.map(p => personCalc(p, include));
  const unknown = persons.flatMap(p => [
    ...p.nameCalc.unknown,
    ...(include ? p.motherCalc.unknown : [])
  ]);

  if (unknown.length) {
    alert('حروف ناشناخته: ' + [...new Set(unknown)].join('، ') + '\nمحاسبه متوقف شد.');
    return;
  }

  const namesTotal = persons.reduce((a, p) => a + p.subtotal, 0);
  const questionCalc = breakdown(question);
  const questionSum = useQuestion ? questionCalc.sum : 0;
  const total = namesTotal + questionSum;
  const cycle = mod28(total, zeroRule);
  const rootVal = root(total);
  const decision = decideYesNo(total, rootVal, cycle.slot);

  const record = {
    id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())),
    created: new Date().toISOString(),
    question,
    persons,
    namesTotal,
    questionSum,
    useQuestion,
    total,
    cycle,
    root: rootVal,
    decision,
    includeMothers: include,
    zeroRule,
    algorithm: 'jafr-oracle-v3'
  };

  lastRecord = record;
  renderResult(record);
}

function renderResult(r) {
  const ansClass = r.decision.isYes ? 'answer-yes' : 'answer-no';
  $('result').hidden = false;
  $('result').innerHTML = `
    <div class="row between">
      <div>
        <span class="eyebrow">استخراج عددی · ${esc(new Date(r.created).toLocaleString('fa-IR'))}</span>
        <h2>پاسخ جفر جامع</h2>
      </div>
      <button id="printResult" class="outline">چاپ</button>
    </div>

    <div class="answer-box ${ansClass}">
      <div class="answer-label">پاسخ نهایی</div>
      <div class="answer-value">${r.decision.answer}</div>
    </div>

    <p class="question">${esc(r.question)}</p>

    ${r.persons.map(personHTML).join('')}

    <div class="metrics">
      <div class="metric"><small>جمع نام‌ها</small><strong>${fa(r.namesTotal)}</strong></div>
      <div class="metric"><small>جمع پرسش</small><strong>${fa(r.questionSum)}</strong></div>
      <div class="metric"><small>جمع کل</small><strong>${fa(r.total)}</strong></div>
      <div class="metric"><small>ریشه رقمی</small><strong>${fa(r.root)}</strong></div>
      <div class="metric"><small>خارج‌قسمت ۲۸</small><strong>${fa(r.cycle.q)}</strong></div>
      <div class="metric"><small>باقیمانده</small><strong>${fa(r.cycle.r)}</strong></div>
      <div class="metric"><small>جایگاه چرخه‌ای</small><strong>${fa(r.cycle.slot)}</strong></div>
      <div class="metric"><small>امتیاز نهایی</small><strong>${fa(r.decision.score)}</strong></div>
    </div>

    <div class="notice">
      <b>روش تصمیم (oracle-v3):</b><br>
      score = (جمع کل + ریشه × ۷ + جایگاه × ۳) mod ۲۸<br>
      اگر score فرد باشد → <b>بله</b> | اگر زوج باشد → <b>خیر</b><br>
      امتیاز این پرسش: ${fa(r.decision.score)} → ${r.decision.answer}
    </div>

    <p class="subtle">
      نام مادر ${r.includeMothers ? 'در جمع منظور شده' : 'منظور نشده'} ·
      متن پرسش ${r.useQuestion ? 'در جمع منظور شده' : 'منظور نشده'} ·
      قرارداد صفر: ${r.zeroRule === '28' ? 'خانه ۲۸' : 'خانه ۰'}
    </p>

    <div class="row wrap actions">
      <button id="saveCalc" class="primary">ذخیره در تاریخچه</button>
      <button id="copyReport" class="outline">کپی خلاصه</button>
    </div>
  `;

  $('printResult').onclick = () => window.print();
  $('saveCalc').onclick = () => {
    let h = readHistory();
    if (!h.some(x => x.id === r.id)) {
      h.unshift(r);
      writeHistory(h);
    }
    $('saveCalc').textContent = 'ذخیره شد';
    renderHistory();
  };
  $('copyReport').onclick = () => {
    const s = `پرسش: ${r.question}
پاسخ: ${r.decision.answer}
جمع کل: ${r.total}
ریشه: ${r.root}
جایگاه: ${r.cycle.slot}
امتیاز: ${r.decision.score}
الگوریتم: ${r.algorithm}`;
    navigator.clipboard?.writeText(s).then(() => alert('کپی شد')).catch(() => alert(s));
  };

  $('result').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function readHistory() {
  try { return JSON.parse(localStorage.getItem(STORE) || '[]'); }
  catch { return []; }
}

function writeHistory(h) {
  localStorage.setItem(STORE, JSON.stringify(h.slice(0, 400)));
}

function renderHistory() {
  const h = readHistory();
  const q = ($('historySearch')?.value || '').trim().toLowerCase();
  const filtered = h.filter(r =>
    (r.question + ' ' + r.persons.map(p => p.name + ' ' + p.mother).join(' ')).toLowerCase().includes(q)
  );

  $('historyList').innerHTML = filtered.length
    ? filtered.map(r => `
      <div class="history-item">
        <b>${esc(r.question)}</b>
        <div class="hist-answer ${r.decision.isYes ? 'yes' : 'no'}">${r.decision.answer}</div>
        <small>${esc(new Date(r.created).toLocaleString('fa-IR'))} · ${esc(r.persons.map(p => p.name).join('، '))} · جمع ${fa(r.total)}</small>
        <div class="row wrap">
          <button class="outline show-record" data-id="${esc(r.id)}">بازکردن</button>
          <button class="danger-outline delete-record" data-id="${esc(r.id)}">حذف</button>
        </div>
      </div>`).join('')
    : '<p class="muted">موردی پیدا نشد.</p>';

  document.querySelectorAll('.show-record').forEach(b => {
    b.onclick = () => {
      const r = readHistory().find(x => x.id === b.dataset.id);
      if (r) {
        switchTab('calc');
        renderResult(r);
      }
    };
  });
  document.querySelectorAll('.delete-record').forEach(b => {
    b.onclick = () => {
      writeHistory(readHistory().filter(x => x.id !== b.dataset.id));
      renderHistory();
    };
  });
}

function readRules() {
  try { return JSON.parse(localStorage.getItem(RULES) || '[]'); }
  catch { return []; }
}

function renderRules() {
  const r = readRules();
  $('rulesList').innerHTML = r.length
    ? r.map(x => `
      <div class="rule-item">
        <b>${esc(x.title)}</b>
        <p class="subtle">${esc(x.source || 'بدون منبع')} · ${esc(new Date(x.created).toLocaleDateString('fa-IR'))}</p>
        <p>${esc(x.text)}</p>
        <button class="danger-outline del-rule" data-id="${esc(x.id)}">حذف</button>
      </div>`).join('')
    : '<p class="muted">هنوز قاعده‌ای ثبت نشده.</p>';

  document.querySelectorAll('.del-rule').forEach(b => {
    b.onclick = () => {
      localStorage.setItem(RULES, JSON.stringify(readRules().filter(x => x.id !== b.dataset.id)));
      renderRules();
    };
  });
}

function switchTab(name) {
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
  document.querySelectorAll('.tabpage').forEach(s => s.hidden = s.id !== 'tab-' + name);
  if (name === 'history') renderHistory();
  if (name === 'rules') renderRules();
}

document.querySelectorAll('.tab').forEach(b => b.onclick = () => switchTab(b.dataset.tab));
$('addPerson').onclick = () => addPerson();
$('calculate').onclick = calc;
$('historySearch').oninput = renderHistory;

$('clearHistory').onclick = () => {
  if (!confirm('تمام تاریخچه و قواعد این اپ از حافظه مرورگر پاک شود؟')) return;
  localStorage.removeItem(STORE);
  localStorage.removeItem(RULES);
  renderHistory();
  renderRules();
  alert('پاک شد.');
};

$('saveRule').onclick = () => {
  const title = $('ruleTitle').value.trim();
  const source = $('ruleSource').value.trim();
  const text = $('ruleText').value.trim();
  if (!title || !text) {
    alert('عنوان و متن قاعده لازم است.');
    return;
  }
  const list = readRules();
  list.unshift({
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    title, source, text,
    created: new Date().toISOString()
  });
  localStorage.setItem(RULES, JSON.stringify(list.slice(0, 100)));
  $('ruleTitle').value = '';
  $('ruleSource').value = '';
  $('ruleText').value = '';
  renderRules();
};

// PWA install
let deferredPrompt;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredPrompt = e;
  $('installBtn').hidden = false;
});
$('installBtn').onclick = async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  $('installBtn').hidden = true;
};

// Service Worker
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// Init
addPerson();
switchTab('calc');

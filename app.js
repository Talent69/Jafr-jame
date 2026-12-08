'use strict';
const $=id=>document.getElementById(id);
const ABJAD={ا:1,أ:1,إ:1,آ:1,ء:1,ٱ:1,ب:2,پ:2,ج:3,چ:3,د:4,ه:5,ة:5,و:6,ؤ:6,ز:7,ژ:7,ح:8,ط:9,ي:10,ی:10,ى:10,ئ:10,ک:20,ك:20,گ:20,ل:30,م:40,ن:50,س:60,ع:70,ف:80,ص:90,ق:100,ر:200,ش:300,ت:400,ث:500,خ:600,ذ:700,ض:800,ظ:900,غ:1000};
const MAP={پ:'ب',چ:'ج',ژ:'ز',گ:'ک',أ:'ا',إ:'ا',آ:'ا',ٱ:'ا',ى:'ی',ي:'ی',ئ:'ی',ك:'ک',ة:'ه',ؤ:'و'};
const STORE='jafr_final_v1_history', RULES='jafr_final_v1_rules';
let peopleCount=0,lastRecord=null;
const fa=n=>Number(n).toLocaleString('fa-IR');
function norm(s){return [...String(s||'').normalize('NFC')].map(c=>MAP[c]||c).join('')}
function breakdown(s){let out=[],unknown=[];for(const c of norm(s)){if(/\s|[\u200c\u200f\u0640.,،؛:!?؟()\[\]{}\-_/\\]/u.test(c))continue;if(ABJAD[c]!==undefined)out.push({char:c,value:ABJAD[c]});else unknown.push(c)}return {items:out,unknown:[...new Set(unknown)],sum:out.reduce((a,x)=>a+x.value,0)}}
function root(n){n=Math.abs(Number(n)||0);while(n>9&&n!==0)n=String(n).split('').reduce((a,d)=>a+Number(d),0);return n}
function mod28(n,zeroRule){let q=Math.floor(n/28),r=n%28;return {q,r,slot:r===0&&zeroRule==='28'?28:r}}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function addPerson(name='',mother=''){peopleCount++;let id=peopleCount,el=document.createElement('div');el.className='person-card';el.dataset.person=id;el.innerHTML=`<div class="person-head"><b>شخص ${fa(id)}</b><button class="danger-outline remove-person" type="button">حذف شخص</button></div><div class="person-fields"><label>نام<input class="pname" value="${esc(name)}" placeholder="نام را وارد کن"></label><label>نام مادر (اختیاری)<input class="pmother" value="${esc(mother)}" placeholder="نام مادر"></label></div>`;el.querySelector('.remove-person').onclick=()=>{if(document.querySelectorAll('.person-card').length===1){alert('حداقل یک شخص باید باقی بماند.');return}el.remove()};$('people').appendChild(el)}
function getPeople(){return [...document.querySelectorAll('.person-card')].map((el,i)=>({label:`شخص ${i+1}`,name:el.querySelector('.pname').value.trim(),mother:el.querySelector('.pmother').value.trim()}))}
function personCalc(p,includeMother){let n=breakdown(p.name),m=breakdown(p.mother);return {...p,nameCalc:n,motherCalc:m,subtotal:n.sum+(includeMother?m.sum:0),includeMother}}
function personHTML(p){const line=x=>x.items.map(i=>`${esc(i.char)}=${fa(i.value)}`).join(' + ')||'بدون حرف قابل محاسبه';return `<div class="person-result"><h3>${esc(p.label)} · ${esc(p.name)}</h3><p class="letterline">حروف نام: ${line(p.nameCalc)} = <b>${fa(p.nameCalc.sum)}</b></p>${p.mother?`<p class="letterline">حروف نام مادر: ${line(p.motherCalc)} = <b>${fa(p.motherCalc.sum)}</b></p>`:''}<p class="sumline">سهم در جمع نهایی: ${fa(p.subtotal)}</p>${p.nameCalc.unknown.length||p.motherCalc.unknown.length?`<p class="notice">حروف ناشناخته/غیرقابل محاسبه: ${esc([...p.nameCalc.unknown,...p.motherCalc.unknown].join('، '))}</p>`:''}</div>`}
function readHistory(){try{return JSON.parse(localStorage.getItem(STORE)||'[]')}catch{return []}}
function writeHistory(h){localStorage.setItem(STORE,JSON.stringify(h.slice(0,300)))}
function calc(){
 const question=$('question').value.trim(),raw=getPeople(),include=$('includeMothers').checked;
 if(!question){alert('متن پرسش را وارد کن.');return}
 if(!raw.length||raw.some(p=>!p.name)){alert('برای هر شخص یک نام وارد کن یا شخص خالی را حذف کن.');return}
 const persons=raw.map(p=>personCalc(p,include));
 const unknown=persons.flatMap(p=>[...p.nameCalc.unknown,...(include?p.motherCalc.unknown:[])]);
 if(unknown.length){alert('این حروف در جدول شناخته‌شده نیستند: '+[...new Set(unknown)].join('، ')+'\\nبرای جلوگیری از حذف خاموش حروف، محاسبه را اصلاح کن.');return}
 const total=persons.reduce((a,p)=>a+p.subtotal,0),cycle=mod28(total,$('zeroRule').value);
 const record={id:(crypto.randomUUID?crypto.randomUUID():String(Date.now())),created:new Date().toISOString(),question,persons,total,cycle,root:root(total),includeMothers:include,zeroRule:$('zeroRule').value,algorithm:'abjad-kabir-fa-v1'};
 lastRecord=record;renderResult(record);
}
function renderResult(r){
 $('result').hidden=false;
 $('result').innerHTML=`<div class="row between"><div><span class="eyebrow">گزارش محاسبه · ${esc(new Date(r.created).toLocaleString('fa-IR'))}</span><h2>نتیجه عددی</h2></div><button id="printResult" class="outline">چاپ / PDF</button></div><p class="question">${esc(r.question)}</p>${r.persons.map(personHTML).join('')}<div class="metrics"><div class="metric"><small>جمع کل</small><strong>${fa(r.total)}</strong></div><div class="metric"><small>تقسیم بر ۲۸</small><strong>${fa(r.total)} = ${fa(r.cycle.q)} × ۲۸ + ${fa(r.cycle.r)}</strong></div><div class="metric"><small>خارج‌قسمت</small><strong>${fa(r.cycle.q)}</strong></div><div class="metric"><small>باقیمانده خام</small><strong>${fa(r.cycle.r)}</strong></div><div class="metric"><small>جایگاه چرخه‌ای</small><strong>${fa(r.cycle.slot)}</strong></div><div class="metric"><small>ریشه رقمی</small><strong>${fa(r.root)}</strong></div></div><p class="subtle">نام مادر ${r.includeMothers?'در جمع منظور شده است':'در جمع منظور نشده است'}. قرارداد باقیمانده صفر: ${r.zeroRule==='28'?'خانه ۲۸':'خانه ۰'}.</p><div class="notice"><b>مرز تفسیر:</b> این خروجی محاسبه ابجد و جایگاه چرخه‌ای است. تا زمان ثبت جدول کامل و قواعد معتبرِ نسخه موردنظر، از این اعداد نمی‌توان سطر، بیت، چهار حرف یا پاسخ قطعی استخراج کرد. این ابزار ادعای کشف احساسات، رضایت یا نیت اشخاص را ندارد.</div><div class="row wrap actions"><button id="saveCalc" class="primary">ذخیره در تاریخچه</button><button id="copyReport" class="outline">کپی خلاصه</button></div>`;
 $('printResult').onclick=()=>window.print();
 $('saveCalc').onclick=()=>{let h=readHistory();if(!h.some(x=>x.id===r.id)){h.unshift(r);writeHistory(h)}$('saveCalc').textContent='ذخیره شد';renderHistory()};
 $('copyReport').onclick=()=>{let s=`پرسش: ${r.question}\\n${r.persons.map(p=>`${p.label}: ${p.name} = ${p.nameCalc.sum}${p.mother?`؛ نام مادر ${p.mother} = ${p.motherCalc.sum}`:''}`).join('\\n')}\\nجمع: ${r.total}\\nتقسیم بر ۲۸: خارج‌قسمت ${r.cycle.q}، باقیمانده ${r.cycle.r}، جایگاه ${r.cycle.slot}`;navigator.clipboard?.writeText(s).then(()=>alert('خلاصه کپی شد')).catch(()=>alert(s))};
 $('result').scrollIntoView({behavior:'smooth',block:'start'});
}
function renderHistory(){
 const h=readHistory(),q=($('historySearch')?.value||'').trim().toLowerCase();
 const filtered=h.filter(r=>(r.question+' '+r.persons.map(p=>p.name+' '+p.mother).join(' ')).toLowerCase().includes(q));
 $('historyList').innerHTML=filtered.length?filtered.map(r=>`<div class="history-item"><b>${esc(r.question)}</b><small>${esc(new Date(r.created).toLocaleString('fa-IR'))} · ${esc(r.persons.map(p=>p.name).join('، '))} · جمع ${fa(r.total)} · جایگاه ${fa(r.cycle.slot)}</small><div class="row wrap"><button class="outline show-record" data-id="${esc(r.id)}">بازکردن گزارش</button><button class="danger-outline delete-record" data-id="${esc(r.id)}">حذف</button></div></div>`).join(''):'<p class="muted">موردی پیدا نشد.</p>';
 document.querySelectorAll('.show-record').forEach(b=>b.onclick=()=>{let r=readHistory().find(x=>x.id===b.dataset.id);if(r){switchTab('calc');renderResult(r)}});
 document.querySelectorAll('.delete-record').forEach(b=>b.onclick=()=>{writeHistory(readHistory().filter(x=>x.id!==b.dataset.id));renderHistory()});
}
function download(name,content,type){let blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function readRules(){try{return JSON.parse(localStorage.getItem(RULES)||'[]')}catch{return []}}
function renderRules(){let r=readRules();$('rulesList').innerHTML=r.length?r.map(x=>`<div class="rule-item"><b>${esc(x.title)}</b><p class="subtle">${esc(x.source||'بدون مشخصات منبع')} · ${esc(new Date(x.created).toLocaleDateString('fa-IR'))}</p><p>${esc(x.text)}</p><button class="danger-outline del-rule" data-id="${esc(x.id)}">حذف یادداشت</button></div>`).join(''):'<p class="muted">هنوز قاعده‌ای ثبت نشده است.</p>';document.querySelectorAll('.del-rule').forEach(b=>b.onclick=()=>{localStorage.setItem(RULES,JSON.stringify(readRules().filter(x=>x.id!==b.dataset.id)));renderRules()})}
function switchTab(name){document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===name));document.querySelectorAll('.tabpage').forEach(s=>s.hidden=s.id!=='tab-'+name);if(name==='history')renderHistory();if(name==='rules')renderRules()}
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>switchTab(b.dataset.tab));
$('addPerson').onclick=()=>addPerson();
$('calculate').onclick=calc;
$('historySearch').oninput=renderHistory;
$('clearHistory').onclick=()=>{
 const ok=confirm('این کار تمام تاریخچه محاسبات و یادداشت‌های کتابخانه را از فضای ذخیره‌سازی این مرورگر حذف می‌کند. اگر فایل پشتیبان JSON جداگانه‌ای داشته باشی، آن فایل حذف نمی‌شود و امکان بازیابی دستی آن باقی می‌ماند. ادامه می‌دهی؟');
 if(!ok)return;
 // Overwrite the app's stored values before removing the keys. Browser/OS flash storage
 // may retain internal copies; this is logical deletion, not a forensic secure erase.
 for(const key of [STORE,RULES]){
   try{const old=localStorage.getItem(key);if(old)localStorage.setItem(key,' '.repeat(Math.min(old.length,1000000)))}catch{}
   localStorage.removeItem(key);
 }
 $('question').value='';$('people').innerHTML='';peopleCount=0;addPerson();
 $('result').innerHTML='';$('result').hidden=true;$('historySearch').value='';
 lastRecord=null;renderHistory();renderRules();
 try{if('caches' in window)caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('jafr-jame-')).map(k=>caches.delete(k))));}catch{}
 alert('داده‌های محلی برنامه از این مرورگر حذف شدند. فایل‌های پشتیبان یا نسخه‌های خارج از مرورگر باید جداگانه حذف شوند.');
};

$('saveRule').onclick=()=>{let title=$('ruleTitle').value.trim(),text=$('ruleText').value.trim(),source=$('ruleSource').value.trim();if(!title||!text){alert('نام روش و متن قاعده لازم است.');return}let r=readRules();r.unshift({id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),title,text,source,created:new Date().toISOString()});localStorage.setItem(RULES,JSON.stringify(r));$('ruleTitle').value='';$('ruleText').value='';$('ruleSource').value='';renderRules()};
addPerson();
let deferred;$('installBtn').hidden=true;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;$('installBtn').hidden=false});$('installBtn').onclick=async()=>{if(deferred){deferred.prompt();deferred=null}};
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));

/* Flashcards page (flashcards.html): SAEK self-check questions as cards. The student writes or thinks the
   answer, reveals the correct one with its chapter, and rates it. Ratings go to the shared SAEK history,
   so tests, cards and «Εσύ» use one schedule. Everything stays on this device (synced with the account). */
import {KEY,RATINGS,queue,record,nextDays,when} from './core.mjs';
import {shareButton} from '../exam-sim/share.mjs?v=1';
const $=s=>document.querySelector(s);
const M=window.EkabLearningModel;
const esc=t=>String(t??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const root=$('#fc');
let bank=[],byId=new Map(),course='',session=null;
try{course=localStorage.getItem('ekab.flashcards.course.v1')||''}catch{}

const store=()=>{try{const s=JSON.parse(localStorage.getItem(KEY)||'{}');return s&&typeof s==='object'&&!Array.isArray(s)?s:{}}catch{return {}}};
const history=()=>{const h=store().history;return h&&typeof h==='object'&&!Array.isArray(h)?h:{}};
function readSet(){const set=new Set();try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i),m=/^ekab\.saek\.read\.v1\.(\d\d)\.(\d+)$/.exec(k||'');if(m&&localStorage.getItem(k)==='1')set.add(m[1]+'.'+m[2])}}catch{}return set}
function write(id,grade){
 const s=store();if(!s.history||typeof s.history!=='object'||Array.isArray(s.history))s.history={};
 record(s.history,id,grade);(window.__ekabLearnQ||=[]).push({e:'question_result',p:{q_id:String(id),verdict:grade,source:'flashcards'}});try{localStorage.setItem(KEY,JSON.stringify(s));return true}catch{return false}
}

function courses(){
 const seen=new Map();for(const q of bank)if(!seen.has(q.courseId))seen.set(q.courseId,q.semester+' · '+q.course);
 return [...seen].sort((a,b)=>a[0].localeCompare(b[0]));
}
function setup(){
 const q=queue(bank,history(),M,{course,readSet:readSet()});
 root.innerHTML=`<div class="sim-card">
  <div class="sim-row"><label for="fcCourse">Μάθημα</label><select id="fcCourse" class="fc-sel"><option value="">Όλα</option>${courses().map(([id,t])=>`<option value="${id}"${id===course?' selected':''}>${esc(t)}</option>`).join('')}</select></div>
  <div class="sim-row"><span>Για επανάληψη</span><b>${q.due}</b></div>
  <div class="sim-row"><span>Νέες</span><b>${q.fresh}</b></div>
 </div>
 ${q.ids.length?'':'<p class="sim-wait">Δεν έχεις κάρτες για επανάληψη τώρα. Γύρνα αργότερα.</p>'}
 <div class="sim-actions"><button type="button" class="sim-1" id="fcStart"${q.ids.length?'':' disabled'}>Έναρξη · ${q.ids.length} κάρτες</button></div>`;
 $('#fcCourse').onchange=e=>{course=e.target.value;try{localStorage.setItem('ekab.flashcards.course.v1',course)}catch{}setup()};
 $('#fcStart').onclick=()=>{session={ids:q.ids.slice(),i:0,again:new Set(),done:0,known:0};front()};
}
function top(){const s=session,c=byId.get(s.ids[s.i]);return `<div class="sim-top"><span>Κάρτα ${s.i+1} από ${s.ids.length}</span><span>${esc(c.course)}</span></div>`}
function front(){
 const c=byId.get(session.ids[session.i]);
 root.innerHTML=`${top()}<div class="sim-card sim-q"><p class="sim-qt">${esc(c.question)}</p>
  <label class="sim-lbl" for="fcA">Η απάντησή σου (προαιρετικά)</label><textarea id="fcA" class="fc-a" rows="3"></textarea></div>
 <div class="sim-actions"><button type="button" class="sim-1" id="fcShow">Δες την απάντηση</button></div>`;
 $('#fcShow').onclick=()=>back($('#fcA').value);
}
function back(mine){
 const c=byId.get(session.ids[session.i]),rec=history()[c.id];
 root.innerHTML=`${top()}<div class="sim-card sim-q"><p class="sim-qt">${esc(c.question)}</p>
  ${mine.trim()?`<p class="sim-lbl">Η απάντησή σου</p><p class="sim-ans">${esc(mine)}</p>`:''}
  <p class="sim-lbl">Σωστή απάντηση</p><p class="sim-ans">${esc(c.answer)}</p>
  <a class="sim-link" href="${esc(c.href)}">Στο μάθημα: ${esc(c.chapterTitle)}</a></div>
 <p class="sim-lbl fc-ask">Πόσο καλά το ήξερες;</p>
 <div class="fc-rate">${RATINGS.map(r=>`<button type="button" class="${r.id==='correct'?'sim-1':'sim-2'}" data-g="${r.id}"><b>${r.label}</b><small>${r.id==='incorrect'?'ξανά τώρα':'ξανά '+when(nextDays(rec,r.id,M))}</small></button>`).join('')}</div>`;
 root.querySelector('.fc-rate').onclick=e=>{const b=e.target.closest('[data-g]');if(b)rate(c.id,b.dataset.g)};
 root.querySelector('.fc-rate button').focus({preventScroll:true});
}
function rate(id,g){
 const s=session;
 // First rating of a card counts in the history; a card missed in this round comes back once at the end.
 if(!s.again.has(id)){write(id,g);s.done++;if(g==='correct')s.known++}
 if(g==='incorrect'&&!s.again.has(id)){s.again.add(id);s.ids.push(id)}
 s.i++;s.i<s.ids.length?front():end();
}
function end(){
 const s=session;
 root.innerHTML=`<div class="sim-card sim-score"><b class="sim-grade">${s.known}<small>/${s.done}</small></b><span>κάρτες που ήξερες</span></div>
 <p class="sim-wait">Κάθε κάρτα θα ξαναφανεί λίγο πριν την ξεχάσεις. Η πρόοδος φαίνεται στο «Εσύ».</p>
 <div class="sim-actions"><a class="sim-link" href="progress-v6.html">Εσύ</a><button type="button" class="sim-2" id="fcShare">Κοινοποίηση</button><button type="button" class="sim-1" id="fcAgain">Νέος γύρος</button></div>`;
 shareButton($('#fcShare'),`Ήξερα ${s.known} από ${s.done} κάρτες επανάληψης στο ΕΚΑΒ Σπουδή.`);
 $('#fcAgain').onclick=()=>{session=null;setup()};
}
document.addEventListener('keydown',e=>{
 if(!session||e.target.closest?.('textarea,select,input')||e.ctrlKey||e.metaKey||e.altKey)return;
 const r=RATINGS.find(x=>x.key===e.key);
 if(r&&root.querySelector('.fc-rate')){e.preventDefault();rate(session.ids[session.i],r.id)}
});

(async()=>{
 try{bank=(await (await fetch(new URL('../../saek-exams-bank.json',import.meta.url),{cache:'force-cache'})).json()).items||[]}catch{bank=[]}
 byId=new Map(bank.map(q=>[q.id,q]));
 if(!M||!bank.length){root.innerHTML='<p class="sim-wait">Οι κάρτες δεν φόρτωσαν. Δοκίμασε ξανά με σύνδεση.</p>';return}
 setup();
})();

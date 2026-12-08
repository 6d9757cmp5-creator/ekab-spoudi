/* Practical exam of EOPPEP (exam-sim.html?type=practical). Real format: the candidate describes in
   writing the sequence of actions for a scenario, about 2 hours, judged ΕΠΙΤΥΧΩΝ / ΑΠΟΤΥΧΩΝ by examiners.
   Here: one of the 6 official scenarios is drawn, the student writes the actions, then checks the answer
   against the grading sheet (the reviewed steps of practical_exam.html). Answers stay on this device. */
import {remaining,clock} from './core.mjs';
import {shareButton} from './share.mjs?v=1';
const $=s=>document.querySelector(s);
const KEY='ekab.examsim.practical.v1',HIST='ekab.examsim.history.v1',MINUTES=120;
const load=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch{return null}};
const save=s=>{try{localStorage.setItem(KEY,JSON.stringify(s))}catch{}};
const esc=t=>String(t??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let state=load(),timer=null;
const root=$('#sim');

export function verdict(checked,total){return {covered:checked,total,passed:total>0&&checked===total}}

async function scenarios(){return (await fetch(new URL('practical.json',import.meta.url),{cache:'force-cache'})).json()}
function setup(){
 clearInterval(timer);
 root.innerHTML=`<div class="sim-card">
  <div class="sim-row"><span>Σενάριο</span><b>1 με κλήρωση από τα 6</b></div>
  <div class="sim-row"><span>Χρόνος</span><b>2 ώρες</b></div>
  <div class="sim-row"><span>Αποτέλεσμα</span><b>Επιτυχών ή Αποτυχών</b></div>
 </div>
 <div class="sim-actions">${state&&!state.done?'<button type="button" class="sim-2" id="simResume">Συνέχεια</button>':''}<button type="button" class="sim-1" id="simStart">Έναρξη</button></div>`;
 $('#simResume')?.addEventListener('click',exam);
 $('#simStart').onclick=async()=>{
  if(state&&!state.done&&!confirm('Να ξεκινήσει νέα εξέταση; Η τρέχουσα θα χαθεί.'))return;
  const list=await scenarios(),sc=list[Math.floor(Math.random()*list.length)];
  state={type:'practical',startedAt:Date.now(),scenario:sc,answer:'',done:false,checked:[]};save(state);exam();
 };
}
function exam(){
 const s=state;
 root.innerHTML=`<div class="sim-top"><span>Σενάριο ${esc(s.scenario.id.split('-').pop())}</span><span class="sim-time" id="simTime" role="timer" aria-live="off"></span></div>
 <div class="sim-card sim-q"><p class="sim-qt">${esc(s.scenario.title)}: ${esc(s.scenario.focus)}</p>
 <p class="sim-lbl">Περιέγραψε με τη σειρά τι κάνεις, από την άφιξη ως την παράδοση του ασθενή.</p>
 <label class="sim-sr" for="simA">Απάντηση</label><textarea id="simA" rows="12" placeholder="1. …"></textarea></div>
 <div class="sim-actions"><button type="button" class="sim-1" id="simEnd">Παράδοση</button></div>`;
 const area=$('#simA');area.value=s.answer||'';
 area.addEventListener('input',()=>{s.answer=area.value;save(s)});
 $('#simEnd').onclick=()=>{if(!area.value.trim()&&!confirm('Δεν έγραψες τίποτα. Παράδοση;'))return;finish()};
 const tick=()=>{const left=remaining(s.startedAt,MINUTES);$('#simTime').textContent=clock(left);if(!left)finish()};
 clearInterval(timer);timer=setInterval(tick,1000);tick();
}
function finish(){clearInterval(timer);state.done=true;state.endedAt=state.endedAt||Date.now();save(state);sheet()}
// Grading sheet: the student marks each reviewed step their answer covers; then the verdict.
function sheet(){
 const s=state,steps=s.scenario.steps;
 if(s.graded)return result();
 root.innerHTML=`<div class="sim-card sim-q"><p class="sim-qt">${esc(s.scenario.title)}</p>
 <p class="sim-lbl">Η απάντησή σου</p><p class="sim-ans">${esc(s.answer||'Χωρίς απάντηση')}</p></div>
 <p class="sim-lbl sim-sheet-h">Φύλλο βαθμολόγησης: σημείωσε κάθε βήμα που καλύπτει η απάντησή σου.</p>
 <div class="sim-card"><ul class="sim-sheet">${steps.map((t,i)=>`<li><label><input type="checkbox" data-i="${i}"${s.checked.includes(i)?' checked':''}><span>${esc(t)}</span></label></li>`).join('')}</ul></div>
 <p class="sim-wait" id="simAiMsg" role="status" aria-live="polite"></p>
 <div class="sim-actions">${window.EkabAIGrade?.available()&&(s.answer||'').trim().length>=3?'<button type="button" class="sim-2" id="simAi">Έλεγχος με AI</button>':''}<button type="button" class="sim-1" id="simGrade">Αποτέλεσμα</button></div>`;
 root.querySelector('.sim-sheet').addEventListener('change',e=>{const i=+e.target.dataset.i;s.checked=e.target.checked?[...new Set([...s.checked,i])]:s.checked.filter(x=>x!==i);save(s)});
 $('#simGrade').onclick=()=>{s.graded=true;save(s);result()};
 // AI check: marks the steps the answer covers (one point per step of the sheet); the student can still change any box.
 $('#simAi')?.addEventListener('click',async e=>{
  const btn=e.currentTarget,msg=$('#simAiMsg');btn.disabled=true;msg.textContent='Έλεγχος…';
  try{
   const r=await window.EkabAIGrade.evaluate({section:'eoppep_practical',questionId:s.scenario.id,answer:(s.answer||'').slice(0,3500)});
   if(!Array.isArray(r.steps)||r.steps.length!==steps.length)throw new Error('Η AI δεν έδωσε αποτέλεσμα ανά βήμα. Σημείωσε τα βήματα μόνος σου.');
   s.checked=r.steps.map((v,i)=>v==='present'?i:-1).filter(i=>i>=0);s.ai=r.steps;save(s);
   for(const box of root.querySelectorAll('.sim-sheet input'))box.checked=s.checked.includes(+box.dataset.i);
   const wrong=r.steps.filter(v=>v==='wrong').length;
   msg.textContent=`Η αυτόματη αξιολόγηση εντόπισε ${s.checked.length} από τα ${steps.length} βήματα${wrong?` και ${wrong} με λάθος`:''}. Έλεγξε τα κουτιά και πάτα «Αποτέλεσμα».`+(r.explanation?' '+r.explanation:'');
  }catch(err){msg.textContent=err.message||'Ο έλεγχος δεν ολοκληρώθηκε.';btn.disabled=false}
 });
}
function result(){
 const s=state,steps=s.scenario.steps,v=verdict(s.checked.length,steps.length);
 if(!s.saved){try{const h=JSON.parse(localStorage.getItem(HIST)||'[]');h.push({type:'practical',date:s.endedAt,passed:v.passed,covered:v.covered,total:v.total});localStorage.setItem(HIST,JSON.stringify(h.slice(-50)))}catch{}s.saved=true;save(s);(window.__ekabLearnQ||=[]).push({e:'practical_finish',p:{scenario:String(s.scenario.id||s.scenario.title||'').slice(0,90),covered:v.covered,total:v.total,passed:v.passed?1:0}})}
 const missed=steps.filter((_,i)=>!s.checked.includes(i));
 root.innerHTML=`<div class="sim-card sim-score"><b class="sim-grade">${v.covered}<small>/${v.total}</small></b><span>${v.passed?'Επιτυχών':'Αποτυχών'} · κάλυψες ${v.covered} από τα ${v.total} βήματα</span></div>
 <div class="sim-actions"><button type="button" class="sim-2" id="simRegrade">Διόρθωση φύλλου</button><button type="button" class="sim-2" id="simShare">Κοινοποίηση</button><button type="button" class="sim-1" id="simNew">Νέα εξέταση</button></div>
 ${missed.length?`<div class="sim-card sim-q sim-miss"><p class="sim-qt">Τι έλειπε</p><ul class="sim-missed">${missed.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>
 <a class="sim-link" href="${esc(s.scenario.href)}">Δες το σενάριο με βίντεο</a></div>`:''}
 <div class="sim-card sim-q"><p class="sim-lbl">Η απάντησή σου</p><p class="sim-ans">${esc(s.answer||'Χωρίς απάντηση')}</p></div>`;
 shareButton($('#simShare'),`Κάλυψα ${v.covered} από τα ${v.total} βήματα στην προσομοίωση πρακτικής ΕΟΠΠΕΠ στο ΕΚΑΒ Σπουδή.`);
 $('#simNew').onclick=()=>{state=null;try{localStorage.removeItem(KEY)}catch{}setup()};
 $('#simRegrade').onclick=()=>{s.graded=false;s.saved=false;try{const h=JSON.parse(localStorage.getItem(HIST)||'[]');h.pop();localStorage.setItem(HIST,JSON.stringify(h))}catch{}save(s);sheet()};
}
export function start(){
 $('#simTitle').textContent='Προσομοίωση πρακτικής εξέτασης ΕΟΠΠΕΠ';
 document.title='Προσομοίωση πρακτικής εξέτασης ΕΟΠΠΕΠ — ΕΚΑΒ Σπουδή';
 const info=document.querySelector('p.sim-info');
 if(info)info.textContent='Όπως στην πρακτική εξέταση ΕΟΠΠΕΠ: περιγράφεις γραπτά τη σειρά των ενεργειών σου σε ένα σενάριο, σε 2 ώρες. Στην πραγματική εξέταση κρίνουν τρεις εξεταστές και περνάς με δύο «Επιτυχών». Εδώ ελέγχεις μόνος σου την απάντηση με το φύλλο βαθμολόγησης, που βγαίνει από τα 6 επίσημα σενάρια.';
 if(state?.done)sheet();else if(state&&remaining(state.startedAt,MINUTES)===0)finish();else setup();
}

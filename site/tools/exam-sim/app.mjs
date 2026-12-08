/* Exam simulation page (exam-sim.html?type=eoppep|saek). Real exam format: all topics at once,
   move freely between them, change answers until «Παράδοση» or until time runs out.
   Answers, grade and AI feedback appear only at the end. Answers are kept on this device. */
import {FORMATS,drawEoppep,drawSaek,grade,remaining,clock} from './core.mjs';
import {shareButton} from './share.mjs?v=1';
const $=s=>document.querySelector(s);
const type=new URLSearchParams(location.search).get('type')==='saek'?'saek':'eoppep';
const F=FORMATS[type],KEY='ekab.examsim.'+type+'.v1',HIST='ekab.examsim.history.v1';
const load=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch{return null}};
const save=s=>{try{localStorage.setItem(KEY,JSON.stringify(s))}catch{}};
const esc=t=>String(t??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let state=load(),timer=null,semester='';
const root=$('#sim');
const LABEL={correct:'Σωστή',partial:'Μερικώς σωστή',incorrect:'Λάθος',uncertain:'Χωρίς βαθμό'};

async function bank(){
 const url=type==='eoppep'?'official_questions.json':'saek-exams-bank.json';
 const d=await (await fetch(url,{cache:'force-cache'})).json();return type==='eoppep'?d:d.items;
}
function seg(){
 const sems=['','Α','Β','Γ','Δ'];
 return '<div class="sim-seg" role="radiogroup" aria-label="Εξάμηνο">'+sems.map(v=>
  `<button type="button" role="radio" data-sem="${v}" aria-checked="${v===semester}">${v||'Όλα'}</button>`).join('')+'</div>';
}
function setup(){
 clearInterval(timer);
 const total=type==='eoppep'?F.groups.A+F.groups.B:F.count;
 root.innerHTML=`<div class="sim-card">
  ${type==='saek'?`<div class="sim-row"><span>Εξάμηνο</span>${seg()}</div>`:''}
  <div class="sim-row"><span>Θέματα</span><b>${total}${type==='eoppep'?' · 3 γενικά, 7 ειδικά':''}</b></div>
  <div class="sim-row"><span>Χρόνος</span><b>${F.minutes/60} ώρες</b></div>
  <div class="sim-row"><span>Βαθμός</span><b>1–20 · βάση ${F.pass}</b></div>
 </div>
 <div class="sim-actions">${state&&!state.done?'<button type="button" class="sim-2" id="simResume">Συνέχεια</button>':''}<button type="button" class="sim-1" id="simStart">Έναρξη</button></div>`;
 root.querySelector('.sim-seg')?.addEventListener('click',e=>{const b=e.target.closest('[data-sem]');if(!b)return;semester=b.dataset.sem;
  for(const x of root.querySelectorAll('[data-sem]'))x.setAttribute('aria-checked',String(x===b))});
 $('#simResume')?.addEventListener('click',exam);
 $('#simStart').onclick=async()=>{
  if(state&&!state.done&&!confirm('Να ξεκινήσει νέα εξέταση; Η τρέχουσα θα χαθεί.'))return;
  const b=await bank();
  const topics=type==='eoppep'?drawEoppep(b):drawSaek(b,semester);
  state={type,startedAt:Date.now(),topics,answers:topics.map(()=>''),at:0,done:false};save(state);exam();
 };
}
function exam(){
 const s=state;
 root.innerHTML=`<div class="sim-top"><span id="simCount"></span><span class="sim-time" id="simTime" role="timer" aria-live="off"></span></div>
 <div class="sim-card sim-q"><p class="sim-qt" id="simQ"></p>
 <label class="sim-sr" for="simA">Απάντηση</label><textarea id="simA" rows="9" placeholder="Γράψε την απάντησή σου"></textarea></div>
 <nav class="sim-nums" id="simNums" aria-label="Θέματα"></nav>
 <div class="sim-actions"><button type="button" class="sim-2" id="simPrev">Προηγούμενο</button><button type="button" class="sim-2" id="simNext">Επόμενο</button><button type="button" class="sim-1" id="simEnd">Παράδοση</button></div>`;
 const area=$('#simA');
 const show=()=>{
  $('#simCount').textContent='Θέμα '+(s.at+1)+' από '+s.topics.length;
  $('#simQ').textContent=s.topics[s.at].question;area.value=s.answers[s.at]||'';
  $('#simNums').innerHTML=s.topics.map((_,i)=>`<button type="button" data-i="${i}" aria-label="Θέμα ${i+1}${s.answers[i].trim()?', απαντημένο':''}"${i===s.at?' aria-current="true"':''} class="${s.answers[i].trim()?'done':''}">${i+1}</button>`).join('');
  $('#simPrev').disabled=s.at===0;$('#simNext').disabled=s.at===s.topics.length-1;
 };
 area.addEventListener('input',()=>{s.answers[s.at]=area.value;save(s);$('#simNums').children[s.at]?.classList.toggle('done',!!area.value.trim())});
 $('#simNums').addEventListener('click',e=>{const b=e.target.closest('button');if(b){s.at=+b.dataset.i;save(s);show();area.focus()}});
 $('#simPrev').onclick=()=>{s.at--;save(s);show()};$('#simNext').onclick=()=>{s.at++;save(s);show()};
 $('#simEnd').onclick=()=>{const empty=s.answers.filter(a=>!a.trim()).length;if(empty&&!confirm('Έχεις '+empty+' θέματα χωρίς απάντηση. Παράδοση;'))return;finish()};
 const tick=()=>{const left=remaining(s.startedAt,F.minutes);$('#simTime').textContent=clock(left);if(!left)finish()};
 clearInterval(timer);timer=setInterval(tick,1000);tick();show();
}
async function finish(){
 clearInterval(timer);const s=state;s.done=true;s.endedAt=s.endedAt||Date.now();save(s);
 root.innerHTML='<div class="sim-card"><p class="sim-wait" role="status">Αξιολόγηση απαντήσεων…</p></div>';
 const items=s.topics.map((t,i)=>({section:t.section,questionId:t.id,answer:(s.answers[i]||'').trim()})).filter(x=>x.answer.length>=3);
 const results=[];
 try{
  const ai=window.EkabAIGrade;if(!ai?.evaluateBatch)throw new Error('unavailable');
  for(let i=0;i<items.length;i+=12)results.push(...await ai.evaluateBatch(items.slice(i,i+12)));
  s.results=Object.fromEntries(items.map((x,i)=>[x.questionId,results[i]]));
  if(Object.values(s.results).some(r=>r&&r.code==='all_ai_limits'))s.error='busy';
 }catch(err){s.error=err.message||'failed'}
 save(s);result();
}
function result(){
 const s=state,res=s.results||{};
 const verdicts=s.topics.map(t=>res[t.id]?.ok?res[t.id].verdict:'incorrect');
 const graded=s.topics.filter(t=>res[t.id]?.ok).length,answered=s.answers.filter(a=>a.trim().length>=3).length;
 const complete=answered>0&&graded===answered,g=grade(verdicts,s.topics.length);
 if(complete&&!s.saved){try{const h=JSON.parse(localStorage.getItem(HIST)||'[]');h.push({type:s.type,date:s.endedAt,grade:g.grade});localStorage.setItem(HIST,JSON.stringify(h.slice(-50)))}catch{}s.saved=true;save(s);
  (window.__ekabLearnQ||=[]).push({e:'exam_finish',p:{exam_type:s.type,grade:g.grade,passed:g.passed?1:0}});
  s.topics.forEach((t,i)=>(window.__ekabLearnQ||=[]).push({e:'question_result',p:{q_id:String(t.id),verdict:(s.answers[i]||'').trim()?verdicts[i]:'unanswered',source:'exam_sim'}}))}
 const why=s.error==='login'?'Συνδέσου στον λογαριασμό σου για να βαθμολογηθούν οι απαντήσεις. Είναι αποθηκευμένες.'
  :s.error==='subscription'?'Τελείωσαν οι δωρεάν αξιολογήσεις AI για σήμερα. Οι απαντήσεις είναι αποθηκευμένες.'
  :s.error?'Η αξιολόγηση δεν ολοκληρώθηκε. Οι απαντήσεις είναι αποθηκευμένες· πάτα «Βαθμολόγηση ξανά».':'';
 root.innerHTML=`<div class="sim-card sim-score">${complete?`<b class="sim-grade">${g.grade}<small>/20</small></b><span>${g.passed?'Πέρασες':'Δεν πέρασες'} · βάση ${F.pass}</span>`:`<span>${why||'Δεν απάντησες σε κανένα θέμα.'}</span>`}</div>
 <div class="sim-actions">${!complete&&answered?'<button type="button" class="sim-2" id="simRetry">Βαθμολόγηση ξανά</button>':''}${complete?'<button type="button" class="sim-2" id="simShare">Κοινοποίηση</button>':''}<button type="button" class="sim-1" id="simNew">Νέα εξέταση</button></div>
 <ol class="sim-review">${s.topics.map((t,i)=>{const r=res[t.id],none=!(s.answers[i]||'').trim(),v=none?'none':r?.ok&&r.verdict!=='uncertain'?r.verdict:'';return `<li class="sim-card"${v?` data-v="${v}"`:''}><p class="sim-qt">${i+1}. ${esc(t.question)}</p>
  <p class="sim-lbl">Η απάντησή σου${none?' · <b>Χωρίς απάντηση · Λάθος</b>':r?.ok?' · <b>'+LABEL[r.verdict]+'</b>':''}</p>${none?'':`<p class="sim-ans">${esc(s.answers[i])}</p>`}
  ${r?.ok?`<div class="sim-ai" data-ai="${i}"></div>`:''}
  <details class="sim-ref"><summary>Σωστή απάντηση</summary><p>${esc(t.answer)}</p></details></li>`}).join('')}</ol>`;
 s.topics.forEach((t,i)=>{const box=root.querySelector(`[data-ai="${i}"]`);if(box&&window.EkabAIGrade?.render)try{window.EkabAIGrade.render(box,res[t.id])}catch{}});
 if(complete)shareButton($('#simShare'),`Πήρα ${g.grade}/20 στην προσομοίωση εξέτασης ${type==='saek'?'ΣΑΕΚ':'ΕΟΠΠΕΠ'} στο ΕΚΑΒ Σπουδή.`);
 $('#simNew').onclick=()=>{state=null;try{localStorage.removeItem(KEY)}catch{}setup()};
 $('#simRetry')?.addEventListener('click',()=>{delete s.error;finish()});
}
// The practical exam has its own flow (practical.mjs).
if(new URLSearchParams(location.search).get('type')==='practical')import('./practical.mjs?v=5').then(m=>m.start());
else{
 document.querySelector('#simTitle').textContent='Προσομοίωση εξέτασης '+F.label;
 document.title='Προσομοίωση εξέτασης '+F.label+' — ΕΚΑΒ Σπουδή';
 // A finished exam opens on its results; an exam in progress continues (its time keeps running).
 if(state?.done)result();else if(state&&remaining(state.startedAt,F.minutes)===0)finish();else setup();
}

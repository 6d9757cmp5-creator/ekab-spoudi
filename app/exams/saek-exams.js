/* ΕΚΑΒ Σπουδή — SAEK adaptive exams. Dedicated local store; original lessons untouched. */
// Site paths, resolved against this script rather than the page that loads it.
const BASE_SAEK_EXAMS=new URL('../../',document.currentScript?.src||location.href);
(function(){
'use strict';
const E=window.EkabSaekExamEngine,KEY='ekab.saek.exams.v1';
const $=id=>document.getElementById(id);
const state=(()=>{try{const saved=JSON.parse(localStorage.getItem(KEY)||'{}');return{history:saved.history&&typeof saved.history==='object'&&!Array.isArray(saved.history)?saved.history:{},runs:Array.isArray(saved.runs)?saved.runs.slice(-30):[],active:saved.active&&typeof saved.active==='object'?saved.active:null,lastReview:saved.lastReview&&Array.isArray(saved.lastReview.steps)?saved.lastReview:null};}catch{return{history:{},runs:[],active:null}}})();
let bank=[],byId=new Map(),requestPending=false;
const help=$('examStorageStatus');
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));help.textContent='Η πρόοδος εξετάσεων αποθηκεύτηκε.';}catch{help.textContent='Δεν ήταν δυνατή η αποθήκευση προόδου στη συσκευή.';}}
function scope(semester,courseId){return E.scoped(bank,semester,courseId);}
function coursesMenu(){
 const semester=$('examSemester').value,select=$('examCourse'),previous=select.value;
 const courses=[...new Map(bank.filter(q=>semester==='all'||q.semester===semester).map(q=>[q.courseId,q.course])).entries()].sort((a,b)=>a[0].localeCompare(b[0]));
 select.replaceChildren();const all=document.createElement('option');all.value='all';all.textContent='Όλα τα μαθήματα';select.append(all);
 for(const [id,title] of courses){const opt=document.createElement('option');opt.value=id;opt.textContent=title;select.append(opt)}
 select.value=courses.some(x=>x[0]===previous)?previous:'all';
 updateSetup();
}
const TYPE_HELP={mixed:'7 στις 10 πολλαπλής επιλογής και 3 ανάπτυξης. Κάθε ερώτηση εμφανίζεται μία φορά, σε μία μορφή.',mcq:'Διαλέγεις μία από 4 απαντήσεις και βλέπεις αμέσως αν είναι σωστή.',written:'Γράφεις την απάντηση με δικά σου λόγια και μετά τη συγκρίνεις με την ενδεικτική ή ζητάς αξιολόγηση με AI.'};
const MODE_HELP={adaptive:'Εκτιμά την ικανότητά σου μετά από κάθε απάντηση και διαλέγει ερωτήσεις που βρίσκεις σωστά περίπου 7 στις 10, μαζί με όσες αρχίζεις να ξεχνάς.','1':'Κυρίως βασικές ερωτήσεις: ορισμοί και βασικές έννοιες.','2':'Κυρίως μεσαίες: εφαρμογή της γνώσης σε απλές καταστάσεις.','3':'Κυρίως προχωρημένες: σύνθεση, προτεραιότητες και σενάρια.'};
function helpTexts(){$('examTypeHelp').textContent=TYPE_HELP[$('examType').value]||'';$('examModeHelp').textContent=MODE_HELP[$('examMode').value]||''}
function updateSetup(){
 helpTexts();
 const qs=scope($('examSemester').value,$('examCourse').value),stats=E.getLevel(state.history,qs);
 const estimate=stats.total<8?'Το επίπεδό σου εκτιμάται μετά από 8 απαντήσεις (απομένουν '+(8-stats.total)+').':'Το επίπεδό σου: '+stats.label+(stats.theta!==undefined?' · ικανότητα θ '+(stats.theta>=0?'+':'−')+Math.abs(stats.theta).toFixed(2)+' ± '+stats.se.toFixed(2)+' · αναμενόμενη επιτυχία '+Math.round(stats.expected*100)+'%':'')+' · '+stats.total+' απαντήσεις.';
 $('examLevel').textContent=estimate;
 $('examPoolInfo').textContent=qs.length+' ερωτήσεις διαθέσιμες'+(qs.length<Number($('examCount').value)?' · το τεστ θα έχει '+qs.length:'');
 $('examStart').disabled=qs.length===0||requestPending;
 const lastBtn=$('examLast');if(lastBtn)lastBtn.hidden=!state.lastReview?.steps?.length;
 $('examResume').hidden=!state.active||!Array.isArray(state.active.steps)||!state.active.steps.length;
}
function openView(name){
 for(const id of ['examSetup','examLive','examResults'])$(id).hidden=id!==name;
 window.scrollTo({top:0,behavior:'instant'});
}
function makeStep(){
 const a=state.active,qs=scope(a.semester,a.courseId),used=new Set(a.steps.map(s=>s.id));
 const target=a.mode==='adaptive'?null:Number(a.mode); // adaptive: the model chooses freely around the 70% target
 const q=E.choose(qs,used,state.history,target);
 if(!q)return false;
 const n=a.steps.length,type=a.type||'written';
 if(type==='mixed'&&!Array.isArray(a.pattern)){const p=[];for(let i=0;i<a.total;i++)p.push(i%10<7?'mcq':'written');for(let i=p.length-1;i>0;i--){const k=Math.floor(Math.random()*(i+1));[p[i],p[k]]=[p[k],p[i]]}a.pattern=p}
 const form=type==='mcq'?'mcq':type==='written'?'written':(a.pattern[n]||'mcq');
 const useMcq=form==='mcq'&&hasMcq(q);
 const step={id:q.id,draft:'',grade:null,method:null,revealed:false,feedback:null,levelAtSelection:target,form:useMcq?'mcq':'written'};
 if(useMcq)step.options=mcqOptions(q);
 a.steps.push(step);
 return true;
}
// Multiple choice: the correct answer plus three plausible wrong options on the SAME topic, written for each
// question and checked against its chapter (saek-exams-mcq.json). A question without them is asked as written.
let MCQ={};
fetch(new URL('saek-exams-mcq.json',BASE_SAEK_EXAMS),{cache:'no-cache'}).then(r=>r.ok?r.json():{}).then(d=>{MCQ=d&&typeof d==='object'?d:{}}).catch(()=>{});
const hasMcq=q=>Array.isArray(MCQ[q.id])&&MCQ[q.id].length===3;
function mcqOptions(q){
 const all=[{text:q.answer,right:true},...MCQ[q.id].map(text=>({text,right:false}))];
 for(let i=all.length-1;i>0;i--){const k=Math.floor(Math.random()*(i+1));[all[i],all[k]]=[all[k],all[i]]}
 return all;
}
function answerOption(i){
 const step=current();if(!step||step.grade||requestPending)return;
 step.choice=i;recordGrade(step.options[i]?.right?'correct':'incorrect','choice');
}
function start(){
 if(requestPending)return;
 const semester=$('examSemester').value,courseId=$('examCourse').value,available=scope(semester,courseId);
 if(!available.length)return;
 if(state.active&&state.active.steps?.length&&!confirm('Υπάρχει ανολοκλήρωτη εξέταση. Να αντικατασταθεί μόνο η τρέχουσα εξέταση; Η προηγούμενη ιστορία επιδόσεων διατηρείται.'))return;
 state.active={id:'exam-'+Date.now()+'-'+Math.random().toString(36).slice(2,9),startedAt:Date.now(),semester,courseId,mode:$('examMode').value,type:$('examType').value,total:Math.min(Number($('examCount').value),available.length),steps:[],index:0};
 makeStep();save();openView('examLive');renderQuestion();
}
function validSession(){
 const a=state.active;
 if(!a||!Array.isArray(a.steps)||!a.steps.length||!Number.isInteger(a.index))return false;
 if(!Number.isInteger(a.total)||a.total<1||a.total>30||a.index<0||a.index>=a.steps.length)return false;
 return a.steps.every(s=>byId.has(s.id));
}
function current(){return state.active?.steps[state.active.index]}
function renderQuestion(){
 if(!validSession()){state.active=null;save();updateSetup();openView('examSetup');return}
 const a=state.active,step=current(),q=byId.get(step.id);
 const graded=a.steps.filter(s=>s.grade).length;
 $('examLiveTitle').textContent=a.mode==='adaptive'?'Προσαρμοστική εξέταση ΣΑΕΚ':'Εξέταση · '+E.levels[Number(a.mode)];
 $('examProgressText').textContent='Ερώτηση '+(a.index+1)+' από '+a.total+' · '+graded+' αξιολογημένες';
 $('examProgressBar').style.width=(100*(a.index+1)/a.total)+'%';
 $('examScopeLabel').textContent=q.semester+'΄ εξάμηνο · '+q.course;
 {const pc=E.chance?E.chance(q,state.history,scope(a.semester,a.courseId)):null;$('examDifficultyLabel').textContent='Επίπεδο ερώτησης: '+E.levels[q.difficulty]+(pc===null?'':' · εκτίμηση σωστής απάντησης '+Math.round(pc*100)+'%');}
 $('examQuestion').textContent=q.question;
 const mcq=step.form==='mcq'&&Array.isArray(step.options)&&typeof step.options[0]==='object';
 $('examWritten').hidden=mcq;$('examOptions').hidden=!mcq;
 if(mcq){const box=$('examOptions');box.replaceChildren();
  step.options.forEach((o,i)=>{const btn=document.createElement('button');btn.type='button';btn.className='exam-option';btn.textContent=o.text;
   if(step.grade){btn.disabled=true;if(o.right)btn.classList.add('correct');else if(i===step.choice)btn.classList.add('wrong')}
   btn.addEventListener('click',()=>answerOption(i));box.append(btn)});}
 $('examDraft').value=step.draft||'';$('examDraft').disabled=Boolean(step.grade||step.revealed||requestPending);
 $('examCheckAI').hidden=true;
 $('examCheckAI').disabled=requestPending||Boolean(step.revealed);
 $('examCheckAI').textContent=requestPending?'Γίνεται αξιολόγηση…':'Υποβολή αξιολόγησης';
 $('examReveal').hidden=Boolean(step.revealed)||Boolean(step.grade)||mcq;$('examReveal').disabled=requestPending;
 $('examReference').hidden=!step.revealed&&!step.grade;$('examReference').querySelector('strong').hidden=$('examReferenceText').hidden=mcq;
 $('examReferenceText').textContent=q.answer;
 $('examSourceLink').href=q.href;
 $('examManual').hidden=true;
 $('examGradeState').textContent=step.grade?'Καταχωρίστηκε: '+({correct:'Σωστή',partial:'Μερικώς σωστή',incorrect:'Για επανάληψη'}[step.grade]):step.revealed?'Η προσπάθεια ολοκληρώθηκε χωρίς βαθμολογία. Συνέχισε στην επόμενη ερώτηση.':'';
 const result=$('examAIResult');
 result.hidden=true;result.replaceChildren();
 if(step.feedback&&window.EkabAIGrade){window.EkabAIGrade.render(result,step.feedback);}
 $('examPrev').disabled=a.index===0||requestPending;
 $('examNext').disabled=a.index===a.total-1||requestPending;
 $('examNext').textContent=a.index+1===a.total-1?'Τελευταία ερώτηση':'Επόμενη ερώτηση';
 $('examFinish').disabled=requestPending;
 window.dispatchEvent(new CustomEvent('atla:saek-exam-question',{detail:{text:q.question,revealed:Boolean(step.grade||step.revealed),courseId:q.courseId}}));
}
function manualReveal(){
 if(requestPending)return;
 const step=current();if(!step||step.grade)return;
 step.revealed=true;save();renderQuestion();
}
function recordGrade(grade,method,feedback=null){
 if(!['correct','partial','incorrect'].includes(grade)||method==='self')return;
 const step=current();if(!step||step.grade)return;
 step.grade=grade;step.method=method;step.revealed=true;
 if(feedback)step.feedback=feedback;
 E.recordGrade(state.history,step.id,grade);
 (window.__ekabLearnQ||=[]).push({e:'question_result',p:{q_id:String(step.id),verdict:grade,source:'saek_test'}});
 save();renderQuestion();
}
async function gradeAI(){
 if(requestPending)return;
 const step=current(),a=state.active,ai=window.EkabAIGrade,status=$('examAIResult');
 if(!step||step.grade||step.revealed)return;
 const answer=$('examDraft').value.trim();step.draft=answer;save();
 if(answer.length<3){status.hidden=false;status.className='ai-grading-result ai-grading-unavailable';status.textContent='Γράψε πρώτα τη δική σου απάντηση.';return}
 if(!ai){status.hidden=false;status.className='ai-grading-result ai-grading-unavailable';status.textContent='Η υπηρεσία αξιολόγησης δεν είναι διαθέσιμη.';return}
 const sessionId=a.id,qid=step.id,atIndex=a.index;
 requestPending=true;$('examDraft').disabled=true;$('examReveal').disabled=true;$('examCheckAI').disabled=true;$('examCheckAI').textContent='Γίνεται αξιολόγηση…';
 status.hidden=false;status.className='ai-grading-result';status.textContent='Ελέγχεται το νόημα της απάντησης…';
 try{
  const result=await ai.evaluate({section:'saek',questionId:qid,answer});
  if(!state.active||state.active.id!==sessionId||state.active.index!==atIndex||current()?.id!==qid)return;
  // Do not credit an answer if the reference was shown while a request was pending.
  if(result.verdict!=='uncertain'&&!current().revealed&&!current().grade){
   recordGrade(result.verdict,'service',result);
  }else{
   // Uncertain is a completed, locked attempt with no numeric grade.
   current().feedback=result;current().revealed=true;save();renderQuestion();
  }
 }catch(err){
  if(state.active?.id!==sessionId||state.active.index!==atIndex||current()?.id!==qid)return;
  status.hidden=false;status.className='ai-grading-result ai-grading-unavailable';status.textContent=err.message||'Η αξιολόγηση δεν ολοκληρώθηκε. Η απάντησή σου έχει αποθηκευτεί.';
 }finally{
  requestPending=false;
  if(state.active?.id===sessionId&&state.active.index===atIndex){
   $('examCheckAI').disabled=Boolean(current()?.revealed||current()?.grade);
   $('examCheckAI').textContent='Υποβολή αξιολόγησης';
   $('examDraft').disabled=Boolean(current()?.revealed||current()?.grade);
   $('examReveal').disabled=Boolean(current()?.revealed||current()?.grade);
   $('examPrev').disabled=state.active.index===0;
   $('examNext').disabled=state.active.index===state.active.total-1;
   $('examFinish').disabled=false;
  }
 }
}
function next(direction){
 if(requestPending)return;
 const a=state.active;if(!a)return;
 const nextIndex=a.index+direction;
 if(nextIndex<0||nextIndex>=a.total)return;
 if(nextIndex===a.steps.length&&!makeStep())return;
 a.index=nextIndex;save();renderQuestion();
}
// Written answers of the test are graded together when it ends (one request for the whole test).
async function gradeWrittenAtEnd(){
 const a=state.active,ai=window.EkabAIGrade;
 for(const st of a.steps)if(st.form!=='mcq'&&!st.grade&&!st.revealed)st.draft=(st===current()?$('examDraft').value:st.draft||'').trim();
 const todo=a.steps.filter(s=>s.form!=='mcq'&&!s.grade&&!s.revealed&&(s.draft||'').length>=3);
 if(!todo.length||!ai?.evaluateBatch)return {queued:0};
 requestPending=true;$('examFinish').disabled=true;$('examFinish').textContent='Αξιολόγηση απαντήσεων…';
 try{
  const results=await ai.evaluateBatch(todo.map(st=>({section:'saek',questionId:st.id,answer:st.draft})));
  let busy=[];
  results.forEach((r,i)=>{const st=todo[i];if(r&&r.ok&&['correct','partial','incorrect'].includes(r.verdict)){st.grade=r.verdict;st.method='service';st.revealed=true;st.feedback=r;E.recordGrade(state.history,st.id,r.verdict)}else if(r&&r.code==='all_ai_limits')busy.push(st)});
  if(busy.length){ai.queue.add({id:a.id,section:'saek',items:busy.map(st=>({section:'saek',questionId:st.id,answer:st.draft}))});return {queued:busy.length}}
  return {queued:0};
 }catch(err){
  ai.queue.add({id:a.id,section:'saek',items:todo.map(st=>({section:'saek',questionId:st.id,answer:st.draft}))});
  return {queued:todo.length,reason:err.message};
 }finally{requestPending=false;$('examFinish').disabled=false;$('examFinish').textContent='Ολοκλήρωση';}
}
// Answers left in the queue are graded as soon as an AI is free (on the next visit of this page).
async function drainQueue(){
 const ai=window.EkabAIGrade;if(!ai?.queue||!ai.evaluateBatch)return;
 for(const job of ai.queue.all().filter(j=>j.section==='saek')){
  try{const results=await ai.evaluateBatch(job.items);let all=true;
   results.forEach((r,i)=>{if(r&&r.ok&&['correct','partial','incorrect'].includes(r.verdict)){E.recordGrade(state.history,job.items[i].questionId,r.verdict);const lr=state.lastReview?.id===job.id&&state.lastReview.steps.find(x=>x.id===job.items[i].questionId);if(lr){lr.grade=r.verdict;lr.feedback=r;lr.method='service'}const run=state.runs.find(x=>x.examId===job.id);if(run){run[r.verdict]=(run[r.verdict]||0)+1;run.answered=(run.answered||0)+1;run.pending=Math.max(0,(run.pending||0)-1)}}else all=false});
   if(all){ai.queue.remove(job.id);save();updateSetup();const n=$('examStorageStatus');if(n)n.textContent='Αξιολογήθηκαν οι απαντήσεις που περίμεναν στην ουρά.'}
  }catch{break}
 }
}
// After the test: every question with what you answered, the right answer and the explanation (AI feedback
// for written answers); questions still waiting for AI say so.
const VERDICT={correct:'Σωστή',partial:'Μερικώς σωστή',incorrect:'Λάθος'};
function reviewList(a){
 const host=$('examReview');if(!host)return;host.replaceChildren();
 a.steps.forEach((st,i)=>{const q=byId.get(st.id);if(!q)return;
  const d=document.createElement('details');d.className='exam-review-item'+(st.grade?' is-'+st.grade:'');
  const sum=document.createElement('summary');
  const t=document.createElement('span');t.className='exam-review-q';t.textContent=(i+1)+'. '+q.question;
  const v=document.createElement('span');v.className='exam-review-v';
  v.textContent=st.grade?VERDICT[st.grade]:(st.form!=='mcq'&&(st.draft||'').trim().length>=3&&!st.revealed)?'Σε αναμονή':st.revealed?'Αυτοαξιολόγηση':'Χωρίς απάντηση';
  sum.append(t,v);d.append(sum);
  const body=document.createElement('div');body.className='exam-review-body';
  const line=(label,text)=>{if(!text)return;const p=document.createElement('p');const b=document.createElement('strong');b.textContent=label+': ';p.append(b,document.createTextNode(text));body.append(p)};
  if(st.form==='mcq'&&Array.isArray(st.options)){line('Η επιλογή σου',st.options[st.choice]?.text||'—');}
  else line('Η απάντησή σου',(st.draft||'').trim()||'—');
  line('Σωστή απάντηση',q.answer);
  if(st.feedback&&window.EkabAIGrade?.render){const box=document.createElement('div');box.className='ai-grading-result';window.EkabAIGrade.render(box,st.feedback);body.append(box)}
  const link=document.createElement('a');link.href=q.href;link.textContent='Άνοιγμα κεφαλαίου: '+q.chapterTitle;body.append(link);
  d.append(body);host.append(d)});
}
// Results graded from another page (the bell's background grading) are applied here.
function applyDone(){
 let done={};try{done=JSON.parse(localStorage.getItem('ekab.ai.done.v1')||'{}')||{}}catch{}
 let changed=false;
 for(const [id,job] of Object.entries(done)){if(job.section!=='saek')continue;
  job.results.forEach((r,i)=>{if(!r?.ok)return;const qid=job.items[i].questionId;E.recordGrade(state.history,qid,r.verdict);
   const lr=state.lastReview?.id===id&&state.lastReview.steps.find(x=>x.id===qid);if(lr){lr.grade=r.verdict;lr.feedback=r;lr.method='service'}
   const run=state.runs.find(x=>x.examId===id);if(run){run[r.verdict]=(run[r.verdict]||0)+1;run.answered=(run.answered||0)+1;run.pending=Math.max(0,(run.pending||0)-1)}});
  delete done[id];changed=true}
 if(changed){try{localStorage.setItem('ekab.ai.done.v1',JSON.stringify(done))}catch{}save();updateSetup()}
}
async function finalize(){
 if(requestPending||!validSession())return;
 const graded=await gradeWrittenAtEnd();
 const a=state.active,done=a.steps.filter(s=>s.grade);
 if(done.length+(graded.queued||0)<a.total&&!confirm('Έχεις αξιολογήσει '+done.length+' από '+a.total+' ερωτήσεις. Θέλεις να ολοκληρώσεις τώρα;'))return;
 const run={examId:a.id,pending:graded.queued||0,date:Date.now(),semester:a.semester,courseId:a.courseId,count:a.total,answered:done.length,correct:done.filter(s=>s.grade==='correct').length,partial:done.filter(s=>s.grade==='partial').length,incorrect:done.filter(s=>s.grade==='incorrect').length,items:a.steps.filter(s=>s.grade==='partial'||s.grade==='incorrect').map(s=>s.id).slice(0,30)};
 state.runs.push(run);state.runs=state.runs.slice(-30);
 state.active=null;save();window.dispatchEvent(new Event('ekab:progress-changed'));
 $('examResultsStats').replaceChildren();
 const figures=[['Ερωτήσεις',run.count],['Αξιολογήθηκαν',run.answered],['Σωστές',run.correct],['Μερικώς σωστές',run.partial],['Για επανάληψη',run.incorrect]];
 for(const [name,value] of figures){const node=document.createElement('div');const strong=document.createElement('strong');strong.textContent=String(value);const label=document.createElement('span');label.textContent=name;node.append(strong,label);$('examResultsStats').append(node)}
 const host=$('examWeakChapters');host.replaceChildren();
 if(!run.items.length){const p=document.createElement('p');p.textContent='Δεν σημειώθηκαν συγκεκριμένα θέματα για επανάληψη. Συνέχισε με νέα τυχαία εξέταση.';host.append(p)}
 else for(const id of run.items.slice(0,12)){const q=byId.get(id);if(!q)continue;const link=document.createElement('a');link.href=q.href;link.textContent=q.course+' · '+q.chapterTitle;host.append(link)}
 state.lastReview={id:a.id,steps:a.steps.map(st=>({...st}))};save();
 reviewList(a,graded);
 updateSetup();openView('examResults');
 const note=$('examResultsNote')||(()=>{const p=document.createElement('p');p.id='examResultsNote';p.className='b-opt-help';$('examResultsStats').after(p);return p})();
 note.textContent=graded.queued?(graded.reason==='login'?'Συνδέσου στον λογαριασμό σου για να αξιολογηθούν οι '+graded.queued+' απαντήσεις ανάπτυξης. Έμειναν σε αναμονή.':'Οι '+graded.queued+' απαντήσεις ανάπτυξης περιμένουν αξιολόγηση: θα γίνει αυτόματα μόλις ελευθερωθεί η υπηρεσία.'):'';
}
window.addEventListener('ekab:cloud-applied',()=>{
  try{
    const stored=JSON.parse(localStorage.getItem(KEY)||'{}');
    if(stored.history&&typeof stored.history==='object'&&!Array.isArray(stored.history)){
      state.history=stored.history;
      updateSetup();
    }
  }catch{}
});
function bind(){
 $('examSemester').addEventListener('change',coursesMenu);
 $('examCourse').addEventListener('change',updateSetup);
 $('examCount').addEventListener('change',updateSetup);
 $('examMode').addEventListener('change',updateSetup);
 $('examType').addEventListener('change',updateSetup);
 $('examStart').addEventListener('click',start);
 $('examLast')?.addEventListener('click',()=>{if(!state.lastReview)return;reviewList(state.lastReview);$('examResultsStats').replaceChildren();const n=$('examResultsNote');if(n)n.textContent='';openView('examResults')});
 $('examResume').addEventListener('click',()=>{if(!validSession()){state.active=null;save();updateSetup();return}openView('examLive');renderQuestion()});
 $('examLeave').addEventListener('click',()=>{if(requestPending)return;save();updateSetup();openView('examSetup')});
 $('examDraft').addEventListener('input',e=>{const st=current();if(st&&!st.grade&&!st.revealed&&!requestPending){st.draft=e.target.value.slice(0,3500);save()}});
 $('examReveal').addEventListener('click',manualReveal);
 $('examCheckAI').addEventListener('click',gradeAI);
 $('examMarkCorrect').addEventListener('click',()=>recordGrade('correct','self'));
 $('examMarkPartial').addEventListener('click',()=>recordGrade('partial','self'));
 $('examMarkWrong').addEventListener('click',()=>recordGrade('incorrect','self'));
 $('examPrev').addEventListener('click',()=>next(-1));
 $('examNext').addEventListener('click',()=>next(1));
 $('examFinish').addEventListener('click',finalize);
 $('examAgain').addEventListener('click',()=>{updateSetup();openView('examSetup')});
}
async function init(){
 bind();
 try{
  const response=await fetch(new URL('saek-exams-bank.json',BASE_SAEK_EXAMS),{cache:'no-cache'});
  if(!response.ok)throw Error('HTTP '+response.status);
  const data=await response.json();
  if(data?.version!==1||data.count!==247||!Array.isArray(data.items)||data.items.length!==247)throw Error('Μη έγκυρη τράπεζα');
  const idSet=new Set();
  for(const q of data.items){
   if(!/^saek-\d{2}-\d+$/.test(q.id)||idSet.has(q.id)||!q.question||!q.answer||!q.href||!['Α','Β','Γ','Δ'].includes(q.semester))throw Error('Ασυμφωνία ερωτήσεων');
   idSet.add(q.id);
  }
  bank=data.items;byId=new Map(bank.map(q=>[q.id,q]));
  coursesMenu();
  const requestedCourse=new URLSearchParams(location.search).get('course');
  const course=bank.find(q=>q.courseId===requestedCourse);
  if(course){$('examSemester').value=course.semester;coursesMenu();$('examCourse').value=course.courseId;}
  if(state.active&&!validSession()){state.active=null;save()}
  updateSetup();
  setTimeout(drainQueue,1500);addEventListener('online',drainQueue);
  applyDone();
  if(new URLSearchParams(location.search).get('review')==='last'&&state.lastReview){reviewList(state.lastReview);$('examResultsStats').replaceChildren();openView('examResults')}
 }catch(error){
  $('examPoolInfo').textContent='Η τράπεζα εξετάσεων δεν φορτώθηκε. Δοκίμασε ενημέρωση εφαρμογής ή έλεγχο σύνδεσης.';
  $('examStart').disabled=true;$('examResume').hidden=true;
 }
}
init();
})();

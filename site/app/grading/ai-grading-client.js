/* Shared, beginner-friendly AI feedback for EOPPEP, SAEK exams and seminars.
   The backend controls the reference; student content is always rendered as text, never HTML. */
(function(){
'use strict';
const SCRIPT=document.currentScript?.src||'';
const BASE=SCRIPT&&new URL(SCRIPT).pathname.includes('/app/grading/')?new URL('../../',SCRIPT).href:SCRIPT;
/* "Where to read it": the checked source already recorded for each question in the site's data,
   never a guess. EOPPEP: source of the official answer; SAEK self-test: its chapter; old written: its reference. */
const SOURCE_FILES={eoppep:'official_questions.json',saek:'saek-exams-bank.json',old_written:'old_type_written.json'};
const sourceCache={};
async function studySource(section,id){
 const file=SOURCE_FILES[section];if(!file||!id)return null;
 sourceCache[file]??=fetch(BASE?new URL(file,BASE).href:file).then(r=>r.ok?r.json():[]).catch(()=>[]);
 const data=await sourceCache[file];
 const list=Array.isArray(data)?data:(data.items||data.questions||Object.values(data||{}).find(Array.isArray)||[]);
 const q=list.find(x=>x&&String(x.id)===String(id));if(!q)return null;
 if(section==='saek'&&/^saek-course-\d+\.html#lesson-\d+$/.test(q.href||''))
  return {label:'ΣΑΕΚ · '+q.course+' · κεφάλαιο '+q.chapter+': '+q.chapterTitle,href:q.href,external:false};
 if(section==='eoppep'&&/^https:\/\//.test(q.sourceUrl||''))
  return {label:q.sourceLocation||q.sourceUrl,href:q.sourceUrl,external:true};
 if(section==='old_written'&&/^https:\/\//.test(q.answerUrl||''))
  return {label:q.answerReference||q.answerUrl,href:q.answerUrl,external:true};
 return null;
}
const checkedStatuses=new Set(['documented_source_check','educational_content_corrected_source_checked_2026_10_29']);
async function checkedSource(section,id){
 if(section!=='eoppep'||!id)return null;
 const file='eoppep-sos.json';
 sourceCache[file]??=fetch(BASE?new URL(file,BASE).href:file).then(r=>r.ok?r.json():null).catch(()=>null);
 const entry=(await sourceCache[file])?.items?.find(item=>item.id===id);
 if(!entry||!checkedStatuses.has(entry.auditStatus)||!/^https:\/\//.test(entry.sourceUrl||''))return null;
 const url=new URL(entry.sourceUrl);
 return { href:url.href, label:'Διασταυρωμένη εκπαιδευτική πηγή · '+url.hostname };
}
const withSource=async(input,result)=>{
 const section=input?.section,id=input?.questionId;
 const checked=await checkedSource(section,id).catch(()=>null);
 return {...result,studySource:checked??await studySource(section,id).catch(()=>null)};
};
const labels={correct:'Σωστή',partial:'Μερικώς σωστή',incorrect:'Χρειάζεται διόρθωση',uncertain:'Απαιτεί επανέλεγχο'};
const allowed=new Set(Object.keys(labels));
const AI_LIMIT_MESSAGE="Μικρό διάλειμμα από την αξιολόγηση. Οι διαθέσιμες αξιολογήσεις έχουν φτάσει προσωρινά στο όριό τους. Είναι μια καλή ευκαιρία να κάνεις μια επανάληψη στη θεωρία σου και να επιστρέψεις αργότερα για νέα προσπάθεια. Η απάντησή σου παραμένει αποθηκευμένη και δεν έχει βαθμολογηθεί.";
const SUBSCRIBE_MESSAGE='Τελείωσαν οι δωρεάν αξιολογήσεις με τεχνητή νοημοσύνη για σήμερα. Γίνε συνδρομητής για απεριόριστη αξιολόγηση ή συνέχισε αύριο.';
// Tells the page shell to offer the subscription (one place: subscription.html).
function subscriptionNeeded(){try{window.dispatchEvent(new CustomEvent('ekab:subscription-required'))}catch{}return new Error(SUBSCRIBE_MESSAGE)}
const STUDENT_LIMIT_MESSAGE="Μικρό διάλειμμα από την αξιολόγηση. Οι διαθέσιμες αξιολογήσεις έχουν φτάσει προσωρινά στο όριό τους. Είναι μια καλή ευκαιρία να κάνεις μια επανάληψη στη θεωρία σου και να επιστρέψεις αργότερα για νέα προσπάθεια. Η απάντησή σου παραμένει αποθηκευμένη και δεν έχει βαθμολογηθεί.";
function available(){return /^[a-zA-Z0-9._-]{3,64}$/.test(window.EkabAIConfig?.functionId||'')||
 /^https:\/\/[a-z0-9-]+\.[a-z0-9.-]+\.workers\.dev\/?$/.test(window.EkabAIConfig?.workerUrl||'')}
// Student level for adaptive grading (1 beginner → 3 advanced), from the last 40 AI grades on this device:
// fewer than 10 grades or under 60% correct = 1; at least 10 and 60% = 2; at least 25 and 80% = 3.
const GRADES='ekab.ai.grades.v1';
function studentLevel(){try{const g=JSON.parse(localStorage.getItem(GRADES)||'[]');if(!Array.isArray(g)||g.length<10)return 1;
 const score=g.reduce((n,v)=>n+(v==='correct'?1:v==='partial'?0.5:0),0)/g.length;return g.length>=25&&score>=0.8?3:score>=0.6?2:1}catch{return 1}}
function rememberGrade(verdict){if(!['correct','partial','incorrect'].includes(verdict))return;try{const g=JSON.parse(localStorage.getItem(GRADES)||'[]');const a=Array.isArray(g)?g:[];a.push(verdict);localStorage.setItem(GRADES,JSON.stringify(a.slice(-40)))}catch{}}
async function evaluate(input){
 if(!available())throw new Error('Η υπηρεσία αξιολόγησης δεν είναι διαθέσιμη αυτή τη στιγμή. Η απάντηση παραμένει χωρίς βαθμό.');
 if(navigator.onLine===false)throw new Error('Χρειάζεται σύνδεση στο διαδίκτυο για αξιολόγηση με τεχνητή νοημοσύνη.');
 const answer=typeof input?.answer==='string'?input.answer.trim():'';
 if(answer.length<3||answer.length>3500)throw new Error('Γράψε μια απάντηση από 3 έως 3500 χαρακτήρες.');
 let client;
 try{({client}=await import('./appwrite-client.js'));}catch{throw new Error('Δεν φορτώθηκε η υπηρεσία λογαριασμού. Δοκίμασε ενημέρωση.');}
 const workerUrl=window.EkabAIConfig.workerUrl;
 if(workerUrl){
  try{
  let jwt;
  try{
   const {Account}=await import('./vendor/appwrite-29.1.0/account.js');
   jwt=(await new Account(client).createJWT()).jwt;
  }catch{throw new Error('Συνδέσου στον λογαριασμό σου για ασφαλή αξιολόγηση με τεχνητή νοημοσύνη.');}
  let response;
  try{response=await fetch(workerUrl,{method:'POST',headers:{'Content-Type':'application/json','X-Appwrite-JWT':jwt},
   body:JSON.stringify({...input,answer,level:studentLevel()}),cache:'no-store'});}
  catch{throw new Error('Δεν ήταν δυνατή η σύνδεση με την υπηρεσία αξιολόγησης. Η απάντησή σου παραμένει στη συσκευή.');}
  let result;
  try{result=await response.json();}catch{throw new Error('Η υπηρεσία επέστρεψε μη αναγνωρίσιμη απάντηση.');}
  if(!response.ok||!allowed.has(result.verdict)){
   if(result.code==='all_ai_limits')throw new Error(AI_LIMIT_MESSAGE);
   if(result.code==='subscription_required'||response.status===402)throw subscriptionNeeded();
   if(result.code==='student_ai_limit'||response.status===429)throw new Error(STUDENT_LIMIT_MESSAGE);
   if(response.status===401||response.status===403)throw new Error('Συνδέσου στον λογαριασμό σου για ασφαλή αξιολόγηση με τεχνητή νοημοσύνη.');
   throw new Error(result.error||'Η αξιολόγηση δεν ολοκληρώθηκε. Η απάντηση παραμένει χωρίς βαθμολογία.');
  }
  if(result.criticalError&&result.verdict==='correct')result.verdict='uncertain';
  rememberGrade(result.verdict);
  return withSource(input,{...result,studentAnswer:answer});
  }catch(error){
   // Keep the existing Appwrite grader available if the new Worker is temporarily unavailable.
   if(error.message==='Συνδέσου στον λογαριασμό σου για ασφαλή αξιολόγηση με τεχνητή νοημοσύνη.'||error.message===STUDENT_LIMIT_MESSAGE||error.message===SUBSCRIBE_MESSAGE)throw error;
  }
 }
 const functionId=window.EkabAIConfig.functionId;
 const url=new URL(client.config.endpoint+'/functions/'+encodeURIComponent(functionId)+'/executions');
 const payload={body:JSON.stringify({...input,answer}),async:false,path:'/',method:'POST',headers:{'content-type':'application/json'}};
 let execution;
 try{execution=await client.call('POST',url,{'X-Appwrite-Project':client.config.project,'content-type':'application/json',accept:'application/json'},payload);}
 catch(e){
  if(e.code===401||e.code===403)throw new Error('Συνδέσου στον λογαριασμό σου για ασφαλή αξιολόγηση με τεχνητή νοημοσύνη.');
  if(e.code===429)throw new Error(STUDENT_LIMIT_MESSAGE);
  throw new Error('Δεν ήταν δυνατή η σύνδεση με την υπηρεσία αξιολόγησης. Η απάντησή σου παραμένει στη συσκευή.');
 }
 let result;
 try{result=JSON.parse(execution.responseBody||'{}');}catch{throw new Error('Η υπηρεσία επέστρεψε μη αναγνωρίσιμη απάντηση.');}
 if(execution.responseStatusCode!==200||execution.status!=='completed'||!allowed.has(result.verdict)){
  // Only explicit limit codes display the study-break message. Network,
  // provider failures, and invalid responses retain their own clear errors.
  if(result.code==='all_ai_limits')throw new Error(AI_LIMIT_MESSAGE);
  if(result.code==='student_ai_limit'||execution.responseStatusCode===429)throw new Error(STUDENT_LIMIT_MESSAGE);
  throw new Error(result.error||'Η αξιολόγηση δεν ολοκληρώθηκε. Η απάντηση παραμένει χωρίς βαθμολογία.');
 }
 if(result.criticalError&&result.verdict==='correct')result.verdict='uncertain';
 // Only appended in the browser. The server does not receive any extra personal history.
 return withSource(input,{...result,studentAnswer:answer});
}
function render(container,result){
 if(!container||!result)return;
 container.replaceChildren();container.hidden=false;
 const verdict=allowed.has(result.verdict)?result.verdict:'uncertain';
 container.className='ai-grading-result ai-grading-'+verdict;
 const title=document.createElement('strong');title.className='ai-grading-title';
 title.textContent='Αποτέλεσμα αξιολόγησης: '+(verdict==='uncertain'?'Χωρίς βαθμολογία':labels[verdict]);
 container.append(title);
 if(verdict==='correct'&&Array.isArray(result.toPerfect)&&result.toPerfect.length){const p=document.createElement('p');p.className='ai-grading-perfect';p.textContent='Σωστή για το επίπεδό σου. Για πλήρη απάντηση πρόσθεσε: '+result.toPerfect.join(' · ');container.append(p)}
 const section=(heading,body,css='')=>{
  if(typeof body!=='string'||!body.trim())return;
  const block=document.createElement('section');block.className='ai-grading-section'+(css?' '+css:'');
  const name=document.createElement('strong');name.className='ai-grading-heading';name.textContent=heading;
  const para=document.createElement('p');para.textContent=body.trim();
  block.append(name,para);container.append(block);
 };
 section('Η απάντησή σου',result.studentAnswer,'ai-grading-student');
 // Prefer the reviewed, server-controlled educational reference when available.
 const correct=result.referenceAnswer||result.modelAnswer;
 section('Σωστή απάντηση',correct,'ai-grading-reference');
 section('Γιατί',result.explanation,'ai-grading-why');
 // Show the actual concepts recognised and the essential omissions, not grammar notes.
 const points=(heading,items,css)=>{
  if(!Array.isArray(items)||!items.length)return;
  const clean=items.filter(item=>typeof item==='string'&&item.trim()).slice(0,5);
  if(!clean.length)return;
  const block=document.createElement('section');block.className='ai-grading-section '+css;
  const name=document.createElement('strong');name.className='ai-grading-heading';name.textContent=heading;
  const list=document.createElement('ul');
  for(const item of clean){const li=document.createElement('li');li.textContent=item;list.append(li);}
  block.append(name,list);container.append(block);
 };
 points('Τι είπες σωστά',result.correctPoints,'ai-grading-matched');
 points('Τι χρειάζεται συμπλήρωση ή διόρθωση',result.missingPoints,'ai-grading-missing');
 const takeaway=typeof result.takeaway==='string'&&result.takeaway.trim()?result.takeaway:
   Array.isArray(result.missingPoints)&&result.missingPoints.length?result.missingPoints[0]:'';
 // The takeaway only appears if it adds information, avoiding repeated paragraphs.
 if(takeaway&&takeaway.trim()!==correct?.trim()&&takeaway.trim()!==result.explanation?.trim())
  section('Τι να θυμάσαι',takeaway,'ai-grading-takeaway');
 const src=result.studySource;
 // External sources never appear in the feedback itself: they go to the page's closing
 // «Πηγές και τεκμηρίωση» fold. Only an in-app SAEK chapter is shown, as where to study.
 if(src&&typeof src.href==='string'&&/^https:\/\//.test(src.href)){
  try{window.EkabSourcesFold?.([{label:String(src.label||src.href),href:src.href}],'Πηγές αξιολογήσεων')}catch{}
 }
 else if(src&&typeof src.href==='string'&&/^saek-course-\d+\.html#lesson-\d+$/.test(src.href)){
  const block=document.createElement('section');block.className='ai-grading-section ai-grading-source';
  const name=document.createElement('strong');name.className='ai-grading-heading';name.textContent='Πού να το διαβάσεις';
  const link=document.createElement('a');link.href=src.href;link.textContent=String(src.label||src.href);
  if(src.external){link.target='_blank';link.rel='noopener';link.append(' (εξωτερική πηγή)');}
  const para=document.createElement('p');para.append(link);block.append(name,para);container.append(block);
 }
 if(result.criticalError){
  const warning=document.createElement('p');warning.className='ai-grading-warning';
  warning.textContent='Προσοχή: πιθανό κρίσιμο σφάλμα ασφάλειας. Συμβουλεύσου το εκπαιδευτικό υλικό και τον εκπαιδευτή.';
  container.append(warning);
 }
 if(verdict==='uncertain'){
  const note=document.createElement('p');note.className='ai-grading-ungraded';
  note.textContent='Δεν καταχωρίστηκε βαθμολογία. Συνέχισε στην επόμενη ερώτηση.';
  container.append(note);
 }
 const caveat=document.createElement('small');
 caveat.textContent='Εκπαιδευτική αξιολόγηση, όχι επίσημη βαθμολογία ή πιστοποίηση.';
 container.append(caveat);
}
// A whole test in one request (end of test). Returns one result per item ({ok,verdict…} or {ok:false,code});
// when every free AI is busy or the student is offline, the caller keeps the answers in the queue below.
async function evaluateBatch(items){
 if(!available())throw new Error('unavailable');
 if(navigator.onLine===false)throw new Error('offline');
 const workerUrl=window.EkabAIConfig.workerUrl;if(!workerUrl)throw new Error('unavailable');
 let client;try{({client}=await import('./appwrite-client.js'));}catch{throw new Error('unavailable');}
 let jwt;try{const {Account}=await import('./vendor/appwrite-29.1.0/account.js');jwt=(await new Account(client).createJWT()).jwt;}
 catch{throw new Error('login');}
 const level=studentLevel();
 const batch=items.map(x=>({...x,answer:String(x.answer||'').trim(),level}));
 let response;try{response=await fetch(workerUrl,{method:'POST',headers:{'Content-Type':'application/json','X-Appwrite-JWT':jwt},body:JSON.stringify({batch}),cache:'no-store'});}
 catch{throw new Error('offline');}
 const data=await response.json().catch(()=>({}));
 if(response.status===401||response.status===403)throw new Error('login');
if(response.status===402||data.code==='subscription_required'){subscriptionNeeded();throw new Error('subscription')}
 if(response.status===429||data.code==='student_ai_limit'||data.code==='all_ai_limits')throw new Error('busy');
 if(!response.ok||!Array.isArray(data.results))throw new Error('failed');
 for(const r of data.results)if(r&&r.ok)rememberGrade(r.verdict);
 return Promise.all(data.results.map((r,i)=>r&&r.ok?withSource(batch[i],{...r,studentAnswer:batch[i].answer}):r));
}
// Queue of answers waiting for grading (kept on this device until an AI is free).
const QUEUE='ekab.ai.queue.v1';
const queue={
 all(){try{const q=JSON.parse(localStorage.getItem(QUEUE)||'[]');return Array.isArray(q)?q:[]}catch{return[]}},
 add(job){const q=queue.all().filter(x=>x.id!==job.id);q.push({...job,queuedAt:Date.now()});try{localStorage.setItem(QUEUE,JSON.stringify(q.slice(-20)))}catch{}},
 remove(id){try{localStorage.setItem(QUEUE,JSON.stringify(queue.all().filter(x=>x.id!==id)))}catch{}}
};
window.EkabAIGrade=Object.freeze({available,evaluate,evaluateBatch,queue,render,labels});
})();


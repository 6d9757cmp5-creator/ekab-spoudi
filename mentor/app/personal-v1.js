/* V1: one MENTOR interface, separate self-reported learning memory. No AI. */
const engine=window.MentorAdaptive;
const $=id=>document.getElementById(id);
const STORE='ekab.mentor.unified.v1';
const ROUTES=Object.freeze({
 anatomy:'ui-tools/anatomy-3d/index.html',
 ecg:'pages/labs/mentor-ecg.html',
 resuscitation:'pages/practice/seminar-prep.html',
 trauma:'pages/toolbox/protocols.html',
 pharmacology:'pages/toolbox/farmaka.html',
 certification:'pages/practice/eoppep.html',
 triage:'pages/practice/practical_exam.html',
 equipment:'pages/practice/practical_exam.html',
 missions:'pages/labs/mentor-ecg.html',
 learning:'pages/study/saek.html'
});
let memory=engine.newMemory();
let current=null;
try{memory=engine.safeMemory(JSON.parse(localStorage.getItem(STORE)||'null'));}catch{}
function save(){try{localStorage.setItem(STORE,JSON.stringify(memory));return true;}catch{return false;}}
function note(message){$('mentor-personal-status').textContent=message;}
function render(){
 const suggestion=engine.recommend(memory,{});
 if(!current)current=engine.guide(memory,'',{});
 $('mentor-personal-suggestion').textContent=engine.TOPICS[suggestion.id].label;
 $('mentor-personal-reason').textContent=suggestion.reason;
 $('mentor-personal-active').textContent=current.label;
 $('mentor-personal-text').textContent=current.message;
 $('mentor-personal-style').value=memory.style;
 $('mentor-personal-goal').value=memory.goal;
 const entries=Object.values(memory.topics);
 $('mentor-personal-studied').textContent=String(entries.filter(x=>x.visits>0).length);
 $('mentor-personal-due').textContent=String(entries.filter(x=>x.due&&x.due<=engine.todayString()).length);
 const a=$('mentor-personal-open');
 a.href=new URL(ROUTES[current.id]||'pages/study/saek.html',new URL('../../',import.meta.url)).href;
 a.textContent='Άνοιξε: '+current.label;
}
function study(value){
 const input=String(value||'').trim();
 if(!input){note('Γράψε ένα θέμα, π.χ. ανατομία, τραύμα ή ΕΟΠΠΕΠ.');return;}
 current=engine.guide(memory,input,{});
 memory=engine.recordVisit(memory,current.id);
 current=engine.guide(memory,input,{});
 note(save()?'Η προσωπική σου εξάσκηση καταγράφηκε στη συσκευή.':'Η προσωρινή αποθήκευση δεν είναι διαθέσιμη.');
 $('mentor-personal-query').value='';
 render();
}
$('mentor-personal-form').addEventListener('submit',event=>{event.preventDefault();study($('mentor-personal-query').value);});
$('mentor-personal-recommend').addEventListener('click',()=>{
 const id=engine.recommend(memory,{}).id;
 memory=engine.recordVisit(memory,id);
 current=engine.guide(memory,'',{});
 note(save()?'Πρόταση ενεργή.':'Η αποθήκευση δεν είναι διαθέσιμη.');
 render();
});
document.querySelectorAll('[data-mentor-self-review]').forEach(button=>button.addEventListener('click',()=>{
 const quality=button.dataset.mentorSelfReview;
 memory=engine.recordReview(memory,current.id,quality);
 const due=memory.topics[current.id]?.due||'';
 const stored=save();
 document.querySelectorAll('[data-mentor-self-review]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
 button.textContent=button.textContent.replace(/^✓ /,'');button.textContent='✓ '+button.textContent;
 note(stored?'✓ Καταγράφηκε. Επόμενη επανάληψη: '+due+'.':'Η αποθήκευση δεν είναι διαθέσιμη σε αυτή τη συσκευή.');
 current=engine.guide(memory,'',{});
 render();
}));
$('mentor-personal-style').addEventListener('change',event=>{
 memory=engine.safeMemory({...memory,style:event.target.value});
 current=null;note(save()?'Το ύφος προσαρμόστηκε.':'Η αποθήκευση δεν είναι διαθέσιμη.');render();
});
$('mentor-personal-goal').addEventListener('change',event=>{
 memory=engine.safeMemory({...memory,goal:event.target.value});
 current=null;note(save()?'Η προτεραιότητα μελέτης άλλαξε.':'Η αποθήκευση δεν είναι διαθέσιμη.');render();
});
$('mentor-personal-forget').addEventListener('click',()=>{
 if(!confirm('Διαγραφή μόνο της προσωπικής μνήμης του ATLA;'))return;
 memory=engine.newMemory();current=null;
 try{localStorage.removeItem(STORE);}catch{}
 note('Η μνήμη του ATLA μηδενίστηκε. Οι βαθμοί της ΕΚΑΒ Σπουδή παρέμειναν ανεπηρέαστοι.');
 render();
});
if(!engine||!engine.TOPICS)throw Error('ATLA adaptive engine missing');
render();

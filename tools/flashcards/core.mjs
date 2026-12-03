/* Flashcards with spaced repetition — pure logic, no DOM. The schedule is the shared learning model's memory
   (services/learning-model/model.js): a card is due when its recall probability R has fallen below 0.9, and
   ratings are written to the same SAEK history as the tests (ekab.saek.exams.v1), so there is one schedule,
   not two. */
export const KEY='ekab.saek.exams.v1';
export const RATINGS=[
 {id:'incorrect',label:'Δεν το ήξερα',key:'1'},
 {id:'partial',label:'Μισό',key:'2'},
 {id:'correct',label:'Το ήξερα',key:'3'}
];
export const DUE_R=0.9,SESSION=20;

/** Due cards first (lowest recall first), then new ones (read chapters first, in syllabus order). */
export function queue(bank,history,model,{course='',now=Date.now(),size=SESSION,readSet=null}={}){
 const pool=course?bank.filter(q=>q.courseId===course):bank;
 if(!pool.length)return {due:0,fresh:0,ids:[]};
 const items=model.saekItems(pool,history||{},readSet),ab=model.ability(items);
 const st=items.map(it=>model.itemState(it,model.thetaFor(it,ab),now));
 const due=st.filter(s=>s.seen&&s.R<DUE_R).sort((a,b)=>a.R-b.R);
 const fresh=st.filter(s=>!s.seen).sort((a,b)=>Number(b.read)-Number(a.read));
 return {due:due.length,fresh:fresh.length,ids:[...due,...fresh].slice(0,size).map(s=>s.id)};
}

/** Same record shape as EkabSaekExamEngine.recordGrade. */
export function record(history,id,grade,when=Date.now()){
 if(!RATINGS.some(r=>r.id===grade))return false;
 const o=history[id]||{},h={correct:Math.max(0,+o.correct||0),partial:Math.max(0,+o.partial||0),incorrect:Math.max(0,+o.incorrect||0),lastAt:when};
 h[grade]++;history[id]=h;return true;
}

/** Days until the card is due again after this rating (R falls to 0.9 after S days). */
export function nextDays(record_,grade,model){
 const h={correct:+record_?.correct||0,partial:+record_?.partial||0,incorrect:+record_?.incorrect||0};
 h[grade]++;
 return model.stabilityDays(h.correct,h.incorrect); // as itemState: partial answers reset the clock, not S
}
export function when(days){
 if(days<1)return 'αύριο';
 const d=Math.round(days);
 if(d<=1)return 'σε 1 μέρα';
 if(d<30)return `σε ${d} μέρες`;
 const m=Math.round(d/30);return m<=1?'σε 1 μήνα':`σε ${m} μήνες`;
}

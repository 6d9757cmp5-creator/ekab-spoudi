/* Exam simulation: the format of the real written exams and the 1–20 grade.
   EOPPEP rules used (written exam of IEK/ΣΑΕΚ certification): written essay answers, 3 hours,
   topics drawn on the day, every topic must be answered, grade 1–20, pass 10–20, about 30% general
   (Ομάδα Α) and 70% specialty (Ομάδα Β) knowledge, no negative marking. The number of topics per
   session is not published; 10 is used and stated to the student. */
export const FORMATS=Object.freeze({
 eoppep:{label:'ΕΟΠΠΕΠ',minutes:180,groups:{A:3,B:7},pass:10},
 saek:{label:'ΣΑΕΚ',minutes:180,count:10,pass:10}
});
export const POINTS=Object.freeze({correct:1,partial:0.5,incorrect:0,uncertain:0});

// Deterministic shuffle when a seed is given (tests), random otherwise.
export function rng(seed){if(seed==null)return Math.random;let s=seed>>>0||1;return()=>{s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0;return s/4294967296}}
function pick(list,n,rand){const a=list.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a.slice(0,n)}

// EOPPEP: only questions with a reviewed reference answer (the grader needs it).
export function drawEoppep(bank,rand=Math.random){
 const ok=bank.filter(q=>q.answerStatus==='reviewed_educational'&&/^EOP-[AB]-\d{3}$/.test(q.id));
 const f=FORMATS.eoppep;
 return [...pick(ok.filter(q=>q.group==='A'),f.groups.A,rand),...pick(ok.filter(q=>q.group==='B'),f.groups.B,rand)]
  .map(q=>({id:q.id,section:'eoppep',question:q.question,answer:q.answer,group:q.group}));
}
// ΣΑΕΚ: topics from the chosen semester (Α–Δ) or all.
export function drawSaek(items,semester,rand=Math.random){
 const pool=items.filter(q=>/^saek-\d\d-\d+$/.test(q.id)&&(!semester||q.semester===semester));
 return pick(pool,FORMATS.saek.count,rand).map(q=>({id:q.id,section:'saek',question:q.question,answer:q.answer,course:q.course,href:q.href}));
}
// Grade 1–20 from the AI verdicts; unanswered topics count 0. Pass at 10.
export function grade(verdicts,total){
 const n=total||verdicts.length;if(!n)return {grade:1,passed:false,points:0};
 const points=verdicts.reduce((s,v)=>s+(POINTS[v]??0),0);
 const g=Math.max(1,Math.min(20,Math.round(points/n*20)));
 return {grade:g,passed:g>=10,points};
}
export function remaining(startedAt,minutes,now=Date.now()){return Math.max(0,startedAt+minutes*60000-now)}
export function clock(ms){const t=Math.ceil(ms/1000),h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=t%60;return (h?h+':':'')+String(m).padStart(h?2:1,'0')+':'+String(s).padStart(2,'0')}

/* Exam-selection engine: no DOM/network; each question comes from a real SAEK self-check.
 * Adaptive choice uses the shared learning model (services/learning-model/model.js):
 *  - ability θ from every graded answer (Rasch, MAP ± SE), re-estimated before each question;
 *  - each candidate's probability of a correct answer now (Bayes posterior × memory, or ability with a
 *    'not studied' shift for questions not yet answered);
 *  - weight = closeness to the desirable-difficulty target (≈70% correct) + Fisher information + fading memory,
 *    × balance across courses × a penalty for questions repeated within a day.
 * "Difficulty" levels (1–3) are a practice tag, not a validated exam calibration; they give the item difficulty b.
 * Falls back to the previous heuristic when the model is not loaded.
 */
(function(root){
 'use strict';
 const levels={1:'Βασικό',2:'Μεσαίο',3:'Προχωρημένο'};
 const gradeValues={correct:1,partial:0.5,incorrect:0};
 const M=()=>root.EkabLearningModel||null;
 function readSet(){
  const set=new Set();
  try{const ls=root.localStorage;for(let i=0;i<ls.length;i++){const k=ls.key(i),m=/^ekab\.saek\.read\.v1\.(\d\d)\.(\d+)$/.exec(k||'');if(m&&ls.getItem(k)==='1')set.add(m[1]+'.'+m[2])}}catch(e){}
  return set;
 }
 function scoped(items,semester,courseId){
  return items.filter(q=>(!semester||semester==='all'||q.semester===semester)&&(!courseId||courseId==='all'||q.courseId===courseId));
 }
 function getLevel(history,questions){
  let total=0,score=0,distinct=0;
  for(const q of questions){
   const h=history[q.id];if(!h)continue;
   const correct=Math.max(0,Number(h.correct)||0),partial=Math.max(0,Number(h.partial)||0),incorrect=Math.max(0,Number(h.incorrect)||0);
   const attempts=correct+partial+incorrect;
   if(!attempts)continue;
   distinct++;total+=attempts;score+=correct+0.5*partial;
  }
  const ratio=total?score/total:0;
  const model=M();
  if(model){
   const items=model.saekItems(questions,history,readSet()),ab=model.ability(items);
   // Require evidence before a level other than "basic" is inferred.
   const level=total>=8?model.levelOf(ab.theta):1;
   const expected=items.length?items.reduce((a,it)=>a+model.itemState(it,model.thetaFor(it,ab)).q,0)/items.length:0;
   return {level,label:levels[level],total,distinct,ratio,theta:ab.theta,se:ab.se,expected};
  }
  const level=total>=20&&distinct>=12&&ratio>=0.8?3:total>=8&&distinct>=6&&ratio>=0.57?2:1;
  return {level,label:levels[level],total,distinct,ratio};
 }
 /** Probability of a correct answer now for one question (for the label shown with it). */
 function chance(question,history,questions){
  const model=M();if(!model)return null;
  const items=model.saekItems(questions,history,readSet()),ab=model.ability(items);
  const it=items.find(x=>x.id===question.id);return it?model.itemState(it,model.thetaFor(it,ab)).q:null;
 }
 /** level: a number (1–3) keeps the exam at that level; null/'adaptive' lets the model choose freely. */
 function choose(questions,usedIds,history,level,random=Math.random){
  const candidates=questions.filter(q=>!usedIds.has(q.id));
  if(!candidates.length)return null;
  const counts={};
  for(const q of questions)if(usedIds.has(q.id))counts[q.courseId]=(counts[q.courseId]||0)+1;
  const model=M();
  if(model){
   const items=model.saekItems(questions,history,readSet()),byId=new Map(items.map(i=>[i.id,i])),ab=model.ability(items);
   const fixed=Number(level)>=1&&Number(level)<=3?Number(level):null;
   const pick=model.chooseAdaptive(candidates.map(q=>byId.get(q.id)),{theta:ab.theta,se:ab.se,ability:ab,usedCourseCounts:counts,levelFilter:fixed,random});
   return pick?candidates.find(q=>q.id===pick.id)||null:null;
  }
  const lv=Number(level)||1;
  const weights=candidates.map(q=>{
   const delta=Math.abs((q.difficulty||1)-lv);
   const match=delta===0?4:delta===1?1.7:.55;
   const record=history[q.id]||{},n=(record.correct||0)+(record.partial||0)+(record.incorrect||0);
   const successes=(record.correct||0)+0.5*(record.partial||0);
   const weakness=n>0?Math.max(.4,2.7-2.0*successes/n):1.5;
   const balanced=1/(1+(counts[q.courseId]||0)*.33);
   const recent=Number(record.lastAt)>0&&Date.now()-record.lastAt<24*3600*1000?.75:1;
   return Math.max(.01,match*weakness*balanced*recent);
  });
  const total=weights.reduce((sum,w)=>sum+w,0);
  let roll=Math.min(.999999999,Math.max(0,Number(random())||0))*total;
  for(let i=0;i<candidates.length;i++){roll-=weights[i];if(roll<=0)return candidates[i];}
  return candidates.at(-1);
 }
 function recordGrade(history,id,grade,when=Date.now()){
  if(!Object.hasOwn(gradeValues,grade))return false;
  const old=history[id]||{},h={
   correct:Math.max(0,Number(old.correct)||0),
   partial:Math.max(0,Number(old.partial)||0),
   incorrect:Math.max(0,Number(old.incorrect)||0),
   lastAt:when
  };
  h[grade]++;history[id]=h;return true;
 }
 root.EkabSaekExamEngine=Object.freeze({scoped,getLevel,choose,chance,recordGrade,levels});
})(window);

/* ΕΚΑΒ Σπουδή — learning model (shared by Εσύ, the adaptive tests and the forecasts). No DOM, no network, no writes.
 * Educational estimates from the student's own answers; not an official exam calibration. Verified by
 * services/learning-model/model.test.mjs (simulated students: ability recovery, calibration, backtest).
 *
 * 1. Ability — Rasch (1PL IRT): P(correct | θ, b) = σ(θ − b), σ(x) = 1/(1 + e^−x).
 *    Recency-weighted MAP: every answer counts with weight ω = 2^(−age/120 days) (recent answers count more).
 *      g(θ) = Σ ωᵢ(sᵢ − nᵢPᵢ) − (θ − μ)/τ²,  h(θ) = −Σ ωᵢnᵢPᵢ(1 − Pᵢ) − 1/τ²,  θ ← θ − g/h,  SE = 1/√(−h).
 *    Global θ with prior N(0, 1); each course/group θ_c with prior N(θ_global, 0.6²) (partial pooling: a course
 *    with few answers stays close to the global ability, one with many answers follows its own evidence).
 *    Item difficulty b from the question level (1, 2, 3 → −0.8, 0.2, 1.2); a partial answer counts ½.
 * 2. Question posterior — Beta–Binomial with the Rasch prediction as prior (k = 2): p̂ = (s + k·σ(θ_c − b)) / (n + k).
 *    Not yet answered: σ(θ_c − b − δ), δ = 0.4 if read, 1.5 if never opened.
 * 3. Memory — R(t) = 0.9^(t/S). Stability from the answer history (spacing effect, FSRS-style):
 *    first answer S = 2 / 1 / 0.5 days (correct / partial / wrong); then, with R the recall probability at that moment,
 *    correct: S ← S·(1 + 11·(1 − R)),  partial: S ← S·(1 + 0.6·(1 − R)),  wrong: S ← max(0.5, 0.35·S).
 *    (A hard recall after a long gap strengthens memory most; a same-day repeat adds almost nothing. A correct recall
 *    at R = 0.9 multiplies S by 2.1, close to the ×2–3 growth of SM-2/FSRS.) Without a timeline: S = 1.5·2.5^(c − w).
 *    The review dates (app/study/study-scheduler.js) fall when R reaches 0.9, i.e. S days after the last answer.
 *    Probability now: q = R·p̂ + (1 − R)·σ(θ_c − b − 0.4) — what is forgotten falls back to the 'read but not
 *    practised' level, not to zero.
 * 4. Exam forecast — n questions drawn from the pool: score ~ Binomial(n, q̄) (exact tail, not a normal
 *    approximation), integrated over the uncertainty of θ with 7-point Gauss–Hermite.
 *    On the exam date: R is evaluated at that date ("if you stop now") and with the observed pace of new
 *    questions and reviews ("if you keep going"); the required pace is found by bisection.
 * 5. Self-check — backtest on the student's own timeline: each answer is predicted only from earlier answers;
 *    Brier score vs. a running-average baseline and calibration by bins.
 * 6. Adaptive choice — w = 0.35·e^(−((q − 0.7)/τ)²) + 0.20·4q(1 − q) + 0.25·(1 − R | ½ new) + 0.20·(1 − p̂),
 *    squared, × course balance × ⅓ if answered within a day; q uses the course ability θ_c.
 */
(function(root){
 'use strict';
 const DAY=86400000,LN09=Math.log(0.9);
 const B_LEVEL={1:-0.8,2:0.2,3:1.2},GAP_READ=0.4,GAP_NEW=1.5,HALF_LIFE=120,COURSE_SD=0.6,GROWTH=11;
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 const sigmoid=x=>1/(1+Math.exp(-x));
 function phi(x){const t=1/(1+0.3275911*Math.abs(x)/Math.SQRT2),y=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-0.284496736)*t+0.254829592)*t*Math.exp(-x*x/2);return x>=0?(1+y)/2:(1-y)/2}
 // 7-point Gauss–Hermite (probabilists'): ∫ f(z) φ(z) dz ≈ Σ wₖ f(zₖ)
 const GH=[[-3.750440,0.000548],[-2.366759,0.030757],[-1.154405,0.240123],[0,0.457143],[1.154405,0.240123],[2.366759,0.030757],[3.750440,0.000548]];
 const lgam=(()=>{const c=[0];return n=>{while(c.length<=n)c.push(c[c.length-1]+Math.log(c.length));return c[n]}})(); // ln(n!)
 /** P(X ≥ T), X ~ Binomial(n, p) — exact */
 function binomTail(n,T,p){
  if(T<=0)return 1;if(T>n)return 0;p=clamp(p,1e-12,1-1e-12);let s=0;
  for(let k=T;k<=n;k++)s+=Math.exp(lgam(n)-lgam(k)-lgam(n-k)+k*Math.log(p)+(n-k)*Math.log(1-p));
  return clamp(s,0,1);
 }
 function wilson(s,n,z=1.96){
  if(!(n>0))return {p:0,lo:0,hi:0,n:0};
  const p=clamp(s/n,0,1),z2=z*z,den=1+z2/n,mid=(p+z2/(2*n))/den,half=z*Math.sqrt(p*(1-p)/n+z2/(4*n*n))/den;
  return {p,lo:clamp(mid-half,0,1),hi:clamp(mid+half,0,1),n};
 }
 /** obs: [{b, s, n, w?}] → {theta, se, n}. w = evidence weight (recency). */
 function fitAbility(obs,prior={mu:0,sd:1}){
  const v=1/(prior.sd*prior.sd);let theta=prior.mu,h=-v,total=0;
  for(const o of obs)total+=o.n||0;
  for(let it=0;it<40;it++){
   let g=-(theta-prior.mu)*v;h=-v;
   for(const o of obs){if(!(o.n>0))continue;const w=o.w??1,P=sigmoid(theta-o.b);g+=w*(o.s-o.n*P);h-=w*o.n*P*(1-P)}
   const step=g/h;theta=clamp(theta-step,-4,4);if(Math.abs(step)<1e-7)break;
  }
  return {theta,se:1/Math.sqrt(-h),n:total};
 }
 const recencyWeight=(lastAt,now)=>lastAt>0?Math.pow(2,-Math.max(0,(now-lastAt)/DAY)/HALF_LIFE):1;
 /** Global and per-course abilities (partial pooling). */
 function ability(items,now=Date.now()){
  const obs=items.filter(i=>i.n>0).map(i=>({b:i.b,s:i.s,n:i.n,w:recencyWeight(i.lastAt,now),c:i.courseId}));
  const g=fitAbility(obs);
  const courses={};
  for(const c of new Set(obs.map(o=>o.c))){const f=fitAbility(obs.filter(o=>o.c===c),{mu:g.theta,sd:COURSE_SD});courses[c]={theta:f.theta,se:f.se,n:f.n}}
  return {...g,courses};
 }
 const thetaFor=(item,ab,shift=0)=>(ab.courses?.[item.courseId]?.theta??ab.theta)+shift;
 /* --- memory --- */
 function stabilityDays(c,w){return clamp(1.5*Math.pow(2.5,c-w),0.5,365)}
 /** events: [{t (ms), g ∈ {1, .5, 0}}] in time order → {S, lastAt} */
 function stabilityFromEvents(events){
  let S=0,last=0;
  for(const e of events){
   if(!S){S=e.g>=1?2:e.g>0?1:0.5}
   else{const R=Math.exp(LN09*Math.max(0,(e.t-last)/DAY)/S);
    S=e.g>=1?S*(1+GROWTH*(1-R)):e.g>0?S*(1+0.6*(1-R)):Math.max(0.5,0.35*S)}
   S=clamp(S,0.5,365);last=e.t;
  }
  return {S,lastAt:last};
 }
 function retrievability(lastAt,S,now=Date.now()){
  if(!(lastAt>0)||!(S>0))return 1;const t=Math.max(0,(now-lastAt)/DAY);return Math.exp(LN09*t/S);
 }
 /** item: {b, s, n, c, w, lastAt, S?, read} ; theta: number → {p, R, S, q, seen} */
 function itemState(item,theta,now=Date.now(),k=2){
  const prior=sigmoid(theta-item.b);
  if(!(item.n>0)){const q=sigmoid(theta-item.b-(item.read?GAP_READ:GAP_NEW));return {...item,seen:false,p:q,R:1,S:0,q}}
  const p=(item.s+k*prior)/(item.n+k),S=item.S>0?item.S:stabilityDays(item.c||0,item.w||0),R=retrievability(item.lastAt,S,now);
  return {...item,seen:true,p,R,S,q:R*p+(1-R)*sigmoid(theta-item.b-GAP_READ)};
 }
 /** P(pass) and expected score for an exam of n questions drawn from items. */
 function forecast(items,ab,{n=20,passRatio=0.5,now=Date.now(),at=now,assume=null}={}){
  if(!items.length)return null;
  const T=Math.ceil(passRatio*n-1e-9);let pPass=0,mean=0;const means=[];
  for(const [z,w] of GH){
   let sum=0;
   for(const it of items){const th=thetaFor(it,ab,z*ab.se);let st=itemState(it,th,at);if(assume)st=assume(it,st,th);sum+=st.q}
   const qbar=sum/items.length;pPass+=w*binomTail(n,T,qbar);mean+=w*qbar;means.push(qbar);
  }
  const states=items.map(it=>itemState(it,thetaFor(it,ab),now));
  const seen=states.filter(s=>s.seen),mastered=seen.filter(s=>s.p>=0.8&&s.R>=0.8).length,fading=seen.filter(s=>s.R<0.7).length;
  const memory=seen.length?seen.reduce((a,s)=>a+s.R,0)/seen.length:0;
  return {pPass:clamp(pPass,0,1),expected:mean,lo:means[2],hi:means[4],threshold:T,n,passRatio,
   total:items.length,seen:seen.length,mastered,fading,memory,states};
 }
 /** Forecast on the exam date. pace = new questions per day, reviews keep seen questions at R ≈ 0.9 when reviewDue. */
 function forecastExam(items,ab,{examAt,now=Date.now(),n=20,passRatio=0.5,pace=0,reviews=true}={}){
  const days=Math.max(0,(examAt-now)/DAY);
  const unseen=items.filter(i=>!(i.n>0)).sort((a,b)=>(b.read?1:0)-(a.read?1:0)||a.b-b.b);
  const willLearn=new Set(unseen.slice(0,Math.round(pace*days)).map(i=>i.id));
  const stop=forecast(items,ab,{n,passRatio,now,at:examAt});
  const keep=forecast(items,ab,{n,passRatio,now,at:examAt,assume:(it,st,th)=>{
   if(!st.seen&&willLearn.has(it.id)){const q=sigmoid(th-it.b)*0.9;return {...st,q}}
   if(st.seen&&reviews&&st.R<0.9){return {...st,q:0.9*st.p+0.1*sigmoid(th-it.b-GAP_READ)}}
   return st;}});
  return {days,stop,keep,learned:willLearn.size};
 }
 /** Smallest pace (new questions/day) that reaches the target pass probability by the exam date. */
 function requiredPace(items,ab,{examAt,now=Date.now(),n=20,passRatio=0.5,target=0.8}={}){
  const days=Math.max(1,(examAt-now)/DAY),unseen=items.filter(i=>!(i.n>0)).length;
  const at=p=>forecastExam(items,ab,{examAt,now,n,passRatio,pace:p}).keep.pPass;
  if(at(0)>=target)return {pace:0,reachable:true};
  const max=unseen/days;if(at(max)<target)return {pace:Math.ceil(max),reachable:false};
  let lo=0,hi=max;for(let i=0;i<20;i++){const mid=(lo+hi)/2;if(at(mid)>=target)hi=mid;else lo=mid}
  return {pace:Math.ceil(hi),reachable:true};
 }
 /** Backtest on a timeline: events [{id, t, g, b}] sorted by t. Each answer predicted from earlier answers only. */
 function backtest(events,{memory=true}={}){
  const items=new Map();let theta=0,info=1,sum=0,cnt=0,brier=0,base=0,ll=0;const bins=Array.from({length:5},()=>({p:0,y:0,n:0}));
  for(const e of events){
   const it=items.get(e.id)||{ev:[],s:0,n:0,b:e.b??0};
   let pred;
   if(it.n){const {S,lastAt}=stabilityFromEvents(it.ev);const prior=sigmoid(theta-it.b),R=memory?retrievability(lastAt,S,e.t):1;pred=R*((it.s+2*prior)/(it.n+2))+(1-R)*sigmoid(theta-it.b-GAP_READ)}
   else pred=sigmoid(theta-it.b);
   pred=clamp(pred,0.02,0.98);const y=e.g;const mean=cnt?sum/cnt:0.5;
   if(cnt>=5){brier+=(pred-y)**2;base+=(mean-y)**2;ll+=-(y*Math.log(pred)+(1-y)*Math.log(1-pred));const b=bins[Math.min(4,Math.floor(pred*5))];b.p+=pred;b.y+=y;b.n++}
   // online ability update (Rasch Newton step with a growing information sum)
   const P=sigmoid(theta-it.b);info+=P*(1-P);theta=clamp(theta+(y-P)/info,-4,4);
   it.ev.push({t:e.t,g:y});it.s+=y;it.n++;items.set(e.id,it);sum+=y;cnt++;
  }
  const m=Math.max(0,cnt-5);
  return {n:m,brier:m?brier/m:null,baseline:m?base/m:null,logloss:m?ll/m:null,skill:m&&base?1-brier/base:null,
   calibration:bins.filter(b=>b.n).map(b=>({pred:b.p/b.n,actual:b.y/b.n,n:b.n}))};
 }
 function levelOf(theta){return theta<-0.3?1:theta<0.7?2:3}
 function chooseAdaptive(candidates,{theta,se=1,ability:ab=null,usedCourseCounts={},target=0.7,levelFilter=null,now=Date.now(),random=Math.random}={}){
  let pool=candidates;
  if(levelFilter){const f=pool.filter(c=>Number(c.level)===Number(levelFilter));if(f.length)pool=f}
  if(!pool.length)return null;
  const A=ab||{theta,se,courses:{}};
  const width=0.15+0.1*clamp(A.se??se,0,1.5);
  const weights=pool.map(c=>{
   const st=itemState(c,thetaFor(c,A),now),q=st.q;
   const fit=Math.exp(-Math.pow((q-target)/width,2)),info=4*q*(1-q);
   const fresh=st.seen?(1-st.R):0.5,repair=st.seen?(1-st.p):0;
   const recent=c.lastAt&&now-c.lastAt<DAY?0.35:1,balance=1/(1+(usedCourseCounts[c.courseId]||0)*0.35);
   return Math.max(1e-4,(0.35*fit+0.20*info+0.25*fresh+0.20*repair)*recent*balance);
  });
  const w2=weights.map(w=>w*w),total=w2.reduce((a,b)=>a+b,0);
  let roll=clamp(Number(random())||0,0,0.999999999)*total;
  for(let i=0;i<pool.length;i++){roll-=w2[i];if(roll<=0)return pool[i]}
  return pool[pool.length-1];
 }
 function orderAdaptive(candidates,{theta,se=1,ability:ab=null,target=0.7,now=Date.now(),random=Math.random}={}){
  const left=candidates.slice(),out=[],counts={};
  while(left.length){const c=chooseAdaptive(left,{theta,se,ability:ab,target,now,random,usedCourseCounts:counts});out.push(c);counts[c.courseId]=(counts[c.courseId]||0)+1;left.splice(left.indexOf(c),1)}
  return out;
 }
 /* --- adapters for the two stores --- */
 const GRADE_S={correct:1,partial:0.5,assisted:0.5,incorrect:0};
 function saekItems(bank,history,readSet=null){
  return bank.map(q=>{const h=history?.[q.id]||{};const read=!!readSet?.has(q.courseId+'.'+q.chapter);const c=+h.correct||0,p=+h.partial||0,w=+h.incorrect||0;
   return {id:q.id,courseId:q.courseId,course:q.course,semester:q.semester,level:Number(q.difficulty)||1,b:B_LEVEL[Number(q.difficulty)||1],s:c+0.5*p,n:c+p+w,c,w,lastAt:+h.lastAt||0,read}});
 }
 function eoppepEvents(id,r){
  return (Array.isArray(r?.reviewHistory)?r.reviewHistory:[]).filter(e=>e&&GRADE_S[e.result]!==undefined&&Number.isFinite(Date.parse(e.at)))
   .map(e=>({id,t:Date.parse(e.at),g:GRADE_S[e.result],b:0})).sort((a,b)=>a.t-b.t);
 }
 function eoppepItems(ids,records){
  return ids.map(id=>{const r=records?.[id]||{};const ev=eoppepEvents(id,r);
   let s,n,c,w,lastAt,S=0;
   if(ev.length){s=ev.reduce((a,e)=>a+e.g,0);n=ev.length;c=ev.filter(e=>e.g===1).length;w=ev.filter(e=>e.g===0).length;({S,lastAt}=stabilityFromEvents(ev))}
   else{n=+r.selfAttempts||0;c=Math.min(n,+r.selfCorrect||0);s=c;w=n-c;lastAt=0}
   const g=/-A-/.test(id)?'A':'B';
   return {id,courseId:g,group:g,level:1,b:0,s,n,c,w,lastAt,S,read:(+r.seen||0)>0}});
 }
 /** All EOPPEP answers as one timeline (for the backtest). */
 function eoppepTimeline(records){return Object.entries(records||{}).flatMap(([id,r])=>eoppepEvents(id,r)).sort((a,b)=>a.t-b.t)}
 root.EkabLearningModel=Object.freeze({sigmoid,phi,binomTail,wilson,fitAbility,ability,thetaFor,stabilityDays,stabilityFromEvents,retrievability,itemState,
  forecast,forecastExam,requiredPace,backtest,levelOf,chooseAdaptive,orderAdaptive,saekItems,eoppepItems,eoppepEvents,eoppepTimeline,
  B_LEVEL,GAP_READ,GAP_NEW,DAY});
})(typeof window!=='undefined'?window:globalThis);

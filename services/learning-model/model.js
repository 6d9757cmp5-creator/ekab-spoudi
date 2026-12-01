/* ΕΚΑΒ Σπουδή — learning model (shared by Εσύ and the adaptive tests). No DOM, no network, no storage writes.
 *
 * Educational estimates from the student's own answers on this device; not an official exam calibration.
 *
 * 1. Ability θ — Rasch model (1PL IRT): P(correct | θ, b) = σ(θ − b), σ(x) = 1 / (1 + e^−x).
 *    θ is the MAP estimate with a N(0, 1) prior, found by Newton–Raphson:
 *      g(θ) = Σ (sᵢ − nᵢ·Pᵢ) − θ,   h(θ) = −Σ nᵢ·Pᵢ(1 − Pᵢ) − 1,   θ ← θ − g/h,   SE(θ) = 1/√(−h).
 *    Item difficulty b comes from the question's level (1, 2, 3 → −0.8, 0.2, 1.2); a partial answer counts ½.
 * 2. Each question's own success probability — Beta–Binomial with the Rasch prediction as prior (k = 2 pseudo-answers):
 *      p̂ᵢ = (sᵢ + k·σ(θ − bᵢ)) / (nᵢ + k).
 * 3. Memory now — forgetting curve R(t) = 0.9^(t/S): at t = S days recall is 90 %. Stability S grows with each
 *    successful recall and shrinks after a miss: S = clamp(1.5 · 2.5^(c − w), 0.5, 365) days.
 *    Probability now: qᵢ = p̂ᵢ · R for answered questions. A question not yet answered is predicted by ability with a
 *    'not studied' shift δ: σ(θ − bᵢ − δ), δ = 0.4 if its chapter/question was read, 1.5 if never opened.
 * 4. Accuracy with uncertainty — Wilson 95 % score interval.
 * 5. Exam forecast — an exam of n questions drawn from the pool: the score X is a sum of Bernoulli(qᵢ).
 *    For a given θ: μ = n·q̄, σ² = n·q̄(1 − q̄); P(X ≥ T) ≈ 1 − Φ((T − ½ − μ)/σ) (normal approximation with
 *    continuity correction). The uncertainty of θ is integrated with 5-point Gauss–Hermite quadrature.
 * 6. Adaptive choice — w = 0.35·e^(−((q − 0.7)/τ)²) + 0.20·4q(1 − q) + 0.25·(1 − R or ½ if new) + 0.20·(1 − p̂),
 *    squared (temperature ½), × balance across courses × ⅓ if answered within a day. τ widens while θ is uncertain.
 */
(function(root){
 'use strict';
 const DAY=86400000,LN09=Math.log(0.9);
 const B_LEVEL={1:-0.8,2:0.2,3:1.2},GAP_READ=0.4,GAP_NEW=1.5;
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 const sigmoid=x=>1/(1+Math.exp(-x));
 // Φ(x): standard normal CDF (Abramowitz–Stegun 7.1.26 via erf)
 function phi(x){const t=1/(1+0.3275911*Math.abs(x)/Math.SQRT2),y=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-0.284496736)*t+0.254829592)*t*Math.exp(-x*x/2);return x>=0?(1+y)/2:(1-y)/2}
 // 5-point Gauss–Hermite (probabilists'): ∫ f(z) φ(z) dz ≈ Σ wₖ f(zₖ)
 const GH=[[-2.856970,0.011257],[-1.355626,0.222076],[0,0.533333],[1.355626,0.222076],[2.856970,0.011257]];

 function wilson(s,n,z=1.96){
  if(!(n>0))return {p:0,lo:0,hi:0,n:0};
  const p=clamp(s/n,0,1),z2=z*z,den=1+z2/n,mid=(p+z2/(2*n))/den,half=z*Math.sqrt(p*(1-p)/n+z2/(4*n*n))/den;
  return {p,lo:clamp(mid-half,0,1),hi:clamp(mid+half,0,1),n};
 }
 /** obs: [{b, s, n}] (s = successes incl. ½ partial, n = attempts). Returns {theta, se, n}. */
 function fitAbility(obs,prior={mu:0,sd:1}){
  const v=1/(prior.sd*prior.sd);let theta=prior.mu,h=-v,total=0;
  for(const o of obs)total+=o.n||0;
  for(let it=0;it<30;it++){
   let g=-(theta-prior.mu)*v;h=-v;
   for(const o of obs){if(!(o.n>0))continue;const P=sigmoid(theta-o.b);g+=o.s-o.n*P;h-=o.n*P*(1-P)}
   const step=g/h;theta=clamp(theta-step,-4,4);if(Math.abs(step)<1e-6)break;
  }
  return {theta,se:1/Math.sqrt(-h),n:total};
 }
 function stabilityDays(c,w){return clamp(1.5*Math.pow(2.5,c-w),0.5,365)}
 function retrievability(lastAt,S,now=Date.now()){
  if(!(lastAt>0))return 1;const t=Math.max(0,(now-lastAt)/DAY);return Math.exp(LN09*t/S);
 }
 /** item: {id, b, s, n, c, w, lastAt, group} → enriched with p (posterior), R (memory), q (probability now) for θ */
 function itemState(item,theta,now=Date.now(),k=2){
  const prior=sigmoid(theta-item.b);
  if(!(item.n>0)){const q=sigmoid(theta-item.b-(item.read?GAP_READ:GAP_NEW));return {...item,seen:false,p:q,R:1,S:0,q}}
  const p=(item.s+k*prior)/(item.n+k),S=stabilityDays(item.c||0,item.w||0),R=retrievability(item.lastAt,S,now);
  return {...item,seen:true,p,R,S,q:p*R};
 }
 /** P(X ≥ T) for an exam of n questions drawn from items, integrating over θ ~ N(θ̂, se²). */
 function forecast(items,ability,{n=20,passRatio=0.5,now=Date.now()}={}){
  if(!items.length)return null;
  const T=Math.ceil(passRatio*n-1e-9);let pPass=0,mean=0;const means=[];
  for(const [z,w] of GH){
   const th=ability.theta+z*ability.se;let sum=0;for(const it of items)sum+=itemState(it,th,now).q;
   const qbar=sum/items.length,mu=n*qbar,sd=Math.sqrt(Math.max(1e-9,n*qbar*(1-qbar)));
   pPass+=w*(1-phi((T-0.5-mu)/sd));mean+=w*qbar;means.push(qbar);
  }
  const states=items.map(it=>itemState(it,ability.theta,now));
  const seen=states.filter(s=>s.seen),mastered=seen.filter(s=>s.p>=0.8&&s.R>=0.8).length,fading=seen.filter(s=>s.R<0.7).length;
  const memory=seen.length?seen.reduce((a,s)=>a+s.R,0)/seen.length:0;
  return {pPass:clamp(pPass,0,1),expected:mean,lo:means[1],hi:means[3],threshold:T,n,passRatio,
   total:items.length,seen:seen.length,mastered,fading,memory,states};
 }
 function ability(items){return fitAbility(items.filter(i=>i.n>0).map(i=>({b:i.b,s:i.s,n:i.n})))}
 function levelOf(theta){return theta<-0.3?1:theta<0.7?2:3}
 /** Weighted choice of the next question. candidates: item objects (with courseId). */
 function chooseAdaptive(candidates,{theta,se=1,usedCourseCounts={},target=0.7,levelFilter=null,now=Date.now(),random=Math.random}={}){
  let pool=candidates;
  if(levelFilter){const f=pool.filter(c=>Number(c.level)===Number(levelFilter));if(f.length)pool=f}
  if(!pool.length)return null;
  const width=0.15+0.1*clamp(se,0,1.5); // wider target while ability is uncertain
  const weights=pool.map(c=>{
   const st=itemState(c,theta,now),q=st.q;
   const fit=Math.exp(-Math.pow((q-target)/width,2));
   const info=4*q*(1-q);
   const fresh=st.seen?(1-st.R):0.5;      // fading memory, or new material
   const repair=st.seen?(1-st.p):0;        // questions answered wrongly come back
   const recent=c.lastAt&&now-c.lastAt<DAY?0.35:1;
   const balance=1/(1+(usedCourseCounts[c.courseId]||0)*0.35);
   return Math.max(1e-4,(0.35*fit+0.20*info+0.25*fresh+0.20*repair)*recent*balance);
  });
  // sharpen (temperature ½) so the best fits are preferred but the exam still varies
  const w2=weights.map(w=>w*w),total=w2.reduce((a,b)=>a+b,0);
  let roll=clamp(Number(random())||0,0,0.999999999)*total;
  for(let i=0;i<pool.length;i++){roll-=w2[i];if(roll<=0)return pool[i]}
  return pool[pool.length-1];
 }
 /** Ordered list (best first), for pages that walk through a pool. */
 function orderAdaptive(candidates,{theta,se=1,target=0.7,now=Date.now(),random=Math.random}={}){
  const left=candidates.slice(),out=[],counts={};
  while(left.length){const c=chooseAdaptive(left,{theta,se,target,now,random,usedCourseCounts:counts});out.push(c);counts[c.courseId]=(counts[c.courseId]||0)+1;left.splice(left.indexOf(c),1)}
  return out;
 }
 /* --- adapters for the two stores --- */
 const GRADE_S={correct:1,partial:0.5,assisted:0.5,incorrect:0};
 function saekItems(bank,history,readSet=null){
  return bank.map(q=>{const h=history?.[q.id]||{};const read=!!readSet?.has(q.courseId+'.'+q.chapter);const c=+h.correct||0,p=+h.partial||0,w=+h.incorrect||0;
   return {id:q.id,courseId:q.courseId,course:q.course,semester:q.semester,level:Number(q.difficulty)||1,b:B_LEVEL[Number(q.difficulty)||1],s:c+0.5*p,n:c+p+w,c,w,lastAt:+h.lastAt||0,read}});
 }
 function eoppepItems(ids,records){
  return ids.map(id=>{const r=records?.[id]||{};const ev=Array.isArray(r.reviewHistory)?r.reviewHistory.filter(e=>e&&GRADE_S[e.result]!==undefined):[];
   let s,n,c,w,lastAt;
   if(ev.length){s=ev.reduce((a,e)=>a+GRADE_S[e.result],0);n=ev.length;c=ev.filter(e=>e.result==='correct').length;w=ev.filter(e=>e.result==='incorrect').length;lastAt=Date.parse(ev[ev.length-1].at)||0}
   else{n=+r.selfAttempts||0;c=Math.min(n,+r.selfCorrect||0);s=c;w=n-c;lastAt=0}
   return {id,courseId:/-A-/.test(id)?'A':'B',group:/-A-/.test(id)?'A':'B',level:1,b:0,s,n,c,w,lastAt,read:(+r.seen||0)>0}});
 }
 root.EkabLearningModel=Object.freeze({sigmoid,phi,wilson,fitAbility,ability,stabilityDays,retrievability,itemState,forecast,levelOf,chooseAdaptive,orderAdaptive,saekItems,eoppepItems,B_LEVEL,GAP_READ,GAP_NEW,DAY});
})(typeof window!=='undefined'?window:globalThis);

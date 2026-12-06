import {markup} from './site-rating-markup.mjs?v=1';
import {client} from '../../appwrite-client.js';
import {Account} from '../../vendor/appwrite-29.1.0/account.js';

const WORKER='https://ekab-spoudi-answer-grader.6d9757cmp5.workers.dev/site-rating/';
const account = new Account(client);
const wait = ms=>new Promise(resolve=>setTimeout(resolve,ms));
let jwt, jwtTime=0;
async function request(action,score){
 if(!jwt||Date.now()-jwtTime>120000){jwt=(await account.createJWT()).jwt;jwtTime=Date.now();}
 const response=await fetch(WORKER+action,{method:'POST',
  headers:{'Content-Type':'application/json','X-Appwrite-JWT':jwt},
  body:JSON.stringify(action==='rate'?{score}:{}), cache:'no-store',signal:AbortSignal.timeout(8000)});
 if(!response.ok){if(response.status===401)jwt=null;throw new Error(response.status===401?'login-required':'unavailable');}
 return response.json();
}
const fmt=new Intl.NumberFormat('el-GR',{minimumFractionDigits:1,maximumFractionDigits:1});
const integer=new Intl.NumberFormat('el-GR');
const starSVG='<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.5 2.9 5.9 6.5 1-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5-4.7-4.6 6.5-1z"/></svg>';
function paintTrust(pass, request=fetch, schedule=setTimeout, cancel=clearTimeout){
 const repo='https://api.github.com/repos/6d9757cmp5-creator/ekab-spoudi/actions/workflows/';
 let closed=false,timer,attempt=0;
 const set=(state,text)=>{pass.dataset.result=state;pass.textContent=text;};
 async function refresh(){
  attempt++;
  try{
   const runs=await Promise.all([415153773,425307430,395408247].map(async id=>{
    const r=await request(repo+id+'/runs?branch=main&per_page=1',{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6500)});
    if(!r.ok)throw Error();
    const run=(await r.json()).workflow_runs?.[0];
    if(run?.head_branch!=='main')throw Error();
    return run;
   }));
   if(closed)return;
   if(runs.every(r=>r.status==='completed'&&r.conclusion==='success')){set('passed','Pass');return;}
   if(runs.some(r=>r.status==='completed'&&r.conclusion!=='success')){set('failed','Δεν πέρασαν όλοι');return;}
   set('pending','Οι έλεγχοι GitHub τρέχουν…');
   if(attempt<5)timer=schedule(refresh,60000);
  }catch{if(!closed)set('unknown','Το GitHub δεν απάντησε');}
 }
 set('loading','Έλεγχος από GitHub…');
 void refresh();
 return ()=>{closed=true;if(timer!==undefined)cancel(timer);};
}
export async function showSiteRating(api=request,{manual=false,opener,onError=()=>{}}={}){
 if(document.querySelector('[data-site-rating]'))return;
 let snapshot;
 try{snapshot=await api('status');}catch(e){if(manual)onError(e);return;}
 if(!snapshot||typeof snapshot.liked!=='boolean'||document.querySelector('[data-site-rating]'))return;
 const initialVoted=Number.isInteger(snapshot.rating)&&snapshot.rating>=1&&snapshot.rating<=5;
 if(initialVoted&&!manual)return;
 // Do not open over another dialog already on-screen.
 for(let i=0;i<20&&document.querySelector('dialog[open]');i++)await wait(250);
 if(document.querySelector('dialog[open]')||document.querySelector('[data-site-rating]'))return;
 const host=document.createElement('div');host.dataset.siteRating='';
 const shadow=host.attachShadow({mode:'open'});
 const css=document.createElement('link');css.rel='stylesheet';
 css.href=new URL('../../styles/site-rating.css?v=1',import.meta.url);
 const ready=new Promise(resolve=>{
  css.addEventListener('load',()=>resolve(true),{once:true});
  css.addEventListener('error',()=>resolve(false),{once:true});
 });
 shadow.append(css);
 const template=document.createElement('template');template.innerHTML=markup;
 shadow.append(template.content);
 document.body.append(host);
 if(!await Promise.race([ready,wait(3000).then(()=>false)])||document.querySelector('dialog[open]')){host.remove();return;}
 const get=id=>shadow.getElementById(id);
 const dialog=get('card'),form=get('rating'),ratings=get('ratings'),submit=get('submit'),stats=get('stats'),thanks=get('thanks'),
  like=get('like'),close=get('close'),feedback=get('rating-error');
 const theme=()=>{host.dataset.theme=document.documentElement.dataset.theme==='light'?'light':'dark'};
 const observer=new MutationObserver(theme);observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});theme();
 let selected=initialVoted?snapshot.rating:0,busy=false,voted=initialVoted,liked=snapshot.liked,totals=initialVoted?snapshot.totals:null,closeTimer;
 if(initialVoted)thanks.textContent='Η αξιολόγησή σου: '+formatScore(snapshot.rating);
 const buttons=Array.from({length:5},(_,i)=>{
  const button=document.createElement('button');button.type='button';button.className='star';button.setAttribute('role','radio');
  button.setAttribute('aria-label',(i+1)+(i===0?' αστέρι':' αστέρια'));button.innerHTML=starSVG;
  button.addEventListener('click',()=>select(i+1));
  button.addEventListener('keydown',e=>{
   const next={Home:0,End:4,ArrowRight:(i+1)%5,ArrowDown:(i+1)%5,ArrowLeft:(i+4)%5,ArrowUp:(i+4)%5}[e.key];
   if(next===undefined||busy)return;e.preventDefault();select(next+1);buttons[next].focus();
  });
  ratings.append(button);return button;
 });
 function animate(el,cls){el.classList.remove(cls);el.getBoundingClientRect();el.classList.add(cls);}
 function select(score){
  if(voted||busy)return;const previous=selected;selected=score;paint();
  buttons.slice(score>previous?previous:score-1,score).forEach((el,i)=>{
   const icon=el.firstElementChild;icon.style.setProperty('--delay',i*24+'ms');animate(icon,'stagger');
  });
 }
 function paint(){
  buttons.forEach((b,i)=>{b.setAttribute('aria-checked',String(i===selected-1));b.classList.toggle('selected',i<selected);b.tabIndex=i===Math.max(0,selected-1)?0:-1;});
  ratings.hidden=voted;get('question').hidden=voted;submit.hidden=voted;submit.disabled=!selected||busy||voted;
  get('confirmation').hidden=!voted;
  stats.textContent=totals&&totals.ratings>0?fmt.format(totals.average)+'/5 · '+integer.format(totals.ratings)+' '+(totals.ratings===1?'αξιολόγηση':'αξιολογήσεις')+' · '+integer.format(totals.likes)+' '+(totals.likes===1?'like':'likes'):'';
  like.setAttribute('aria-pressed',String(liked));like.setAttribute('aria-disabled',String(liked||busy));
 }
 async function mutate(action){
  if(busy||!dialog.open)return;busy=true;feedback.textContent='';paint();
  try{
   const next=await api(action,selected);
   if(action==='rate'&&(!Number.isInteger(next.rating)||!next.totals))throw Error();
   if(action==='like'&&next.liked!==true)throw Error();
   liked=next.liked;voted=Number.isInteger(next.rating);totals=voted?next.totals:null;
   if(voted){clearTimeout(closeTimer);close.hidden=false;}
   busy=false;paint();
   if(voted&&action==='rate'&&dialog.open){thanks.focus();animate(get('confirmation'),'celebrate');}
  }catch{busy=false;paint();if(dialog.open)feedback.textContent='Δεν αποθηκεύτηκε. Δοκίμασε ξανά.';}
 }
 like.addEventListener('click',()=>{if(!liked)void mutate('like');});
 form.addEventListener('submit',e=>{e.preventDefault();if(!voted&&selected)void mutate('rate');});
 let stopTrust=()=>{};
 close.addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{clearTimeout(closeTimer);stopTrust();observer.disconnect();host.remove();opener?.focus();},{once:true});
 paint();close.hidden=!manual;dialog.showModal();
 (initialVoted?thanks:buttons[0]).focus();stopTrust=paintTrust(get('trust-pass'));
 if(!manual)closeTimer=setTimeout(()=>{if(dialog.open)close.hidden=false;},7000);
}
function formatScore(value){return integer.format(value)+'/5';}
function boot(){
 const trigger=document.querySelector('[data-open-site-rating]');
 const status=document.querySelector('[data-site-rating-status]');
 let signedIn=false;try{signedIn=localStorage.getItem('ekab.account.session-hint')==='yes';}catch{}
 if(new URLSearchParams(location.search).get('login')==='success')signedIn=true;
 if(trigger){trigger.addEventListener('click',async()=>{
   if(trigger.disabled)return;
   if(status){status.hidden=true;status.textContent='';}
   trigger.disabled=true;
   try{await showSiteRating(request,{manual:true,opener:trigger,onError:e=>{
    if(!status)return;
    const needsLogin=e?.code===401||e?.message==='login-required';
    status.textContent=needsLogin?'Συνδέσου στον λογαριασμό σου για να αξιολογήσεις.':'Η αξιολόγηση δεν είναι διαθέσιμη αυτή τη στιγμή.';
    status.hidden=false;
   }});}finally{trigger.disabled=false;}
 });}
 if(signedIn)void showSiteRating();
}
boot();

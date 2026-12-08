/* Weekly question on the home page: «Πόσο σε βοήθησε η εφαρμογή αυτή την εβδομάδα;» 1–5 and an optional
   comment. Shown once per week, only to students who studied on at least two days, until answered or put off
   with «Όχι τώρα». Sent through the same channel as «Αναφορά λάθους»; nothing about the student is sent. */
import {postReport} from './report.mjs?v=2';
const KEY='ekab.feedback.week.v1';
const get=k=>{try{return localStorage.getItem(k)}catch{return null}};
const set=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};

/** ISO week, e.g. 2026-W49. */
export function isoWeek(d=new Date()){
 const t=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));const day=t.getUTCDay()||7;
 t.setUTCDate(t.getUTCDate()+4-day);const y=t.getUTCFullYear(),w=Math.ceil(((t-Date.UTC(y,0,1))/86400000+1)/7);
 return y+'-W'+String(w).padStart(2,'0');
}
function due(){
 if(get(KEY)===isoWeek())return false;
 let days=[];try{days=JSON.parse(get('ekab.study.days.v1')||'[]')}catch{}
 return Array.isArray(days)&&days.length>=2;
}
function mount(){
 const after=document.querySelector('main section[aria-labelledby="cont-h"]');
 if(!after||!due()||document.getElementById('weekly'))return;
 const box=document.createElement('section');box.id='weekly';box.className='b-section b-weekly';box.setAttribute('aria-labelledby','weekly-h');
 box.innerHTML=`<div class="b-weekly-card">
  <h2 id="weekly-h">Πόσο σε βοήθησε η εφαρμογή αυτή την εβδομάδα;</h2>
  <div class="b-weekly-rate" role="radiogroup" aria-label="Από 1 (καθόλου) έως 5 (πολύ)">${[1,2,3,4,5].map(n=>`<button type="button" role="radio" aria-checked="false" data-r="${n}">${n}</button>`).join('')}</div>
  <p class="b-weekly-ends"><span>Καθόλου</span><span>Πολύ</span></p>
  <div class="b-weekly-more" hidden><label for="weekly-t">Τι να βελτιώσουμε; (προαιρετικά)</label><textarea id="weekly-t" rows="3" maxlength="1500"></textarea></div>
  <p class="b-weekly-msg" role="status" aria-live="polite"></p>
  <div class="b-weekly-act"><button type="button" class="b-btn ghost" data-later>Όχι τώρα</button><button type="button" class="b-btn" data-send disabled>Αποστολή</button></div>
 </div>`;
 after.after(box);
 let rating=0;
 const msg=box.querySelector('.b-weekly-msg'),send=box.querySelector('[data-send]');
 box.querySelector('.b-weekly-rate').addEventListener('click',e=>{const b=e.target.closest('[data-r]');if(!b)return;rating=+b.dataset.r;
  for(const x of box.querySelectorAll('[data-r]'))x.setAttribute('aria-checked',String(x===b));
  box.querySelector('.b-weekly-more').hidden=false;send.disabled=false});
 box.querySelector('[data-later]').onclick=()=>{set(KEY,isoWeek());box.remove()};
 send.onclick=async()=>{
  send.disabled=true;msg.textContent='Αποστολή…';
  try{await postReport({kind:'feedback',rating,week:isoWeek(),text:box.querySelector('#weekly-t').value.trim(),page:'index.html'});
   set(KEY,isoWeek());box.querySelector('.b-weekly-card').innerHTML='<h2 id="weekly-h">Ευχαριστούμε</h2><p class="b-weekly-msg">Η γνώμη σου στάλθηκε. Θα σε ξαναρωτήσουμε την επόμενη εβδομάδα.</p>';
   setTimeout(()=>box.remove(),4000);
  }catch(err){msg.textContent=err.message||'Δεν στάλθηκε. Δοκίμασε ξανά σε λίγο.';send.disabled=false}
 };
}
if(document.readyState==='loading')addEventListener('DOMContentLoaded',mount,{once:true});else mount();

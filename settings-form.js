/* ΕΚΑΒ Σπουδή — settings forms (test setup pages).
   A <select data-seg> with a few short choices is shown as a segmented control (Liquid Glass), the way iOS
   shows a small set of options. The select stays in the page as the single source of truth: the page's own
   code keeps reading and setting it; a tap sets its value and fires 'change'. */
(function(){
 'use strict';
 const syncs=[];
 // buttons such as 'Καθαρισμός' set the selects in code without an event: re-sync after every tap
 document.addEventListener('click',()=>setTimeout(()=>syncs.forEach(f=>f()),0),true);
 function build(select){
  if(select.dataset.segReady)return;select.dataset.segReady='1';
  const label=document.querySelector('label[for="'+select.id+'"]');
  const group=document.createElement('div');group.className='b-fseg';group.setAttribute('role','radiogroup');
  if(label){label.id=label.id||select.id+'-label';group.setAttribute('aria-labelledby',label.id);label.removeAttribute('for')}
  const buttons=[...select.options].map(o=>{
   const b=document.createElement('button');b.type='button';b.setAttribute('role','radio');b.dataset.value=o.value;
   b.textContent=o.dataset.s||o.textContent.trim();if(b.textContent!==o.textContent.trim())b.title=o.textContent.trim();
   b.addEventListener('click',()=>{if(select.value===o.value)return;select.value=o.value;select.dispatchEvent(new Event('change',{bubbles:true}));sync()});
   return b});
  group.append(...buttons);
  group.addEventListener('keydown',e=>{
   const i=buttons.indexOf(document.activeElement);if(i<0)return;
   const d=e.key==='ArrowRight'||e.key==='ArrowDown'?1:e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:0;if(!d)return;
   e.preventDefault();const n=buttons[(i+d+buttons.length)%buttons.length];n.focus();n.click()});
  function sync(){for(const b of buttons){const on=b.dataset.value===select.value;b.setAttribute('aria-checked',on?'true':'false');b.tabIndex=on?0:-1}}
  select.addEventListener('change',sync);syncs.push(sync);
  select.before(group);select.hidden=true;select.setAttribute('aria-hidden','true');select.tabIndex=-1;
  sync();
  // page code may restore a saved value without an event
  setTimeout(sync,0);window.addEventListener('load',sync,{once:true});setTimeout(sync,1200);
 }
 function run(){document.querySelectorAll('select[data-seg]').forEach(build)}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
})();

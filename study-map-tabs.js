/* Επίσημο εγχειρίδιο ανά μάθημα: one semester at a time (Α΄ Β΄ Γ΄ Δ΄ segmented, glass) instead of four stacked
   lists, so the page fits in one screen. The last semester chosen is remembered on the device. */
(function(){
 'use strict';
 const main=document.querySelector('.study-map-main');if(!main)return;
 const heads=[...main.querySelectorAll(':scope>h2')].filter(h=>h.nextElementSibling?.matches('ul.map-list'));if(heads.length<2)return;
 const KEY='ekab.studymap.sem';let saved=0;try{saved=Number(localStorage.getItem(KEY))||0}catch{}
 const seg=document.createElement('div');seg.className='b-seg b-map-seg';seg.setAttribute('role','tablist');seg.setAttribute('aria-label','Εξάμηνο');
 const panels=heads.map((h,i)=>{const list=h.nextElementSibling;list.id='mapSem'+i;list.setAttribute('role','tabpanel');list.setAttribute('aria-label',h.textContent.trim());h.hidden=true;
  const b=document.createElement('button');b.type='button';b.setAttribute('role','tab');b.id='mapTab'+i;b.setAttribute('aria-controls',list.id);b.textContent=h.textContent.trim().replace(/\s*εξάμηνο$/,'');seg.append(b);return [b,list]});
 const show=i=>{panels.forEach(([b,l],j)=>{const on=i===j;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;l.hidden=!on});try{localStorage.setItem(KEY,String(i))}catch{}};
 seg.addEventListener('click',e=>{const b=e.target.closest('[role=tab]');if(b)show(panels.findIndex(([x])=>x===b))});
 seg.addEventListener('keydown',e=>{const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(!d)return;const i=panels.findIndex(([b])=>b.getAttribute('aria-selected')==='true'),n=(i+d+panels.length)%panels.length;show(n);panels[n][0].focus()});
 heads[0].before(seg);show(Math.min(Math.max(saved,0),panels.length-1));
})();

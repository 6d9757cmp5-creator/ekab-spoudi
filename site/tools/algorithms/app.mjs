/* Αλγόριθμοι ERC 2025 (algorithms.html): the seminar steps of tools/seminars/seminar-tracks.js as one vertical
   flow per seminar. Each step shows what to do; «Γιατί» and «Πρόσεξε» open on tap. Educational order of the
   ERC 2025 material, not an ΕΚΑΒ protocol; the sources of each seminar are listed under the flow. */
const $=s=>document.querySelector(s);
const esc=t=>String(t??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const KEY='ekab.algorithms.tab.v1';
const tracks=window.EkabSeminarTracks||[];
const root=$('#alg'),seg=$('#algSeg');

function flow(t){
 const src=(t.sources||[]).map(s=>/^https:\/\//.test(s)?`<a href="${esc(s)}" target="_blank" rel="noopener noreferrer">${esc(new URL(s).hostname)}<span class="sr-only"> (ανοίγει σε νέα καρτέλα)</span></a>`:esc(s)).join(' · ');
 return `<p class="alg-sub">${esc(t.subtitle)} · ${esc(t.guidelines||'ERC 2025')}</p>
 <ol class="alg-flow">${t.units.map((u,i)=>`<li class="alg-step">
  <span class="alg-n" aria-hidden="true">${i+1}</span>
  <div class="alg-card"><b>${esc(u[0])}</b><p>${esc(u[2])}</p>
   <details><summary>Γιατί και τι προσέχεις</summary><p>${esc(u[1])}</p><p class="alg-warn">${esc(u[3])}</p></details></div>
 </li>`).join('')}</ol>
 <div class="alg-actions"><a class="sim-link" href="seminar-prep.html?section=study#${esc(t.id)}">Μελέτη ${esc(t.name)}</a><a class="sim-link" href="seminar-prep.html?section=practice#${esc(t.id)}">Ερωτήσεις ${esc(t.name)}</a></div>
 <p class="alg-src">Πηγές: ${src}</p>`;
}
function show(id,focus){
 const t=tracks.find(x=>x.id===id)||tracks[0];if(!t)return;
 for(const b of seg.querySelectorAll('[role=tab]')){const on=b.dataset.id===t.id;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;if(on&&focus)b.focus()}
 root.innerHTML=flow(t);root.setAttribute('aria-labelledby','alg-tab-'+t.id);
 try{localStorage.setItem(KEY,t.id)}catch{}
 const u=new URL(location.href);u.hash=t.id;history.replaceState(null,'',u);
}
if(!tracks.length){root.innerHTML='<p class="sim-wait">Οι αλγόριθμοι δεν φόρτωσαν. Δοκίμασε ξανά.</p>'}
else{
 seg.innerHTML=tracks.map(t=>`<button type="button" role="tab" id="alg-tab-${esc(t.id)}" data-id="${esc(t.id)}" aria-controls="alg" aria-selected="false">${esc(t.name.replace('/AED',''))}</button>`).join('');
 seg.addEventListener('click',e=>{const b=e.target.closest('[role=tab]');if(b)show(b.dataset.id)});
 seg.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;const ids=tracks.map(t=>t.id),cur=ids.indexOf(seg.querySelector('[aria-selected=true]')?.dataset.id);show(ids[(cur+(e.key==='ArrowRight'?1:-1)+ids.length)%ids.length],true)});
 let start=location.hash.slice(1);try{if(!tracks.some(t=>t.id===start))start=localStorage.getItem(KEY)||''}catch{}
 show(start);
}

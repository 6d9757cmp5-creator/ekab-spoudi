/* EKAB Spoudi: one bilingual predictive search for the whole public app, plus expandable general medical lexicon. */
(function(){
'use strict';
if(window.__ekabGlobalToolsLoaded)return;
window.__ekabGlobalToolsLoaded=true;
/* Shared notification UI on every page already loading the common utilities. */
const ekabToolRoot=new URL('./',document.currentScript?.src||document.baseURI);
if(!document.querySelector('[data-ekab-notice-css]')){
 const css=document.createElement('link');css.rel='stylesheet';
 css.href=new URL('ui-components/notification-center.css?v=1',ekabToolRoot).href;
 css.dataset.ekabNoticeCss='1';document.head.append(css);
}
if(!document.querySelector('[data-ekab-notice-js]')){
 const script=document.createElement('script');
 script.src=new URL('ui-components/notification-center.js?v=1',ekabToolRoot).href;
 script.dataset.ekabNoticeJs='1';script.defer=true;document.head.append(script);
}

const normalize=value=>String(value||'').replace(/₂/g,'2').replace(/₃/g,'3').replace(/₄/g,'4').replace(/µ/g,'μ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('el').replace(/ς/g,'σ').trim();
const el=(tag,cls,content)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(content!==undefined)n.textContent=content;return n};
const fetchJson=async url=>{const r=await fetch(url,{cache:'no-cache'});if(!r.ok)throw Error(url+' HTTP '+r.status);return r.json()};
let searchCache=null,glossaryCache=null;
const FILES=['saek-search-A.json','saek-search-B.json','saek-search-C.json','saek-search-D.json','official_questions.json','app-pages-search-1.json','app-pages-search-2.json','app-pages-search-3.json','extra-exercises-search.json','farmaka-search.json'];
const LEXICON_CATEGORY='Υγιεινή και επιδημιολογία';
function lexiconTerm(item){
 const greek=item.el||[];
 return {term:greek[0]||item.en,en:item.en,category:LEXICON_CATEGORY,aliases:[...greek.slice(1),...(item.enAliases||[])],
  definition:item.definition||(item.see?'Βλέπε: '+item.see:'')};
}
async function loadGlossary(){
 if(!glossaryCache)glossaryCache=Promise.all([
  fetchJson('medical-terms.json?v=27.1.62').then(o=>o.items||[]),
  // The reviewed glossary must keep working even if the larger lexicon cannot load.
  fetchJson('medical-lexicon.json?v=1').then(o=>(o.items||[]).map(lexiconTerm)).catch(()=>[])
 ]).then(([terms,lexicon])=>[...terms,...lexicon]).catch(e=>{glossaryCache=null;throw e});
 return glossaryCache;
}
function entries(parts){
 const results=[];
 results.push({kind:'seminar',title:'PHTLS · Προετοιμασία τραύματος',subtitle:'Σεμινάρια · Προετοιμασία PHTLS',preview:'Εκπαιδευτικό πρόγραμμα μελέτης προνοσοκομειακής αντιμετώπισης τραύματος.',href:'pages/practice/seminar-prep.html',searchText:'PHTLS trauma trauma-preparation τραύμα προνοσοκομειακή αντιμετώπιση τραυματία σεμινάριο',keywords:'PHTLS σεμινάριο τραύμα trauma'});
 for(let i=0;i<4;i++){
  for(const ch of parts[i]?.items||[]){
   results.push({kind:'saek',title:ch.chapterTitle,subtitle:'ΣΑΕΚ · '+ch.semester+'΄ εξάμηνο · '+ch.course,preview:ch.preview||'',href:ch.href,searchText:ch.searchText||'',keywords:ch.course+' '+ch.chapter+' '+ch.semester});
  }
 }
 for(const q of Array.isArray(parts[4])?parts[4]:[]){
  results.push({kind:'eoppep',title:q.question,subtitle:'ΕΟΠΠΕΠ · Ομάδα '+q.group+' · '+q.number,preview:'Ενδεικτική απάντηση διαθέσιμη στο αναγνωστήριο',href:'pages/study/theory.html?question='+encodeURIComponent(q.id),searchText:(q.answer||'').slice(0,3300),keywords:[q.id,q.number,q.group,q.studyTopic].join(' ')});
 }
 // 9: pharmacology cards (built from the drug catalog by tools/pharmacology/build-search.mjs).
 for(let i=5;i<=9;i++)for(const p of parts[i]?.items||[]){
  if(!/^(?:[a-z0-9][a-z0-9_-]*\.html)(?:[?#][\w%=&#.-]+)?$/i.test(p.href))continue;
  results.push({kind:p.kind==='practice'?'practice':p.kind==='practical'?'practical':'page',title:p.title,subtitle:p.subtitle||'Ενότητα εφαρμογής',preview:p.preview||'',href:p.href,searchText:p.searchText||'',keywords:p.kind||''});
 }
 return results;
}
async function loadSearch(){
 if(!searchCache){
  searchCache=Promise.allSettled(FILES.map(fetchJson)).then(rs=>{
   if(!rs[0]||!rs[4]||rs[4].status!=='fulfilled')throw Error('Η τράπεζα ΕΟΠΠΕΠ δεν φορτώθηκε');
   const parts=rs.map(r=>r.status==='fulfilled'?r.value:null);
   const data=entries(parts);
   if(data.length<560)throw Error('Ελλιπές ευρετήριο: '+data.length+' αποτελέσματα');
   return data;
  }).catch(e=>{searchCache=null;throw e});
 }
 return searchCache;
}
const weight={saek:4,eoppep:4,seminar:5,practical:3,practice:3,page:2};
// Abbreviations and spellings students use for the same thing (single words, matched like the query).
const SYNONYMS=[['gcs','glasgow','γλασκωβη'],['καρπα','cpr','αναζωογονηση'],['αεα','aed','απινιδωτης','απινιδωτη'],
 ['αδρεναλινη','επινεφρινη','adrenaline','epinephrine'],['ηκγ','ecg','ηλεκτροκαρδιογραφημα'],['stemi','εμφραγμα'],
 ['αεε','εγκεφαλικο','stroke'],['ταχυκαρδια','tachycardia'],['βραδυκαρδια','bradycardia'],['avpu','επιπεδο συνειδησης']];
let synonymIndex=null;
function alternatives(word){
 if(!synonymIndex){synonymIndex=new Map();for(const group of SYNONYMS){const g=group.map(normalize);for(const w of g)synonymIndex.set(w,g)}}
 return synonymIndex.get(word)||[word];
}
function find(query,data){
 const needle=normalize(query);
 if(!needle)return [];
 const words=needle.split(/\s+/).filter(Boolean);
 if(!words.length)return [];
 const scored=[];
 for(const item of data){
  const t=normalize(item.title),sub=normalize(item.subtitle),keys=normalize(item.keywords),body=normalize(item.searchText),prev=normalize(item.preview);
  const full=t+' '+sub+' '+keys+' '+body+' '+prev;
  if(!words.every(w=>alternatives(w).some(a=>full.includes(a))))continue;
  let score=weight[item.kind]||0;
  if(t===needle)score+=250;
  if(t.startsWith(needle))score+=145;
  if(keys.split(/\s+/).includes(needle))score+=110;
  for(const word of words.flatMap(alternatives)){
   if(t.includes(word))score+=52;
   if(keys.includes(word))score+=31;
   if(sub.includes(word))score+=20;
   if(prev.includes(word))score+=10;
   if(body.includes(word))score+=3;
  }
  scored.push({item,score});
 }
 scored.sort((a,b)=>b.score-a.score||a.item.title.localeCompare(b.item.title,'el'));
 return scored.map(x=>x.item);
}
function pickDiverse(found,limit){
 const list=[],used=new Set(),bucket={};
 for(const entry of found){
  if(list.length>=limit)break;
  if((bucket[entry.kind]||0)>=4)continue;
  list.push(entry);used.add(entry);bucket[entry.kind]=(bucket[entry.kind]||0)+1;
 }
 for(const entry of found){if(list.length>=limit)break;if(!used.has(entry))list.push(entry)}
 return list;
}
window.EkabGlobalSearch={async query(query,category='Όλα'){
 let found=find(query,await loadSearch());
 if(category==='Μαθήματα')found=found.filter(item=>item.kind==='saek');
 else if(category==='Ερωτήσεις')found=found.filter(item=>item.kind==='eoppep');
 else if(category==='Σεμινάρια')found=found.filter(item=>item.kind==='seminar');
 else if(category==='Φάρμακα')found=found.filter(item=>item.href.startsWith('pages/toolbox/farmaka.html'));
 else if(category==='Εργαλεία')found=found.filter(item=>['practice','practical'].includes(item.kind)||(item.kind==='page'&&!item.href.startsWith('pages/toolbox/farmaka.html')));
 return pickDiverse(found,30);
},
// Quick results in the top bar: a few per group, so one kind of result does not crowd out the rest.
async groups(query,per=3){
 const found=find(query,await loadSearch()),drug=i=>String(i.href||'').startsWith('pages/toolbox/farmaka.html');
 return [['Μαθήματα',i=>['saek','seminar','practical'].includes(i.kind)],['Ερωτήσεις',i=>['eoppep','practice'].includes(i.kind)],
  ['Φάρμακα',drug],['Εργαλεία',i=>i.kind==='page'&&!drug(i)]]
  .map(([name,f])=>{const all=found.filter(f);return {name,total:all.length,items:all.slice(0,per),best:found.indexOf(all[0])}}).filter(g=>g.total)
  .sort((a,b)=>a.best-b.best); // the group holding the best match comes first
}};
window.dispatchEvent(new Event('ekab:global-search-ready'));
function mountV6Search(){
 const inputs=[...document.querySelectorAll('#globalSearch,.v6-global-search input')];
 for(const input of inputs){
  if(input.dataset.ekabInlineSearch==='ready')continue;
  const host=input.closest('.header-tools,.v6-global-topbar');if(!host)continue;
  input.dataset.ekabInlineSearch='ready';host.style.position='relative';
  const results=el('div','saek-global-results');results.hidden=true;results.setAttribute('aria-live','polite');host.append(results);
  let request=0,links=[];
  const render=()=>{
   const q=input.value.trim(),token=++request;results.replaceChildren();links=[];
   if(!q){results.hidden=true;return}
   results.append(el('p','saek-result-empty','Αναζήτηση…'));results.hidden=false;
   window.EkabGlobalSearch.query(q,'Όλα').then(found=>{
    if(token!==request||!input.isConnected)return;
    results.replaceChildren();
    if(!found.length)results.append(el('p','saek-result-empty','Δεν βρέθηκαν αποτελέσματα. Δοκίμασε άλλη λέξη.'));
    else{
     results.append(el('p','saek-result-count',found.length+' αποτελέσματα · ΕΚΑΒ Σπουδή'));
     for(const item of found.slice(0,6)){const link=resultLink(item);results.append(link);links.push(link)}
    }
    results.hidden=false;
   }).catch(()=>{if(token===request){results.replaceChildren(el('p','saek-result-empty','Η αναζήτηση δεν φορτώθηκε. Έλεγξε τη σύνδεση.'));results.hidden=false}});
  };
  input.addEventListener('input',render);input.addEventListener('focus',()=>{if(input.value.trim())render()});
  input.addEventListener('keydown',event=>{
   if(event.key==='Enter'){event.preventDefault();render()}
   if(event.key==='Escape'){results.hidden=true;links=[]}
   if(event.key==='ArrowDown'&&links.length){event.preventDefault();links[0].focus()}
  });
  document.addEventListener('pointerdown',event=>{if(!host.contains(event.target)){results.hidden=true;links=[]}});
 }
}
window.addEventListener('ekab:global-search-mounted',mountV6Search);
mountV6Search();

function resultLink(item){
 const link=el('a','saek-result-item');
 link.href=item.href;
 const icon=item.kind==='eoppep'?'❓':item.kind==='saek'?'📚':item.kind==='practical'?'🚑':'🔎';
 link.append(el('strong',null,icon+' '+item.title));
 link.append(el('small',null,item.subtitle));
 if(item.preview)link.append(el('span','saek-result-preview',item.preview));
 return link;
}
// Where "← Πίσω" leads when the page was opened directly (no page of the app to go back to).
const PARENT_PAGE=file=>/^saek-course-\d+\.html$/.test(file)||/^(saek-exams|saek-images|eclass|pdf-library|apantiseis|piges)\.html$/.test(file)?'pages/study/saek.html'
 :/^(theory|practical_exam|written_exam|supplementary_practice|exam_focus|study_map)\.html$/.test(file)?'pages/practice/eoppep.html'
 :/^(anatomia|fysiologia|diasostis|dimosia_ygeia|ektimisi|agglika)\.html$/.test(file)?({anatomia:'01',fysiologia:'02',diasostis:'03',dimosia_ygeia:'04',ektimisi:'05',agglika:'06'})[file.replace('.html','')].replace(/^/,'saek-course-')+'.html'
 :/^mentor-[a-z-]+\.html$/.test(file)?'pages/study/paramedic.html'
 :'index.html';
function installSectionNav(){
 const nav=document.querySelector('header.top .nav');if(!nav||nav.classList.contains('ekab-breadcrumb'))return;
 const file=location.pathname.split('/').pop()||'index.html';
 if(file==='index.html'){nav.remove();return}
 const names={'pages/study/theory.html':'Θεωρία ΕΟΠΠΕΠ','pages/practice/practical_exam.html':'Πρακτικό ΕΟΠΠΕΠ','pages/study/saek.html':'Κατάρτιση ΣΑΕΚ','pages/toolbox/farmaka.html':'Φαρμακολογία','pages/toolbox/search.html':'Αποτελέσματα αναζήτησης'};
 const existing=nav.querySelector('a.active')?.textContent?.trim();
 const current=names[file]||(file.startsWith('saek-course-')?'Μάθημα ΣΑΕΚ':existing||'Εκπαιδευτικό υλικό');
 const home=el('a','ekab-home-back','← Πίσω');home.href=PARENT_PAGE(file);home.addEventListener('click',event=>{try{if(history.length>1&&document.referrer&&new URL(document.referrer).origin===location.origin){event.preventDefault();history.back()}}catch{}});
 nav.className='nav ekab-breadcrumb';nav.replaceChildren(home,el('span','ekab-section-name',current));
}
function installSearch(){
 const utility=document.querySelector('header.top .utility');
 if(!utility||document.getElementById('ekabGlobalSearch'))return;
 const wrap=el('div','ekab-search-box');
 const toggle=el('button','utility-button ekab-search-toggle');
 toggle.type='button';toggle.title='Αναζήτηση σε όλη την ΕΚΑΒ Σπουδή';
 toggle.setAttribute('aria-label','Άνοιγμα γενικής αναζήτησης');
 toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls','ekabSearchPopover');
 toggle.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.6"/><path d="m16 16 4.8 4.8"/></svg>';
 const popup=el('section','ekab-search-popover');
 popup.id='ekabSearchPopover';popup.hidden=true;popup.setAttribute('role','search');
 const bar=el('div','ekab-search-head');
 bar.append(el('strong',null,'Αναζήτηση ΕΚΑΒ Σπουδή'));
 const closeBtn=el('button','ekab-search-close','×');closeBtn.type='button';closeBtn.setAttribute('aria-label','Κλείσιμο αναζήτησης');bar.append(closeBtn);
 const hint=el('p','ekab-search-hint','Πλήρης αναζήτηση σε θεωρία ΕΟΠΠΕΠ, πρακτικό, μαθήματα ΣΑΕΚ και ασκήσεις.');
 const input=el('input','ekab-search-field');
 const filter=el('select','ekab-search-filter');filter.setAttribute('aria-label','Φίλτρο κατηγορίας αναζήτησης');
 for(const [value,label] of [['all','Όλες οι κατηγορίες'],['saek','Μαθήματα ΣΑΕΚ'],['eoppep','Ερωτήσεις ΕΟΠΠΕΠ'],['practice','Ασκήσεις'],['seminar','Σεμινάρια'],['practical','Πρακτικό μέρος'],['page','Ενότητες']]){const option=el('option',null,label);option.value=value;filter.append(option)}
 input.id='ekabGlobalSearch';input.type='search';input.autocomplete='off';input.placeholder='π.χ. ΚΑΡΠΑ, αεραγωγός, Glasgow…';
 input.setAttribute('aria-label','Αναζήτηση σε όλη την εφαρμογή');
 input.setAttribute('aria-controls','ekabGlobalResults');input.setAttribute('aria-expanded','false');
 const examples=el('div','ekab-search-examples');
 examples.append(el('span',null,'Δοκίμασε:'));
 for(const term of ['ΚΑΡΠΑ','αεραγωγός','Γλασκώβη']){
  const chip=el('button','ekab-search-chip',term);chip.type='button';
  chip.addEventListener('click',()=>{input.value=term;render();input.focus()});examples.append(chip);
 }
 const results=el('div','saek-global-results');
 results.id='ekabGlobalResults';results.hidden=true;results.setAttribute('aria-live','polite');
 const all=el('a','saek-show-all','Πλήρης αναζήτηση · Όλα τα αποτελέσματα');
 all.href='pages/toolbox/search.html';
 const glossaryAction=el('button','ekab-search-glossary','Ιατρικό λεξικό · Ελληνικά / English / Σύμβολα');
 glossaryAction.type='button';
 glossaryAction.setAttribute('aria-haspopup','dialog');
 glossaryAction.setAttribute('aria-controls','medicalGlossaryDialog');
 glossaryAction.addEventListener('click',()=>{close();window.EkabOpenMedicalGlossary?.()});
 popup.append(bar,hint,input,filter,examples,results,all,glossaryAction);wrap.append(toggle,popup);utility.prepend(wrap);
 let pending=0,links=[],selected=-1;
 const pageLink=q=>{const params=new URLSearchParams();if(q)params.set('q',q);if(filter.value!=='all')params.set('type',filter.value);all.href='pages/toolbox/search.html'+(params.size?'?'+params.toString():'')};
 const close=()=>{popup.hidden=true;toggle.setAttribute('aria-expanded','false');input.setAttribute('aria-expanded','false');results.hidden=true;links=[];selected=-1};
 const open=()=>{popup.hidden=false;toggle.setAttribute('aria-expanded','true');input.focus();if(input.value.trim())render()};
 toggle.addEventListener('click',()=>popup.hidden?open():close());
 closeBtn.addEventListener('click',()=>{close();toggle.focus()});
 function draw(found,q){
  results.replaceChildren();links=[];selected=-1;
  if(!q.trim()){results.hidden=true;input.setAttribute('aria-expanded','false');return}
  if(filter.value!=='all')found=found.filter(item=>item.kind===filter.value);
  if(!found.length)results.append(el('p','saek-result-empty','Δεν βρέθηκαν αποτελέσματα. Δοκίμασε άλλη λέξη ή αγγλικό όρο.'));
  else{
   results.append(el('p','saek-result-count',found.length+' αποτελέσματα · Πρόβλεψη από τα μαθήματα'));
   for(const item of pickDiverse(found,6)){const link=resultLink(item);results.append(link);links.push(link)}
  }
  results.hidden=false;input.setAttribute('aria-expanded','true');
 }
 function render(){
  const q=input.value,token=++pending;pageLink(q.trim());
  if(!q.trim()){results.replaceChildren();results.hidden=true;input.setAttribute('aria-expanded','false');return}
  results.replaceChildren(el('p','saek-result-empty','Αναζήτηση…'));results.hidden=false;
  loadSearch().then(data=>{if(token===pending)draw(find(q,data),q)}).catch(()=>{if(token===pending){results.replaceChildren(el('p','saek-result-empty','Δεν φορτώθηκε η αναζήτηση. Έλεγξε τη σύνδεση ή ενημέρωσε την εφαρμογή.'));results.hidden=false}});
 }
 input.addEventListener('input',render);
 filter.addEventListener('change',()=>{pageLink(input.value.trim());render()});
 input.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();close();toggle.focus()}
  if(e.key==='Enter'&&input.value.trim()){e.preventDefault();render()}
  if(e.key==='ArrowDown'&&links.length){e.preventDefault();links[0].focus()}
 });
 results.addEventListener('keydown',e=>{
  const idx=links.indexOf(document.activeElement);
  if(e.key==='Escape'){e.preventDefault();close();toggle.focus()}
  if(e.key==='ArrowDown'&&links.length){e.preventDefault();links[(idx+1)%links.length].focus()}
  if(e.key==='ArrowUp'&&links.length){e.preventDefault();links[(idx-1+links.length)%links.length].focus()}
 });
 document.addEventListener('pointerdown',e=>{if(!wrap.contains(e.target))close()});
 if(location.pathname.endsWith('/search.html')){const params=new URLSearchParams(location.search),q=params.get('q');filter.value=params.get('type')||'all';if(q){input.value=q;pageLink(q)}}
}
function medNormal(value){return normalize(String(value??'').replace(/[₂]/g,'2').replace(/[₃]/g,'3').replace(/[₄]/g,'4').replace(/µ/g,'μ'))}
function findGlossary(q,terms,category){
 const query=medNormal(q),words=query.split(/\s+/).filter(Boolean);
 const shortSymbol=query.length<=2&&terms.some(t=>(t.symbols||[]).some(sym=>medNormal(sym)===query));
 return terms.map((t,id)=>{
  if(category&&t.category!==category)return null;
  const primary=[t.term,t.en].map(medNormal),secondary=[...(t.aliases||[]),...(t.symbols||[])].map(medNormal);
  const hay=[...primary,...secondary];
  if(shortSymbol&&!secondary.some(sym=>sym===query))return null;
  if(words.length&&!words.every(w=>hay.some(h=>h.includes(w))||(w.length>=4&&medNormal(t.definition).includes(w))))return null;
  let score=primary.some(x=>x===query)?180:secondary.some(x=>x===query)?160:primary.some(x=>x.startsWith(query))?125:secondary.some(x=>x.startsWith(query))?110:primary.some(x=>x.includes(query))?75:secondary.some(x=>x.includes(query))?55:0;
  if(!query)score=0;
  return {term:t,id,score};
 }).filter(Boolean).sort((a,b)=>b.score-a.score||a.term.term.localeCompare(b.term.term,'el'));
}
function installGlossary(){
 const util=document.querySelector('header.top .utility');if(document.getElementById('medicalGlossaryDialog'))return;
 // Apple palette for the dialog and the term popup (docs/DESIGN_RULES.md); the pages without the old header get it too.
 if(!document.querySelector('link[href*="styles/glossary.css"]')){const l=document.createElement('link');l.rel='stylesheet';l.href=new URL('styles/glossary.css?v=1',document.currentScript?.src||document.querySelector('script[src*="global-tools.js"]')?.src||location.href).href;document.head.append(l)}
 const btn=el('button','utility-button glossary-open');btn.type='button';btn.id='medicalGlossaryOpen';
 btn.setAttribute('aria-label','Άνοιγμα ιατρικού λεξικού — αναζήτηση όρων');
 btn.setAttribute('aria-haspopup','dialog');
 btn.setAttribute('aria-controls','medicalGlossaryDialog');
 btn.title='Ιατρικό λεξικό — αναζήτηση όρων';
 // Decorative book-with-search icon. The full explanation lives inside the dialog.
 const svgNS='http://www.w3.org/2000/svg',svg=document.createElementNS(svgNS,'svg');
 svg.setAttribute('viewBox','0 0 28 28');svg.setAttribute('fill','none');
 svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.75');
 svg.setAttribute('stroke-linejoin','round');svg.setAttribute('stroke-linecap','round');
 svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
 const draw=(tag,attrs)=>{const node=document.createElementNS(svgNS,tag);for(const [key,val] of Object.entries(attrs))node.setAttribute(key,String(val));svg.append(node)};
 draw('path',{d:'M13.3 7.4C10.6 5.9 7.5 5.6 4 6v14c3.5-.4 6.6-.1 9.3 1.4V7.4Zm0 0C16 5.9 19.2 5.6 22.5 6v7.2'});
 draw('path',{d:'M13.3 7.4v14M5.7 9.1c2.2-.1 4 .1 5.6.9M5.7 12c2.2-.1 4 .1 5.6.9'});
 draw('circle',{cx:'20.7',cy:'18.6',r:'3.3'});
 draw('path',{d:'m23.1 21 2.8 2.8'});
 btn.append(svg);btn.hidden=true;btn.style.display='none';util?.append(btn);
 const dialog=el('dialog','medical-glossary-dialog');dialog.id='medicalGlossaryDialog';
 const inner=el('div','medical-glossary-inner'),head=el('div','medical-glossary-head');
 const heading=el('div');heading.append(el('h2',null,'Ιατρικό λεξικό'));
 const closeBtn=el('button','medical-glossary-close','Κλείσιμο');closeBtn.type='button';head.append(heading,closeBtn);
 const help=el('p','medical-glossary-help','Γράψε στα ελληνικά, στα αγγλικά ή με σύμβολο (SpO₂, ECG). Σε κάθε κείμενο της εφαρμογής, κράτα πατημένη μια λέξη (ή διπλό κλικ) για να δεις τι σημαίνει.');
 const search=el('input','medical-glossary-search');search.type='search';search.placeholder='π.χ. καρδιά, heart, SpO₂, ECG…';search.setAttribute('aria-label','Αναζήτηση στα ελληνικά, αγγλικά ή με σύμβολα');
 const choice=el('select','medical-glossary-select');choice.setAttribute('aria-label','Επιλογή ιατρικής κατηγορίας');
 const count=el('p','medical-glossary-count');count.setAttribute('role','status');count.setAttribute('aria-live','polite');
 const results=el('div','medical-glossary-results');
 const more=el('button','medical-glossary-more','Περισσότεροι όροι');more.type='button';more.hidden=true;
 inner.append(head,help,search,choice,count,results,more);dialog.append(inner);document.body.append(dialog);
 let terms=[],openId=null,limit=40,returnFocus=null;
 function render(){
  const matched=findGlossary(search.value,terms,choice.value);results.replaceChildren();
  count.textContent=matched.length+' αποτελέσματα · '+terms.length+' λήμματα';
  if(!matched.length){results.append(el('p','medical-no-results','Δεν βρέθηκε όρος. Δοκίμασε συνώνυμο, αγγλική ονομασία ή σύμβολο.'));more.hidden=true;return}
  for(const {term:t,id} of matched.slice(0,limit)){
   const card=el('article','medical-glossary-entry');
   const toggle=el('button','medical-glossary-term');toggle.type='button';const expanded=id===openId;
   toggle.setAttribute('aria-expanded',String(expanded));
   toggle.setAttribute('aria-label',t.term+' — '+(expanded?'Απόκρυψη':'Προβολή')+' επεξήγησης');
   const titles=el('span','medical-glossary-titles');
   titles.append(el('strong',null,t.term),el('small',null,t.en||''));
   if(t.symbols?.length)titles.append(el('span','medical-glossary-symbols',t.symbols.join(' · ')));
   const arrow=el('span','medical-glossary-arrow',expanded?'⌄':'›');arrow.setAttribute('aria-hidden','true');
   toggle.append(titles,arrow);card.append(toggle);
   if(expanded){
    const detail=el('div','medical-glossary-detail');if(t.definition)detail.append(el('p','medical-glossary-definition',t.definition));
    if(t.category)detail.append(el('p','medical-glossary-category',t.category));
    if(t.aliases?.length)detail.append(el('p','medical-glossary-aliases','Συνώνυμα / σχετικοί όροι: '+t.aliases.join(' · ')));
    if(t.image&&(/^(?:https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\/|\.\/assets\/education\/[A-Za-z0-9._-]+\.svg$)/.test(t.image.url||''))){
     const figure=el('figure','medical-glossary-figure'),img=el('img');img.src=t.image.url;img.alt=t.image.caption||('Ιατρική απεικόνιση: '+t.term);img.loading='lazy';img.decoding='async';
     img.addEventListener('error',()=>figure.replaceChildren(el('p','medical-glossary-help','Η εικόνα δεν είναι διαθέσιμη αυτή τη στιγμή.')));
     const caption=el('figcaption',null,(t.image.caption||'Εικόνα')+' · ');
     const attribution=el('a',null,(t.image.credit||'Wikimedia Commons')+' · '+(t.image.license||'Άδεια εικόνας'));
     attribution.href=t.image.page;attribution.target='_blank';attribution.rel='noopener noreferrer';caption.append(attribution);figure.append(img,caption);detail.append(figure);
    }
    if(t.source&&/^https:\/\//.test(t.source)){
     const link=el('a','medical-glossary-source',t.sourceType==='category'?'Σχετική θεματική βιβλιογραφία':'Επιστημονική πηγή');
     link.href=t.source;link.target='_blank';link.rel='noopener noreferrer';detail.append(link);
    }
    card.append(detail);
   }
   toggle.addEventListener('click',()=>{openId=expanded?null:id;render()});
   results.append(card);
  }
  more.hidden=matched.length<=limit;
  more.textContent='Περισσότεροι όροι ('+Math.min(40,matched.length-limit)+')';
 }
 function open(value){
  returnFocus=document.activeElement;
  if(typeof dialog.showModal==='function'){if(!dialog.open)dialog.showModal()}else dialog.setAttribute('open','');
  if(value)search.value=value;
  results.replaceChildren(el('p',null,'Φόρτωση ιατρικών όρων…'));
  loadGlossary().then(items=>{
   terms=items;
   choice.replaceChildren();const all=el('option',null,'Όλες οι ειδικότητες');all.value='';choice.append(all);
   for(const cat of [...new Set(items.map(x=>x.category||'Γενική ιατρική'))].sort((a,b)=>a.localeCompare(b,'el'))){const opt=el('option',null,cat);opt.value=cat;choice.append(opt)}
   limit=40;openId=null;render();
  }).catch(()=>results.replaceChildren(el('p',null,'Το λεξικό δεν φορτώθηκε. Δοκίμασε ενημέρωση της εφαρμογής.')));
  search.focus();
 }
 window.EkabOpenMedicalGlossary=open;
 document.getElementById('homeGlossaryOpen')?.addEventListener('click',()=>open());
 btn.addEventListener('click',()=>open());
 closeBtn.addEventListener('click',()=>{if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');if(returnFocus&&document.contains(returnFocus))returnFocus.focus()});
 dialog.addEventListener('click',e=>{if(e.target===dialog&&dialog.close)dialog.close()});
 search.addEventListener('input',()=>{openId=null;limit=40;render()});
 choice.addEventListener('change',()=>{openId=null;limit=40;render()});
 more.addEventListener('click',()=>{limit+=40;render()});
 const incoming=new URLSearchParams(location.search).get('medicalTerm');if(incoming)open(incoming);
 // Εργαλεία › Ιατρικό λεξικό, and any link marked data-open-glossary.
 document.addEventListener('click',e=>{const a=e.target.closest?.('[data-open-glossary]');if(a){e.preventDefault();open()}});
 if(location.hash==='#lexicon')open();
 installTermPopup(open);
}
/* Select a word (long-press on a phone, double-click on a computer): if it is a dictionary term, a small card
   shows its meaning, with «Περισσότερα» opening the dictionary at that term. */
function installTermPopup(open){
 const pop=el('div','ekab-term-pop');pop.hidden=true;pop.setAttribute('role','dialog');pop.setAttribute('aria-label','Ιατρικός όρος');
 const title=el('strong'),en=el('small'),def=el('p'),more=el('button',null,'Περισσότερα');more.type='button';
 pop.append(title,en,def,more);document.body.append(pop);
 let timer,shown='';
 const hide=()=>{pop.hidden=true;shown=''};
 const lookup=(text,terms)=>{
  const exact=findGlossary(text,terms,'').filter(x=>x.score>=110);
  if(exact.length)return exact.find(x=>x.term.definition)||exact[0];
  // Greek endings: «καρδιάς» finds «Καρδιά».
  const n=medNormal(text);if(n.length<6||/\s/.test(n))return null;
  const stem=n.slice(0,-2);
  return findGlossary(stem,terms,'').filter(x=>x.score>=110&&medNormal(x.term.term).length<=n.length+1).find(x=>x.term.definition)||null;
 };
 async function check(){
  const sel=getSelection(),text=String(sel||'').trim();
  if(!sel.rangeCount||text.length<2||text.length>40||text.split(/\s+/).length>3){if(!pop.contains(document.activeElement))hide();return}
  const node=sel.anchorNode?.nodeType===1?sel.anchorNode:sel.anchorNode?.parentElement;
  if(!node||node.closest('input,textarea,select,dialog,[contenteditable],.b-top,.ekab-term-pop'))return;
  let terms;try{terms=await loadGlossary()}catch{return}
  const hit=lookup(text,terms);if(!hit){hide();return}
  const t=hit.term;title.textContent=t.term;en.textContent=t.en&&t.en!==t.term?t.en:'';
  def.textContent=t.definition||'';def.hidden=!t.definition;
  more.onclick=()=>{hide();open(t.term)};
  const r=sel.getRangeAt(0).getBoundingClientRect();pop.hidden=false;shown=text;
  const w=pop.offsetWidth,h=pop.offsetHeight,vw=innerWidth,vh=innerHeight;
  const below=r.bottom+12+h<vh-72;
  pop.style.left=Math.max(8,Math.min(vw-w-8,r.left+r.width/2-w/2))+'px';
  pop.style.top=(below?r.bottom+12:Math.max(8,r.top-h-12))+'px';
 }
 document.addEventListener('selectionchange',()=>{clearTimeout(timer);timer=setTimeout(check,400)});
 document.addEventListener('scroll',()=>{if(shown)hide()},{passive:true,capture:true});
 document.addEventListener('pointerdown',e=>{if(!pop.contains(e.target))hide()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')hide()});
}
function showSearchPage(){
 const results=document.getElementById('globalSearchResultsPage');
 if(!results)return;
 const params=new URLSearchParams(location.search),query=params.get('q')||'',kind=params.get('type')||'all';
 const typeSelect=document.getElementById('globalSearchType');if(typeSelect){typeSelect.value=kind;typeSelect.addEventListener('change',()=>{const next=new URLSearchParams(location.search);if(typeSelect.value==='all')next.delete('type');else next.set('type',typeSelect.value);location.search=next.toString()})}
 const heading=document.getElementById('globalSearchQuery');
 if(heading)heading.textContent=query?'Αποτελέσματα για: '+query:'Αναζήτηση στην ΕΚΑΒ Σπουδή';
 const field=document.getElementById('globalSearchPageInput');
 if(field){field.value=query;if(!query)field.focus()}
 if(!query){results.replaceChildren(el('p',null,'Γράψε έναν όρο και πάτησε «Αναζήτηση».'));return}
 results.replaceChildren(el('p',null,'Φόρτωση αποτελεσμάτων…'));
 loadSearch().then(data=>{
  const found=find(query,data).filter(item=>kind==='all'||item.kind===kind);results.replaceChildren();
  const summary=el('p','global-search-summary',found.length+' αποτελέσματα στο δημόσιο εκπαιδευτικό περιεχόμενο της εφαρμογής.');
  results.append(summary);
  if(!found.length){results.append(el('p','saek-result-empty','Δεν βρέθηκε αποτέλεσμα. Δοκίμασε διαφορετική λέξη ή όρο από τα μαθήματα.'));return}
  const kinds=[['eoppep','Ερωτήσεις ΕΟΠΠΕΠ'],['saek','Κατάρτιση ΣΑΕΚ'],['seminar','Σεμινάρια'],['practical','Πρακτικό ΕΟΠΠΕΠ'],['practice','Συμπληρωματικές ασκήσεις'],['page','Ενότητες και σελίδες']];
  for(const [kind,title] of kinds){
   const matches=found.filter(x=>x.kind===kind);if(!matches.length)continue;
   const section=el('section','global-search-category'),h=el('h2',null,title+' ('+matches.length+')');
   section.append(h);
   for(const item of matches.slice(0,30))section.append(resultLink(item));
   if(matches.length>30){const more=el('button','btn compact secondary','Εμφάνιση υπολοίπων ('+(matches.length-30)+')');more.type='button';
    more.addEventListener('click',()=>{for(const x of matches.slice(30))section.insertBefore(resultLink(x),more);more.remove()});section.append(more)}
   results.append(section);
  }
 }).catch(()=>results.replaceChildren(el('p','saek-result-empty','Δεν φορτώθηκε το ευρετήριο. Έλεγξε τη σύνδεση ή ενημέρωσε την εφαρμογή.')));
}
function showExtraExercise(){
 if(!location.pathname.endsWith('pages/practice/supplementary_practice.html'))return;
 const id=new URLSearchParams(location.search).get('exercise');
 if(!id||!/^[a-z0-9-]{2,65}$/i.test(id))return;
 fetchJson('supplementary_exercises.json').then(items=>{
  const item=items.find(x=>x.id===id);if(!item)return;
  const main=document.querySelector('main');if(!main)return;
  const box=el('section','panel global-exercise-preview'),title=el('h2',null,'Αποτέλεσμα αναζήτησης · Συμπληρωματική άσκηση');
  box.append(title,el('p','eyebrow',item.category||''),el('h3',null,item.question));
  const opts=el('ol');for(const option of item.options||[]){opts.append(el('li',null,option))}
  box.append(opts,el('p','small muted','Εκπαιδευτική άσκηση · όχι αυτούσιο θέμα ΕΟΠΠΕΠ.'));
  const button=el('button','btn secondary compact','Εμφάνιση ενδεικτικής λύσης');button.type='button';
  const solution=el('p','global-exercise-answer');solution.hidden=true;
  solution.textContent=(item.options?.[item.answer]||'')+(item.explanation?' · '+item.explanation:'');
  button.addEventListener('click',()=>{solution.hidden=!solution.hidden});
  box.append(button,solution);main.insertBefore(box,main.firstChild);box.scrollIntoView({block:'start'});
 }).catch(()=>{});
}
function openCurrentChapterHash(){
 if(!/^saek-course-\d{2}\.html$/.test(location.pathname.split('/').pop()||''))return;
 const hash=location.hash;
 if(!/^#lesson-\d+$/.test(hash))return;
 const a=document.querySelector('.chapter-toc a[href="'+hash+'"]');
 if(a){a.click();document.querySelector(hash)?.scrollIntoView({block:'start'})}
}
// Short captions shown next to the header icons on wide screens (UX review #30); phones keep icons only.
const ICON_CAPTIONS={'Άνοιγμα γενικής αναζήτησης':'Αναζήτηση','Ενεργοποίηση σκοτεινού θέματος':'Θέμα','Ενεργοποίηση φωτεινού θέματος':'Θέμα','Επάγγελμα και Νομοθεσία':'Νομοθεσία','Επαφές και τηλέφωνα ΕΚΑΒ':'Επαφές','Ειδοποιήσεις':'Ειδοποιήσεις','Απόκρυψη αιωρούμενων σημειώσεων':'Σημειώσεις','Εμφάνιση αιωρούμενων σημειώσεων':'Σημειώσεις'};
function captionHeaderIcons(){for(const b of document.querySelectorAll('header.top .utility a, header.top .utility button')){const c=ICON_CAPTIONS[b.getAttribute('aria-label')||''];if(c&&!b.dataset.caption)b.dataset.caption=c}}
function init(){installSectionNav();installSearch();installGlossary();captionHeaderIcons();setTimeout(captionHeaderIcons,1500);showSearchPage();showExtraExercise();window.addEventListener('hashchange',openCurrentChapterHash)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();

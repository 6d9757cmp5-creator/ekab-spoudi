/* Shared shell for the beta pages: top bar with search, side navigation (drawer on phones), theme.
   Reading progress uses the same keys as the course pages, so both views show the same chapters as read. */
export const COURSES=[
 ['01','Ανατομία','Α',14],['02','Φυσιολογία','Α',13],['03','Ο Διασώστης – Επαγγελματίας Υγείας','Α',10],
 ['04','Βασικές Αρχές Δημόσιας Υγείας','Α',10],['05','Εισαγωγή στην Προνοσοκομειακή Εκτίμηση και Υποστήριξη του Ασθενούς','Α',14],
 ['06','Βασική Αγγλική Ορολογία Προνοσοκομειακής Φροντίδας','Α',10],['07','Τεχνικές Επικοινωνίας Επείγουσας Κλήσης','Β',11],
 ['08','Τεχνολογίες Πληροφορικής και Επικοινωνιών Προνοσοκομειακά','Β',11],['09','Ασφαλής Χειρισμός – Οδήγηση Ασθενοφόρου','Β',11],
 ['10','Επείγουσες Παθολογικές Καταστάσεις Προνοσοκομειακά','Β',17],['11','Αγγλική Ορολογία Προνοσοκομειακών Πρακτικών','Β',11],
 ['12','Προνοσοκομειακή Χρήση Φαρμάκων','Β',12],['13','Τεχνικές Λήψης Επείγουσας Κλήσης','Γ',11],
 ['14','Προνοσοκομειακή Αντιμετώπιση Τραύματος','Γ',14],['15','Διαχείριση Μαζικού Συμβάντος','Γ',13],
 ['16','Πρωτόκολλα Διαχείρισης στα Συνήθη Επείγοντα Προνοσοκομειακά Περιστατικά','Γ',13],
 ['17','Πρακτική Εφαρμογή σε Τεχνικές και Δεξιότητες Επειγόντων Παθολογικών','Δ',13],
 ['18','Πρακτική Εφαρμογή σε Τεχνικές και Δεξιότητες Αντιμετώπισης Τραύματος','Δ',13],
 ['19','Διακομιδές Ασθενών','Δ',13],['20','Ο Διασώστης/ρια στα ΤΕΠ','Δ',13]
].map(([id,title,semester,chapters])=>({id,title,semester,chapters}));

const store={get(k){try{return localStorage.getItem(k)}catch(_){return null}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v);return true}catch(_){return false}}};
export {store};
export const isRead=(c,n)=>store.get(`ekab.saek.read.v1.${c}.${n}`)==='1';
export const setRead=(c,n,on)=>{const ok=store.set(`ekab.saek.read.v1.${c}.${n}`,on?'1':null);window.dispatchEvent(new Event('ekab:progress-changed'));if(on)(window.__ekabLearnQ||=[]).push({e:'lesson_read',p:{course:String(c),chapter:Number(n)}});return ok};
export const readCount=c=>{let n=0;for(let i=1;i<=c.chapters;i++)if(isRead(c.id,i))n++;return n};
// Study days for the streak widget; the course pages outside the beta record them in theme-init.js.
export const logStudyDay=()=>{try{const d=new Date(),day=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');let days=JSON.parse(store.get('ekab.study.days.v1')||'[]');if(!Array.isArray(days))days=[];if(days[days.length-1]!==day){days=days.filter(x=>x!==day);days.push(day);store.set('ekab.study.days.v1',JSON.stringify(days.slice(-120)))}}catch(_){}};
export const esc=s=>String(s).replace(/[&<>"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));

const icon={
 home:'<path d="m3 10 9-7 9 7M5 9v12h14V9M9 21v-7h6v7"/>',
 chat:'<path d="M21 11.5c0 4.14-4.03 7.5-9 7.5-.9 0-1.77-.11-2.58-.32L5 21v-3.7C3.73 15.94 3 13.8 3 11.5 3 7.36 7.03 4 12 4s9 3.36 9 7.5z"/><path d="M9 9.5c1.5.3 3.2 2 3.5 3.5"/>',
 book:'<path d="M3 5.5A2.5 2.5 0 0 1 5.5 3H20v17H5.5A2.5 2.5 0 0 0 3 22zM3 5.5v14A2.5 2.5 0 0 1 5.5 17H20"/>',
 cert:'<circle cx="12" cy="9" r="6"/><path d="m8.5 14-1.5 7 5-3 5 3-1.5-7"/>',
 hands:'<path d="M7 11V6a2 2 0 0 1 4 0v5M11 10V4a2 2 0 0 1 4 0v7M15 9a2 2 0 0 1 4 0v5a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3.4L3 14a2 2 0 0 1 3.4-2L7 13"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4"/>',
 exam:'<path d="M9 4h6v3H9zM7 5H5v16h14V5h-2M9 12l2 2 4-4M9 17h6"/>',
 mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
 pill:'<path d="m10.5 20.5-7-7a5 5 0 0 1 7-7l7 7a5 5 0 0 1-7 7zM7 10l7 7"/>',
 siren:'<path d="M7 18v-6a5 5 0 0 1 10 0v6M5 21h14v-3H5zM12 3v2M4.2 6.2l1.4 1.4M19.8 6.2l-1.4 1.4"/>',
 ecg:'<path d="M3 12h4l2-5 4 10 2-5h6"/>',
 phone:'<path d="M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 3.1 5.2 2 2 0 0 1 5.1 3h3a2 2 0 0 1 2 1.7l.5 3.1a2 2 0 0 1-.6 1.8L8.5 11a16 16 0 0 0 4.4 4.4l1.6-1.5a2 2 0 0 1 1.7-.6l3.1.5a2 2 0 0 1 1.7 2z"/>',
 play:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
 image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 17-5-5-9 8"/>',
 chart:'<path d="M4 19V5M4 19h17M7 15l4-4 3 2 6-7"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
 tools:'<path d="M4 7h16M4 12h10M4 17h7"/><circle cx="18" cy="12" r="2"/><circle cx="15" cy="17" r="2"/>',
 user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
 globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
 cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
 lexicon:'<path d="M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2zM4 5v16M9 8h7M9 12h5"/>',
 menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',
 close:'<path d="M6 6l12 12M18 6 6 18"/>',
 moon:'<path d="M20.5 14.5A8.7 8.7 0 0 1 9.5 3.5 8.8 8.8 0 1 0 20.5 14.5Z"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'
};
export const svg=n=>`<svg viewBox="0 0 24 24" aria-hidden="true">${icon[n]}</svg>`;

const NAV=[['index.html','home','Αρχική'],['pages/study/study.html','book','Μελέτη'],['pages/practice/practice.html','target','Εξάσκηση'],['pages/toolbox/tools.html','tools','Εργαλεία'],['pages/you/progress-v6.html','chart','Εσύ']];
// Pages that sit inside a section light up that section in the menu and the tab bar.
const SECTION={'pages/practice/global-standard.html':'pages/you/progress-v6.html','pages/practice/supplementary_practice.html':'pages/practice/practice.html','pages/labs/mentor-oral.html':'pages/practice/practice.html','pages/labs/mentor-airway.html':'pages/practice/practice.html','pages/labs/mentor-vitals.html':'pages/practice/practice.html','pages/labs/mentor-auscultation.html':'pages/practice/practice.html','pages/labs/mentor-equipment.html':'pages/practice/practice.html','pages/labs/mentor-handover.html':'pages/practice/practice.html','pages/study/theory.html':'pages/study/study.html','pages/practice/written_exam.html':'pages/practice/practice.html','pages/practice/exam_focus.html':'pages/practice/practice.html','pages/study/study_map.html':'pages/study/study.html','pages/practice/eoppep.html':'pages/study/study.html','pages/practice/seminar-prep.html':'pages/study/study.html','pages/toolbox/profession-law.html':'pages/toolbox/tools.html','pages/labs/mentor-library.html':'pages/study/study.html','pages/toolbox/pdf-library.html':'pages/study/study.html','pages/study/eclass.html':'pages/study/study.html','pages/info/manual.html':'pages/study/study.html','ui-tools/anatomy-3d/index.html':'pages/toolbox/tools.html','pages/labs/mentor-ecg.html':'pages/practice/practice.html','pages/study/courses.html':'pages/study/study.html','pages/study/chapter.html':'pages/study/study.html','pages/study/saek.html':'pages/study/study.html','pages/study/saek-videos.html':'pages/study/study.html','pages/study/saek-images.html':'pages/study/study.html',
 'pages/practice/saek-exams.html':'pages/practice/practice.html','pages/practice/practical_exam.html':'pages/study/study.html','pages/labs/mentor-oral.html':'pages/practice/practice.html',
 'pages/toolbox/farmaka.html':'pages/toolbox/tools.html','pages/toolbox/protocols.html':'pages/study/study.html','pages/toolbox/contacts.html':'pages/toolbox/tools.html',
 'pages/study/study-plan.html':'pages/toolbox/tools.html','pages/you/subscription.html':'pages/you/progress-v6.html','pages/info/legal.html':'pages/you/progress-v6.html','pages/practice/exam-sim.html':'pages/practice/practice.html','pages/practice/flashcards.html':'pages/practice/practice.html','pages/toolbox/algorithms.html':'pages/study/study.html','pages/toolbox/leaderboard.html':'pages/you/progress-v6.html'};

const norm=s=>String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/ς/g,'σ');

function applyTheme(t){
 const root=document.documentElement;
 if(t==='dark'||t==='light')root.dataset.theme=t;else delete root.dataset.theme;
}
/** Text size ('m' | 'l' | 'xl') and dyslexia-friendly text, stored as ekab.text.v1. */
export function applyText(t){
 if(!t){try{t=JSON.parse(store.get('ekab.text.v1')||'{}')}catch{t={}}}
 const root=document.documentElement;
 if(t.size==='l'||t.size==='xl')root.dataset.text=t.size;else delete root.dataset.text;
 root.classList.toggle('ekab-dys',!!t.dys);
}
applyText();
const currentTheme=()=>document.documentElement.dataset.theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');

/* An existing page inside the new shell: its own scripts and features stay; theme-init.js already loads the shared ones. */
export function legacy(current){
 document.documentElement.classList.add('b-legacy');
 shell(current,{legacy:true});
 cleanPage(); // tidy (info into ⓘ, notes to the foot) before the page is shown, so nothing moves after
 lessonReader();
 courseIntros();
 pagedReading();
 // Older pages colour some text (links, small headings) with the button blue; as text it uses the link colour instead.
 const BLUE='rgb(0, 113, 227)';
 const relink=()=>{for(const e of document.querySelectorAll('main *,footer *,body>footer')){if(e.classList.contains('b-linktext')||!e.firstChild)continue;const s=getComputedStyle(e);if(s.color===BLUE&&s.backgroundColor!==BLUE)e.classList.add('b-linktext')}};
 let rl=0;const later=()=>{clearTimeout(rl);rl=setTimeout(relink,250)};
 relink();setTimeout(relink,1500);new MutationObserver(later).observe(document.querySelector('main')||document.body,{childList:true,subtree:true});
 // Practical exam: the original pages open in the full-screen viewer.
 if(relPath()==='pages/practice/practical_exam.html')document.addEventListener('click',e=>{const b=e.target.closest('.practical-page-button');if(!b)return;e.preventDefault();e.stopImmediatePropagation();const all=[...document.querySelectorAll('.practical-page-button')];photoViewer(all.map(x=>({src:new URL(x.dataset.practicalPage,location.href).href,title:x.dataset.practicalLabel||'',caption:''})),all.indexOf(b))},true);
 // Video gallery (Βίντεο ΣΑΕΚ): the page's own player resolves the file; it is then shown in the full-screen viewer.
 if(relPath()==='pages/study/saek-videos.html')document.addEventListener('click',e=>{
  const btn=e.target.closest('.saek-video-thumb');if(!btn)return;const card=btn.closest('.saek-gallery-card');
  setTimeout(()=>{const old=document.querySelector('dialog.saek-gallery-dialog[open]'),v=old?.querySelector('video');if(!v?.src)return;
   const src=v.src;v.pause();old.close();const a=card.querySelector('.saek-gallery-card-body a');
   photoViewer([{video:src,title:card.querySelector('h2')?.textContent.trim()||'',caption:card.querySelector('.saek-gallery-card-body p')?.textContent.trim()||'',link:a?{href:a.href,text:a.textContent.trim()}:null}],0)},0);
 });
 // Image gallery (Φωτογραφίες ΣΑΕΚ): the same full-screen viewer, across the cards shown on the page.
 if(relPath()==='pages/study/saek-images.html')document.addEventListener('click',e=>{
  const btn=e.target.closest('.saek-gallery-image-button');if(!btn)return;e.preventDefault();e.stopPropagation();
  const cards=[...document.querySelectorAll('.saek-gallery-card')].filter(c=>c.offsetParent);
  photoViewer(cards.map(c=>({src:c.querySelector('img').currentSrc||c.querySelector('img').src,title:c.querySelector('h2')?.textContent.trim()||'',caption:[c.querySelector('p')?.textContent.trim(),(c.querySelector('img').alt||'').split('. ').slice(1).join('. ')].filter(Boolean).join(' · '),alt:c.querySelector('img').alt||''})),cards.indexOf(btn.closest('.saek-gallery-card')));
 },true);

}

// Site root (where this file lives): links work from pages in sub-folders too.
const ROOT=new URL('./',import.meta.url);
const at=h=>/^(https?:|#|mailto:|tel:|data:)/.test(h)?h:new URL(String(h).replace(/^\.\//,''),ROOT).href;
const relPath=()=>location.pathname.startsWith(ROOT.pathname)?location.pathname.slice(ROOT.pathname.length)||'index.html':location.pathname.split('/').pop()||'index.html';

export function shell(current,opts={}){
 applyTheme(store.get('ekab.theme.v1'));
 const here=relPath();
 const top=document.createElement('header');top.className='b-top';
 top.innerHTML=`<button class="b-icon b-menu" type="button" aria-label="Άνοιγμα μενού" aria-expanded="false" aria-controls="b-side">${svg('menu')}</button>
 <a class="b-brand" href="${at('index.html')}" aria-label="ΕΚΑΒ Σπουδή, αρχική"><img src="${at('media/icon.svg')}" alt=""><span>ΕΚΑΒ Σπουδή</span></a><a class="b-verified" href="https://github.com/6d9757cmp5-creator/ekab-spoudi/actions/workflows/site-checks.yml" target="_blank" rel="noopener noreferrer" title="Οι αυτόματοι έλεγχοι της εφαρμογής"><span aria-hidden="true">✓</span> Ελεγμένο</a>
 <div class="b-search" role="search">${svg('search')}<label class="sr-only" for="b-q">Αναζήτηση σε όλη την εφαρμογή</label>
  <input id="b-q" type="search" role="combobox" aria-autocomplete="list" placeholder="Αναζήτηση σε όλη την εφαρμογή" autocomplete="off" aria-controls="b-res" aria-expanded="false">
  <kbd class="b-kbd" aria-hidden="true">Ctrl K</kbd><button class="b-search-cancel" type="button">Άκυρο</button><ul class="b-results" id="b-res" role="listbox" hidden></ul></div>
 <div class="b-tools"><button class="b-icon b-search-btn" type="button" aria-label="Αναζήτηση">${svg('search')}</button><button class="b-icon" type="button" data-theme-toggle></button><a class="b-icon b-group" data-viber-community href="#" target="_blank" rel="noopener noreferrer" aria-label="Η ομάδα μαθητών στο Viber" title="Ομάδα στο Viber" hidden>${svg('chat')}</a></div>`;
 const side=document.createElement('nav');side.className='b-side';side.id='b-side';side.setAttribute('aria-label','Κύριο μενού');
 const sec=current||((here==='pages/study/theory.html'&&/mode=exam/.test(location.search))||(here==='pages/practice/seminar-prep.html'&&/section=practice/.test(location.search))?'pages/practice/practice.html':SECTION[here])||(/^saek-course-\d\d\.html$/.test(here)?'pages/study/study.html':here);
 // The five section pages need no back button (the menu and tab bar are there).
 const hub=NAV.some(([h])=>h===here);
 document.documentElement.classList.toggle('b-hubpage',hub);
 // Inner pages: "‹ Parent" at the top left, as in iOS navigation bars.
 const PARENT={'pages/practice/global-standard.html':['pages/you/progress-v6.html','Εσύ'],'pages/study/saek-videos.html':['pages/study/saek.html','ΣΑΕΚ'],'pages/study/saek-images.html':['pages/study/saek.html','ΣΑΕΚ'],'ui-tools/anatomy-3d/index.html':['pages/toolbox/tools.html','Εργαλεία'],'pages/labs/mentor-ecg.html':['pages/practice/practice.html?type=skills','Εξάσκηση'],'pages/practice/eoppep.html':['pages/study/study.html','Μελέτη'],'pages/study/theory.html':['pages/practice/eoppep.html','ΕΟΠΠΕΠ'],'pages/practice/practical_exam.html':['pages/practice/eoppep.html','ΕΟΠΠΕΠ'],'pages/practice/written_exam.html':['pages/practice/practice.html?type=eoppep','Εξάσκηση'],'pages/practice/exam_focus.html':['pages/practice/practice.html?type=eoppep','Εξάσκηση'],'pages/practice/supplementary_practice.html':['pages/practice/practice.html?type=eoppep','Εξάσκηση'],'pages/labs/mentor-oral.html':['pages/practice/practice.html?type=eoppep','Εξάσκηση'],'pages/practice/saek-exams.html':['pages/practice/practice.html?type=saek','Εξάσκηση'],'pages/labs/mentor-airway.html':['pages/practice/practice.html?type=skills','Εξάσκηση'],'pages/labs/mentor-vitals.html':['pages/practice/practice.html?type=skills','Εξάσκηση'],'pages/labs/mentor-auscultation.html':['pages/practice/practice.html?type=skills','Εξάσκηση'],'pages/labs/mentor-equipment.html':['pages/practice/practice.html?type=skills','Εξάσκηση'],'pages/labs/mentor-handover.html':['pages/practice/practice.html?type=skills','Εξάσκηση'],'pages/study/study_map.html':['pages/study/study.html?type=saek','Μελέτη']};
 let parent=PARENT[here]||(/^saek-course-\d\d\.html$/.test(here)?['pages/study/saek.html','ΣΑΕΚ']:null)||(()=>{const s=SECTION[here]||current;const n=NAV.find(([h])=>h===s);return n?[n[0],n[2]]:null})();
 const item=([href,ic,label])=>`<a href="${at(href)}"${href===sec?' aria-current="page"':''}>${svg(ic)}${label}</a>`;
 side.innerHTML=NAV.map(item).join('')+
  `<div class="b-side-sub"><a href="${at('pages/practice/global-standard.html')}"${here==='pages/practice/global-standard.html'?' aria-current="page"':''}>${svg('globe')}<span style="display:flex;flex-direction:column;line-height:1.15"><span style="font-size:11px;font-weight:600;color:var(--muted)">beta.test</span>Διεθνές πρότυπο</span></a><a href="${at('pages/study/study-plan.html')}"${here==='pages/study/study-plan.html'?' aria-current="page"':''}>${svg('cal')}Ημερολόγιο εξετάσεων</a><button type="button" class="b-side-btn" data-account-open>${svg('user')}Λογαριασμός</button></div>`+
  '';
 // Phone: the five sections as a tab bar at the bottom, within reach of the thumb.
 const tabs=document.createElement('nav');tabs.className='b-tabbar';tabs.setAttribute('aria-label','Ενότητες');
 tabs.innerHTML=NAV.map(([href,ic,label])=>`<a href="${at(href)}"${href===sec?' aria-current="page"':''}>${svg(ic)}<span>${label}</span></a>`).join('');
 const backdrop=document.createElement('button');backdrop.type='button';backdrop.className='b-backdrop';backdrop.tabIndex=-1;backdrop.setAttribute('aria-label','Κλείσιμο μενού');

 if(here==='pages/study/theory.html'&&/mode=exam/.test(location.search))parent=['pages/practice/practice.html?type=eoppep','Εξάσκηση'];
 // The EOPPEP theory page without a mode is the catalogue (its counters and per-group bars are progress, shown in Εσύ).
 if(here==='pages/study/theory.html'&&!/[?&](mode|view|question)=/.test(location.search)){location.replace(at('pages/study/theory.html?view=catalog'+location.search.replace(/^\?/,'&')));return}
 // A seminar opened from Study returns to the Study seminars tab; the old in-page list is the same as that tab.
 if(here==='pages/practice/seminar-prep.html'&&/[?&]section=practice/.test(location.search)){
  if(!/^#(bls|pbls|ils|phtls|als)$/.test(location.hash)){location.replace(at('pages/practice/practice.html?type=seminars'));return}
  addEventListener('hashchange',()=>{if(!/^#(bls|pbls|ils|phtls|als)$/.test(location.hash))location.replace(at('pages/practice/practice.html?type=seminars'))});
  parent=['pages/practice/practice.html?type=seminars','Εξάσκηση'];
 }
 if(here==='pages/practice/seminar-prep.html'&&!/[?&]section=practice/.test(location.search)){
  if(!/^#(bls|pbls|ils|phtls|als)$/.test(location.hash)){location.replace(at('pages/study/study.html?type=seminars'));return}
  addEventListener('hashchange',()=>{if(!/^#(bls|pbls|ils|phtls|als)$/.test(location.hash))location.replace(at('pages/study/study.html?type=seminars'))});
  parent=['pages/study/study.html?type=seminars','Μελέτη'];
 }
 if(!hub&&parent){
  const back=document.createElement('a');back.className='b-back';back.href=at(parent[0]);
  back.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg><span>${parent[1]}</span>`;
  back.setAttribute('aria-label','Πίσω: '+parent[1]);
  // Return to the exact place when the previous page was in the app; otherwise open the parent page.
  back.addEventListener('click',e=>{try{if(history.length>1&&document.referrer&&new URL(document.referrer).origin===location.origin){e.preventDefault();history.back()}}catch(_){}});
  top.querySelector('.b-brand').after(back);document.documentElement.classList.add('b-has-back');
 }
 document.body.prepend(top,side,backdrop);document.body.append(tabs);
 // Ομάδα στο Viber: the invite link lives in one file, so the button stays hidden until that file
 // carries it. ROOT resolves the import from a page in any folder, not only from the root.
 import(new URL('services/community/community.mjs?v=2',ROOT).href)
  .then(({linkCommunity})=>{if(!linkCommunity(top.querySelector('[data-viber-community]')))top.querySelector('[data-viber-community]')?.remove()})
  .catch(()=>top.querySelector('[data-viber-community]')?.remove());
 if(!opts.legacy)features();

 // Phone drawer
 const menu=top.querySelector('.b-menu'),phone=matchMedia('(max-width:720px)');
 const setOpen=open=>{document.documentElement.classList.toggle('b-open',open);menu.setAttribute('aria-expanded',String(open));menu.innerHTML=svg(open?'close':'menu');menu.setAttribute('aria-label',open?'Κλείσιμο μενού':'Άνοιγμα μενού');side.inert=phone.matches&&!open;if(open)side.querySelector('a')?.focus()};
 menu.addEventListener('click',()=>setOpen(!document.documentElement.classList.contains('b-open')));
 backdrop.addEventListener('click',()=>{setOpen(false);menu.focus()});
 side.addEventListener('click',e=>{if(e.target.closest('a'))setOpen(false)});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.documentElement.classList.contains('b-open')){setOpen(false);menu.focus()}});
 const sync=()=>{if(!phone.matches)setOpen(false);side.inert=phone.matches&&!document.documentElement.classList.contains('b-open')};
 phone.addEventListener('change',sync);sync();

 // Theme
 const tbtn=top.querySelector('[data-theme-toggle]');
 const paintTheme=()=>{const dark=currentTheme()==='dark';tbtn.innerHTML=svg(dark?'sun':'moon');tbtn.setAttribute('aria-label',dark?'Φωτεινό θέμα':'Σκούρο θέμα');tbtn.title=tbtn.getAttribute('aria-label')};
 tbtn.addEventListener('click',()=>{
  const next=currentTheme()==='dark'?'light':'dark';store.set('ekab.theme.v1',next);
  // Older pages also follow the class their own stylesheets use for the dark theme.
  const swap=()=>{applyTheme(next);document.body.classList.toggle('dark-mode',next==='dark');paintTheme()};
  // The new theme spreads out from the button as a circle where the browser supports it.
  if(!document.startViewTransition||matchMedia('(prefers-reduced-motion: reduce)').matches){swap();return}
  const r=tbtn.getBoundingClientRect(),root=document.documentElement.style;
  root.setProperty('--vx',r.left+r.width/2+'px');root.setProperty('--vy',r.top+r.height/2+'px');
  document.startViewTransition(swap);
 });
 paintTheme();

 // Search
 const q=top.querySelector('#b-q'),res=top.querySelector('#b-res');let sel=-1,timer;
 const close=()=>{res.hidden=true;q.setAttribute('aria-expanded','false');sel=-1};
 const ready=()=>new Promise(ok=>{const t0=Date.now();const w=()=>window.EkabGlobalSearch||Date.now()-t0>8000?ok(window.EkabGlobalSearch):setTimeout(w,100);w()});
 const target=href=>at(href||'index.html');
 const kinds={saek:'ΣΑΕΚ',eoppep:'ΕΟΠΠΕΠ',seminar:'Σεμινάριο',practical:'Πρακτικό',practice:'Εξάσκηση',page:'Σελίδα'};
 const run=async()=>{
  const v=q.value.trim();if(v.length<2){close();return}
  res.innerHTML='<li class="empty">Αναζήτηση…</li>';res.hidden=false;q.setAttribute('aria-expanded','true');
  const api=await ready();let groups=[];
  try{groups=api?(api.groups?await api.groups(v,3):[{name:'',items:(await api.query(v,'Όλα')).slice(0,10)}]):[]}catch(_){groups=[]}
  if(q.value.trim()!==v)return;
  const all=at(`search.html?q=${encodeURIComponent(v)}`);let n=0;
  // Grouped: Μαθήματα, Ερωτήσεις, Φάρμακα, Εργαλεία, three each; the full list is one tap away.
  res.innerHTML=(groups.length?groups.map(g=>(g.name?`<li class="b-res-h" role="presentation">${esc(g.name)}<span>${g.total}</span></li>`:'')+g.items.map(it=>`<li><a role="option" id="b-opt-${n++}" href="${esc(target(it.href))}"><b>${esc(it.title)}</b><span>${esc(String(it.href||'').startsWith('pages/toolbox/farmaka.html')?'':kinds[it.kind]||'')}${it.subtitle?(String(it.href||'').startsWith('pages/toolbox/farmaka.html')?'':' · ')+esc(it.subtitle):''}</span></a></li>`).join('')).join(''):`<li class="empty">${api?'Δεν βρέθηκε κάτι. Δοκίμασε άλλη λέξη.':'Η αναζήτηση δεν φορτώθηκε. Έλεγξε τη σύνδεση.'}</li>`)+
   `<li class="b-res-foot"><a role="option" id="b-opt-all" href="${all}">Όλα τα αποτελέσματα για «${esc(v)}»</a><button type="button" data-lexicon>${svg('lexicon')}Ιατρικό λεξικό</button></li>`;
  sel=-1;
 };
 res.addEventListener('click',e=>{if(e.target.closest('[data-lexicon]')){close();window.EkabOpenMedicalGlossary?.()}});
 document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openSearch()}});
 // Phones: a search icon opens the field across the whole bar; "Άκυρο" closes it.
 const openSearch=()=>{top.classList.add('b-searching');q.focus();q.select()};
 const closeSearch=()=>{top.classList.remove('b-searching');close();q.blur()};
 top.querySelector('.b-search-btn').addEventListener('click',openSearch);
 top.querySelector('.b-search-cancel').addEventListener('click',closeSearch);
 q.addEventListener('keydown',e=>{if(e.key==='Escape')closeSearch()});
 q.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(run,120)});
 q.addEventListener('focus',()=>{if(q.value.trim().length>1)run()});
 q.addEventListener('keydown',e=>{
  const opts=[...res.querySelectorAll('a')];
  if(e.key==='Escape'){close();return}
  if(!opts.length||res.hidden)return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();sel=(sel+(e.key==='ArrowDown'?1:-1)+opts.length)%opts.length;opts.forEach((o,i)=>o.setAttribute('aria-selected',String(i===sel)));q.setAttribute('aria-activedescendant',opts[sel].id)}
  if(e.key==='Enter'){e.preventDefault();(opts[sel]||opts[0]).click()}
 });
 document.addEventListener('pointerdown',e=>{if(!top.querySelector('.b-search').contains(e.target))close()});
}

// The same app features the older pages load through theme-init.js; each file loads once.
function features(){
 const add=(src,module)=>{if(document.querySelector(`script[src^="${src.split('?')[0]}"],script[data-src="${src}"]`))return;const n=document.createElement('script');n.src=new URL(src,ROOT).href;n.dataset.src=src;if(module)n.type='module';else n.defer=true;document.body.append(n)};
 const css=href=>{if(document.querySelector(`link[href^="${href.split('?')[0]}"]`))return;const l=document.createElement('link');l.rel='stylesheet';l.href=new URL(href,ROOT).href;document.head.append(l)};
 css('styles/global-tools.css?v=27.1.129');
 add('global-tools.js?v=27.1.132');      // app-wide search index, medical lexicon, notifications
 add('app/study/study-scheduler.js');              // dated retrieval practice used by reminders and the plan
 add('app/study/study-resume.js?v=27.1.109');      // "continue where you left off" history
 add('services/recall/popup.mjs',true);  // review reminders from chapters already read
 add('updates.js?v=27.1.180');           // offline updates; loads the account and device sync
}

/* SAEK lesson pages: one chapter at a time with its own video (EKAB_LESSON_VIDEOS) above the text.
   The separate video carousel is hidden; Previous/Next at the end of each chapter and the chapter menu move between chapters. */
function lessonReader(){
 const m=/^saek-course-(\d\d)\.html$/.exec(relPath());if(!m)return;
 const cid=m[1],folds=[...document.querySelectorAll('details.reader-fold[id^="lesson-"]')];if(!folds.length)return;
 const total=folds.length,label=document.querySelector('.saek-compact-toc>summary');
 const pics=document.querySelector('#saek-course-images-shortcut .saek-source-action');if(pics)pics.textContent=pics.textContent.replace(/^.*?\((\d+)\).*$/,'Εικόνες ($1)');
 const addVideo=f=>{
  if(f.querySelector('.b-lesson-video'))return;
  const n=f.id.slice(7),url=window.EKAB_LESSON_VIDEOS?.[`${cid}-${n}`];if(!url)return;
  const fig=document.createElement('figure');fig.className='b-lesson-video';
  const v=document.createElement('video');v.controls=true;v.playsInline=true;v.preload='metadata';v.src=url;
  v.setAttribute('aria-label','Βίντεο κεφαλαίου '+n);fig.append(v);
  (f.querySelector('.body')||f).prepend(fig);
 };
 const course=document.querySelector('.saek-lesson-heading .reader-title');const courseName=course?.textContent.trim()||'';
 // Extras of a chapter go into one grouped list, in a fixed order (practice may be added later by another script).
 const group=f=>{
  const body=f.querySelector('.body');if(!body)return;
  let g=body.querySelector(':scope>.b-group');if(!g){g=document.createElement('div');g.className='b-group';body.append(g)}
  for(const sel of ['.saek-anatomy-jump','.lesson-process','.lesson-more','.knowledge-check','.atlas-chapter-practice','.compact-sources'])
   for(const d of body.querySelectorAll(sel))if(d.parentElement!==g)g.append(d);
  // one row per kind: the two explanation notes become one "Περισσότερη εξήγηση", the two recall exercises one "Αυτοέλεγχος"
  const merge=(sel,title)=>{const rows=[...g.querySelectorAll(':scope>'+sel)].filter(d=>d.tagName==='DETAILS');if(rows.length<1)return;
   const first=rows[0],sum=first.querySelector(':scope>summary');if(sum&&!sum.dataset.bTitled){sum.dataset.bTitled='1';sum.textContent=title}
   for(const r of rows.slice(1)){for(const c of [...r.children])if(c.tagName!=='SUMMARY')first.append(c);r.remove()}};
  merge('.lesson-more','Περισσότερη εξήγηση');
  const kc=g.querySelector(':scope>.knowledge-check'),pr=g.querySelector(':scope>.atlas-chapter-practice');
  if(kc&&pr&&pr.tagName==='DETAILS'&&kc.tagName==='DETAILS'){for(const c of [...pr.children])if(c.tagName!=='SUMMARY')kc.append(c);pr.remove()}
  if(kc){const s=kc.querySelector(':scope>summary');if(s&&!s.dataset.bTitled){s.dataset.bTitled='1';s.textContent='Αυτοέλεγχος'}}
  else if(pr){const s=pr.querySelector(':scope>summary');if(s&&!s.dataset.bTitled){s.dataset.bTitled='1';s.textContent='Αυτοέλεγχος'}}
  g.hidden=!g.children.length;
  drugLinks(f,body,g);
  // ECG practice links come right after the text, before the grouped extras (not under the buttons)
  for(const e of f.querySelectorAll('.ecg-lesson-links'))if(e.nextElementSibling!==g)body.insertBefore(e,g);
 };
 const show=f=>{
  for(const o of folds)if(o!==f&&o.open){o.open=false;o.querySelector('.b-lesson-video video')?.pause()}
  addVideo(f);group(f);setTimeout(()=>group(f),1500);
  if(course)course.textContent=`${courseName} · Κεφάλαιο ${f.id.slice(7)} από ${total}`;
  if(label)label.textContent='Κεφάλαια';
  for(const a of document.querySelectorAll('.chapter-toc-links a'))a.setAttribute('aria-current',String(a.getAttribute('href')==='#'+f.id));
 };
 folds.forEach(f=>f.addEventListener('toggle',()=>{if(f.open)show(f)}));
 // A chapter link (menu, Previous/Next, search result) opens that chapter at the top of the page.
 const open=id=>{const f=document.getElementById(id);if(!f)return;f.open=true;show(f);document.querySelector('.saek-compact-toc')?.removeAttribute('open');scrollTo({top:0})};
 addEventListener('hashchange',()=>{if(/^#lesson-\d+$/.test(location.hash))open(location.hash.slice(1))});
 const start=(/^#lesson-\d+$/.test(location.hash)&&document.getElementById(location.hash.slice(1)))||folds.find(f=>f.open)||folds[0];
 start.open=true;show(start);
 // A #lesson-N link must not open the page half-way down: the chapter is already the only thing shown.
 const top=()=>scrollTo(0,0);requestAnimationFrame(top);addEventListener('load',()=>setTimeout(top,0),{once:true});
 // Tapping a chapter image opens it enlarged (same as its "Μεγέθυνση εικόνας" button).
 document.querySelector('.reader-chapters')?.addEventListener('click',e=>{const img=e.target.closest('.saek-source-image');if(!img)return;e.preventDefault();e.stopPropagation();const figs=[...img.closest('details.reader-fold').querySelectorAll('.saek-source-figure')];photoViewer(figs.map(f=>({src:f.querySelector('img').currentSrc||f.querySelector('img').src,title:f.querySelector('.saek-source-title')?.textContent.trim()||'',caption:f.querySelector('.saek-source-caption')?.textContent.trim()||'',alt:f.querySelector('img').alt||''})),figs.indexOf(img.closest('figure')))},true);
 // app/exams/saek-videos.js may load after this runs: add the video once the list is there.
 if(!window.EKAB_LESSON_VIDEOS){let tries=0;const t=setInterval(()=>{if(window.EKAB_LESSON_VIDEOS||++tries>40){clearInterval(t);const f=folds.find(x=>x.open);if(f)addVideo(f)}},250)}
}

/* Full-screen photo viewer (Photos-style): dark backdrop, the image as large as fits, title and "N από M"
   at the top, the caption below; arrows or swipe for the next image, double-tap to zoom and drag to look around. */
export function photoViewer(items,start=0){
 if(!items.length)return;
 let i=Math.max(0,start),zoom=1,tx=0,ty=0;
 const d=document.createElement('dialog');d.className='b-viewer';d.setAttribute('aria-label','Προβολή εικόνας');
 d.innerHTML=`<div class="bv-top"><div class="bv-title"><b></b><span></span></div><button type="button" class="bv-btn bv-close" aria-label="Κλείσιμο">${svg('close')}</button></div>
  <div class="bv-stage"><img alt=""><video controls playsinline preload="metadata" hidden></video></div>
  <button type="button" class="bv-btn bv-prev" aria-label="Προηγούμενη εικόνα"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button>
  <button type="button" class="bv-btn bv-next" aria-label="Επόμενη εικόνα"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button>
  <p class="bv-caption"></p>`;
 const vid=d.querySelector('video');
 document.body.append(d);
 const img=d.querySelector('img'),stage=d.querySelector('.bv-stage');
 const apply=()=>{img.style.transform=`translate(${tx}px,${ty}px) scale(${zoom})`;stage.classList.toggle('zoomed',zoom>1)};
 const go=n=>{
  i=(n+items.length)%items.length;zoom=1;tx=ty=0;apply();
  const it=items[i];vid.pause();img.hidden=!!it.video;vid.hidden=!it.video;
  if(it.video){vid.src=it.video;img.removeAttribute('src');vid.play().catch(()=>{})}else{vid.removeAttribute('src');img.src=it.src;img.alt=it.alt||it.title}
  d.querySelector('.bv-title b').textContent=it.title;
  d.querySelector('.bv-title span').textContent=items.length>1?`${i+1} από ${items.length}`:'';
  const cap=d.querySelector('.bv-caption');cap.textContent=it.caption;if(it.link){const a=document.createElement('a');a.href=it.link.href;a.textContent=it.link.text;cap.append(cap.textContent?' · ':'',a)}
  d.querySelector('.bv-prev').hidden=d.querySelector('.bv-next').hidden=items.length<2;
 };
 const close=()=>{vid.pause();d.close();d.remove()};
 d.querySelector('.bv-close').onclick=close;
 d.querySelector('.bv-prev').onclick=()=>go(i-1);
 d.querySelector('.bv-next').onclick=()=>go(i+1);
 d.addEventListener('cancel',e=>{e.preventDefault();close()});
 d.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')go(i-1);if(e.key==='ArrowRight')go(i+1)});
 // double-click / double-tap toggles 2.5× around the tapped point; drag pans; swipe changes image when not zoomed
 stage.addEventListener('dblclick',e=>{if(!vid.hidden)return;
  if(zoom>1){zoom=1;tx=ty=0}else{const r=img.getBoundingClientRect();zoom=2.5;tx=(r.left+r.width/2-e.clientX)*1.5;ty=(r.top+r.height/2-e.clientY)*1.5}
  apply();
 });
 let p=null,lastTap=0;
 stage.addEventListener('pointerdown',e=>{if(e.target===vid)return;p={x:e.clientX,y:e.clientY,tx,ty};stage.setPointerCapture(e.pointerId)});
 stage.addEventListener('pointermove',e=>{if(!p||zoom===1)return;tx=p.tx+e.clientX-p.x;ty=p.ty+e.clientY-p.y;apply()});
 stage.addEventListener('pointerup',e=>{
  if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p=null;
  if(zoom===1&&Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy))go(i+(dx<0?1:-1));
  else if(zoom===1&&e.pointerType!=='mouse'&&Math.abs(dx)<10&&Math.abs(dy)<10){const now=Date.now();if(now-lastTap<300)stage.dispatchEvent(new MouseEvent('dblclick',{clientX:e.clientX,clientY:e.clientY}));lastTap=now}
 });
 d.addEventListener('click',e=>{if(e.target===d||e.target===stage)close()});
 go(i);d.showModal();d.querySelector('.bv-close').focus({focusVisible:false});
}

/* "▶ Εισαγωγή" for every SAEK course: on the course list (saek.html) and in each lesson's title row.
   The intro is chapter 0 of the course video series (app/exams/saek-videos.js), shown in the full-screen viewer. */
let seriesLoad=null;
const loadSeries=()=>window.EKAB_COURSE_VIDEO_SERIES?Promise.resolve():seriesLoad||=new Promise((ok,no)=>{const n=document.createElement('script');n.src=at('app/exams/saek-videos.js');n.onload=ok;n.onerror=no;document.head.append(n)});
async function playIntro(cid,name){
 try{await loadSeries()}catch(_){return}
 const part=(window.EKAB_COURSE_VIDEO_SERIES?.[cid]?.parts||[]).find(p=>Number(p.chapter)===0);
 if(part)photoViewer([{video:part.url,title:'Εισαγωγή: '+name,caption:'Μάθημα ΣΑΕΚ '+cid}],0);
}
function introButton(cid,name){
 const b=document.createElement('button');b.type='button';b.className='b-intro';
 b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>Εισαγωγή';
 b.setAttribute('aria-label','Εισαγωγικό βίντεο: '+name);
 b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();playIntro(cid,name)});
 return b;
}
function courseIntros(){
 const here=relPath();
 if(here==='pages/study/saek.html'){
  for(const a of document.querySelectorAll('a.course-tile[href^="saek-course-"]')){
   const cid=/saek-course-(\d\d)/.exec(a.getAttribute('href'))?.[1];if(!cid||a.parentElement.classList.contains('b-course-row'))continue;
   const row=document.createElement('div');row.className='b-course-row';a.before(row);row.append(a,introButton(cid,a.querySelector('strong')?.textContent.trim()||'Μάθημα '+cid));
  }
 }
 const m=/^saek-course-(\d\d)\.html$/.exec(here);
 if(m){const actions=document.querySelector('main.reader-main>section.panel:not(.course-sources):not(.saek-series)');const name=document.querySelector('.saek-lesson-heading .reader-title')?.textContent.split(' · ')[0].trim()||'';
  if(actions&&!actions.querySelector('.b-intro'))actions.append(introButton(m[1],name));}
}

/* Reading one item at a time (lesson chapters, EOPPEP questions): the item slides in from the side it comes from
   (view transitions, when supported), and on touch screens a horizontal swipe turns the page. */
function turnPage(btn,dir){
 if(!btn||btn.disabled||btn.hidden)return;
 const go=()=>{btn.dataset.bTurn='1';btn.click();delete btn.dataset.bTurn;scrollTo({top:0,behavior:'instant'})};
 if(!document.startViewTransition||matchMedia('(prefers-reduced-motion: reduce)').matches){go();return}
 try{document.startViewTransition({update:go,types:[dir]})}catch(_){document.startViewTransition(go)}
}
function pagedReading(){
 const here=relPath();
 const sets=[];
 if(/^saek-course-\d\d\.html$/.test(here))sets.push(['main.reader-main','#saekChapterPrev','#saekChapterNext']);
 if(here==='pages/study/theory.html')sets.push(['#catalogReader','#catalogReaderPrevious','#catalogReaderNext']);
 if(here==='pages/practice/seminar-prep.html')sets.push(['#seminarTheory','#seminarPrevUnit','#seminarNextUnit']);
 if(!sets.length)return;
 for(const [area,prev,next] of sets){
  // buttons pressed by the user also slide
  document.addEventListener('click',e=>{const b=e.target.closest(prev+','+next);if(!b||b.dataset.bTurn)return;e.preventDefault();e.stopImmediatePropagation();turnPage(b,b.matches(next)?'forward':'backward')},true);
  let x0=null,y0=0;
  document.addEventListener('touchstart',e=>{const t=e.touches[0];x0=e.target.closest(area)&&!e.target.closest('input,textarea,select,video,.b-viewer,[contenteditable]')&&e.touches.length===1?t.clientX:null;y0=t.clientY},{passive:true});
  document.addEventListener('touchend',e=>{if(x0===null)return;const t=e.changedTouches[0],dx=t.clientX-x0,dy=t.clientY-y0;x0=null;
   if(Math.abs(dx)>70&&Math.abs(dx)>Math.abs(dy)*1.6)turnPage(document.querySelector(dx<0?next:prev),dx<0?'forward':'backward')},{passive:true});
 }
 // EOPPEP catalogue: while a question is open the page is only that question (one column); the top-left back closes it.
 if(here==='pages/study/theory.html'){
  const content=document.getElementById('catalogReaderContent'),close=document.getElementById('catalogReaderClose');
  if(!content||!close)return;
  const back=document.querySelector('.b-top .b-back'),label=back?.querySelector('span'),orig=label?.textContent;
  const reader=document.getElementById('catalogReader'),home=document.getElementById('homeView');
  const sync=()=>{const on=!content.hidden&&!reader?.classList.contains('hidden');const was=document.documentElement.classList.contains('b-reading');
   // on phones the reader sits inside the (now hidden) list: bring it to the top of the page while reading
   if(on&&home&&reader.parentNode!==home)home.prepend(reader);
   document.documentElement.classList.toggle('b-reading',on);if(on&&!was)requestAnimationFrame(()=>scrollTo({top:0}));if(label)label.textContent=on?'Ερωτήσεις':orig;
   if(back)back.setAttribute('aria-label','Πίσω: '+(on?'Ερωτήσεις':orig))};
  back?.addEventListener('click',e=>{if(!document.documentElement.classList.contains('b-reading'))return;e.preventDefault();e.stopImmediatePropagation();close.click();scrollTo({top:0})},true);
  new MutationObserver(sync).observe(content,{attributes:true,attributeFilter:['hidden']});
  new MutationObserver(sync).observe(reader,{attributes:true,attributeFilter:['class']});
  sync();
  if(/view=catalog/.test(location.search)){
   // catalogue page: title + one line, then the list (same on phone and laptop); counters live in Εσύ
   document.documentElement.classList.add('b-catalog');
   const panel=document.getElementById('allQuestionsPanel');
   if(home&&panel&&!home.querySelector('.b-cat-head')){
    const head=document.createElement('header');head.className='b-cat-head';
    head.innerHTML='<h1>Θεωρία ΕΟΠΠΕΠ</h1><p>314 ερωτήσεις με ενδεικτική απάντηση και βιβλιογραφία.</p>';
    home.prepend(head);if(panel.parentNode!==home)head.after(panel);
   }
   // the app opens the list itself; if a race leaves it closed, open it the app's way (renders the questions)
   setTimeout(()=>{const p=document.getElementById('allQuestionsPanel');if(p&&!p.open)document.getElementById('allQuestionsToggle')?.click()},900);
   if(!/question=/.test(location.search))setTimeout(()=>scrollTo({top:0}),400);
  }
 }
}

/* The student radio button lives in the top bar next to search (it never covers content); its panel opens
   under the bar. app/radio/radio.js finds the button by id, so moving it keeps its behaviour. */
{
 const dock=()=>{const r=document.getElementById('radioLaunch'),t=document.querySelector('.b-top .b-tools');
  if(!r||!t)return false;if(r.parentNode!==t){t.insertBefore(r,t.querySelector('[data-theme-toggle]'));r.classList.add('b-icon')}return true};
 let n=0;const iv=setInterval(()=>{if(dock()||++n>60)clearInterval(iv)},250);
}

/* Seminar theory reads like a lesson: one column, caption "BLS/AED · Θέμα 3 από 12", a "Θέματα" button that
   opens the list of topics, ‹ › at the bottom. */
{
 const setup=()=>{
  if(relPath()!=='pages/practice/seminar-prep.html')return;
  const theory=document.getElementById('seminarTheory'),units=document.getElementById('seminarUnits'),art=theory?.querySelector('.seminar-lesson');
  if(!theory||!units||!art||theory.querySelector('.b-sem-head'))return;
  const head=document.createElement('div');head.className='b-sem-head';
  head.innerHTML='<span class="b-sem-cap"></span><button type="button" class="b-sem-topics" aria-expanded="false">Θέματα</button>';
  theory.prepend(head);
  const cap=head.querySelector('.b-sem-cap'),btn=head.querySelector('.b-sem-topics');
  const toggle=on=>{theory.classList.toggle('b-topics-open',on);btn.setAttribute('aria-expanded',String(on))};
  btn.addEventListener('click',()=>toggle(!theory.classList.contains('b-topics-open')));
  units.addEventListener('click',e=>{if(e.target.closest('button'))toggle(false)});
  document.addEventListener('click',e=>{if(!e.target.closest('.b-sem-head,#seminarUnits'))toggle(false)});
  const sync=()=>{const all=[...units.querySelectorAll('.seminar-unit')],i=all.findIndex(x=>x.classList.contains('active'));
   cap.textContent=`${document.getElementById('seminarCourseTitle')?.textContent||''} · Θέμα ${i+1} από ${all.length}`};
  new MutationObserver(sync).observe(units,{subtree:true,attributes:true,attributeFilter:['class'],childList:true});sync();
 };
 const t=setInterval(()=>{setup();if(document.querySelector('.b-sem-head')||relPath()!=='pages/practice/seminar-prep.html')clearInterval(t)},300);
 setTimeout(()=>clearInterval(t),15000);
}

/* Drugs named in a chapter: a small card with one button per drug that opens its card in Φαρμακολογία
   (farmaka.html#drug-N). The catalogue is the pharmacology page's own data. */
let pharma=null;
const loadPharma=()=>window.EKAB_PHARMA?Promise.resolve(window.EKAB_PHARMA):pharma||=new Promise(ok=>{const n=document.createElement('script');n.src=at('tools/pharmacology/farmaka-catalog.js');n.onload=()=>ok(window.EKAB_PHARMA);n.onerror=()=>ok(null);document.head.append(n)});
const plain=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function drugLinks(f,body,g){
 if(f.dataset.bDrugs)return;f.dataset.bDrugs='1';
 // only lessons about patient care (anatomy/physiology mention oxygen or glucagon as body chemistry, not as drugs)
 if(!/^saek-course-(05|10|12|14|16|17|18|19|20)\.html$/.test(relPath()))return;
 loadPharma().then(P=>{
  if(!P?.medicines)return;
  const text=' '+plain(body.textContent||'').replace(/[^a-zα-ω0-9]+/g,' ');const has=w=>text.includes(' '+w);
  const stemOf=w=>w.length>7?w.slice(0,w.length-2):w.length>5?w.slice(0,6):w;
  // group the cards by drug: one drug can have several cards for different situations (e.g. adrenaline:
  // cardiac arrest / anaphylaxis); the chapter's own words decide which one opens, never just the first card
  const groups=new Map();for(const m of P.medicines){const [base,ctx='']=String(m.name).split(' — ');const k=plain(base.trim());if(!groups.has(k))groups.set(k,{base:base.trim(),cards:[]});groups.get(k).cards.push({id:m.id,ctx:ctx.trim()})}
  const out=[];
  for(const [k,{base,cards}] of groups){
   const st=stemOf(k);if(st.length<4||!has(st))continue;
   if(cards.length===1){out.push([cards[0].id,base]);continue}
   const scored=cards.map(c=>({...c,score:plain(c.ctx).split(/[^a-zα-ω]+/).filter(w=>w.length>4).reduce((n,w)=>n+(has(stemOf(w))?1:0),0)}));
   const best=Math.max(...scored.map(c=>c.score));
   for(const c of scored.filter(c=>best===0||c.score===best))out.push([c.id,base+' · '+c.ctx]);
  }
  const seen=new Map(out.map(x=>[x[0],x]));
  if(!seen.size)return;
  const box=document.createElement('aside');box.className='b-drugs';
  box.innerHTML='<p class="b-drugs-title">Φάρμακα στο κεφάλαιο</p><div>'+[...seen.values()].slice(0,6).map(([id,label])=>`<a href="${at('pages/toolbox/farmaka.html')}#drug-${id}">${label}</a>`).join('')+'</div>';
  body.insertBefore(box,g);
 });
}

/* Page clean-up for older practice pages (rules 2–3): explanation texts go behind a small "ℹ" next to the title,
   warnings become one grey line at the end of the page, labels above titles and in-page back links go. */
const CLEAN={
 'pages/practice/global-standard.html':{title:'#gsTitle',info:['p.gs-info'],foot:[]},
 'pages/practice/saek-exams.html':{title:'.saek-exams-head h2',info:['.saek-exams-head>p:not(.eyebrow)','#examSetup .b-fnote'],hide:['#examDifficultyHelp'],foot:['.saek-exam-actions ~ p.saek-exam-note:not(#examStorageStatus)']},
 'pages/labs/mentor-ecg.html':{title:'.ecg-head h1',info:['.ecg-head>p.ecg-training-note'],foot:[],hide:[]},
 'pages/labs/mentor-oral.html':{title:'.oral-head h1',info:['.oral-head>p'],foot:['.disclaimer'],hide:['.oral-head>span']},
 'pages/practice/supplementary_practice.html':{title:'.supp-page-title',info:['.supp-context','#home>p.small.muted:not(#selection-summary)'],hide:[]},
 'pages/labs/mentor-library.html':{title:'main.sources-wrap>h1',info:['main.sources-wrap>h2+p','main.sources-wrap>p.muted.small'],foot:[]},
 'ui-tools/anatomy-3d/index.html':{title:'#main>h1.an-title',info:['#base-anatomy .intro-copy>p','.inspector .translation-help','.inspector details.controls-help>p','#base-anatomy details.notice>p','section.reference>div:first-child>p','section.reference .reference-links','#models .unified-library-heading>p'],hide:['section.reference','#base-anatomy details.notice','.inspector details.controls-help','#models .unified-library-heading>h2'],foot:[]},
 'pages/practice/exam-sim.html':{title:'#simTitle',info:['main p.sim-info'],foot:[]},
 'pages/toolbox/algorithms.html':{title:'#algTitle',info:['main p.alg-info'],foot:[]},
 'pages/toolbox/leaderboard.html':{title:'#lbTitle',info:['main p.lb-info'],foot:[]},
 'pages/practice/flashcards.html':{title:'#fcTitle',info:['main p.fc-info'],foot:[]},
 'pages/you/subscription.html':{title:'main section.sub-page>h1',info:['main p.sub-info'],foot:[]},
 'pages/study/study-plan.html':{title:'main section.panel>h1',info:['main section.panel>h1+p','main section.plan-method'],foot:[]},
 'pages/toolbox/profession-law.html':{title:'main .law-hero>h2',info:['main .law-hero>p.law-muted'],foot:[]},
 'pages/toolbox/pdf-library.html':{title:'main section.panel>h2',info:['main section.panel>h2+p.small'],foot:[]},
 'pages/study/eclass.html':{title:'main section.panel>h2',info:['main section.panel>h2+p.small','main section.panel>.eclass-toolbar+p','main section.panel>.eclass-toolbar~p.small'],foot:[]},
 'pages/study/study_map.html':{title:'main section.map-head>h1',info:['main section.map-head>p'],foot:[]},
 'pages/practice/practical_exam.html':{title:'main section.practical-introduction>h1',info:['main section.practical-introduction>h1+p'],foot:[]},
 'pages/toolbox/search.html':{title:'main section.panel>h1',info:['main section.panel>h1+p.subtitle','main section.panel>h1+p.subtitle+p.small'],foot:[]},
 'pages/info/manual.html':{title:'main section.man-page>h1',info:['main p.man-info'],foot:[]},
 'pages/info/legal.html':{title:'main section.man-page>h1',info:['main p.man-info'],foot:[]},
 'pages/info/arxitektoniki.html':{title:'main h1',info:['main p.kt-lead'],foot:[]},
 'pages/labs/mentor-media-credits.html':{title:'main h1',info:['main h1+p'],foot:[]},
 'pages/toolbox/protocols.html':{title:'header.hero h1',info:['header.hero>p','aside.note'],hide:['main>nav.nav','header.hero .eyebrow'],foot:[]},
 'pages/study/theory.html':{title:'#setup h2',info:['#setup>p.small.muted'],foot:[]},
 'pages/practice/written_exam.html':{title:'main h1, main h2',info:['main .tag'],foot:[]},
 'pages/practice/exam_focus.html':{title:'main h1, main h2',info:['main .note'],foot:[]},
 'pages/labs/mentor-airway.html':{title:'.vs-hero h1',info:['.vs-hero h1+p:not(.vs-eyebrow)'],foot:['.vs-safety'],hide:['.vs-footer','.vs-hero .vs-kicker,.vs-hero [class*="eyebrow"]']},
 'pages/labs/mentor-vitals.html':{title:'.vs-hero h1',info:['.vs-hero h1+p:not(.vs-eyebrow)'],foot:['.vs-safety'],hide:['.vs-footer','.vs-hero .vs-kicker,.vs-hero [class*="eyebrow"]']},
 'pages/labs/mentor-auscultation.html':{title:'.vs-hero h1',info:['.vs-hero h1+p:not(.vs-eyebrow)'],foot:['.vs-safety'],hide:['.vs-footer','.vs-hero .vs-kicker,.vs-hero [class*="eyebrow"]']},
 'pages/labs/mentor-equipment.html':{title:'.vs-hero h1',info:['.vs-hero h1+p:not(.vs-eyebrow)'],foot:['.vs-safety'],hide:['.vs-footer','.vs-hero .vs-kicker,.vs-hero [class*="eyebrow"]']},
 'pages/labs/mentor-handover.html':{title:'.vs-hero h1',info:['.vs-hero h1+p:not(.vs-eyebrow)'],foot:['.vs-safety'],hide:['.vs-footer','.vs-hero .vs-kicker,.vs-hero [class*="eyebrow"]']}
};
/* One page title: the CLEAN title, the lesson's chapter heading, or the first heading; pages without one get it. */
const PAGE_TITLE={'pages/toolbox/contacts.html':'Επαφές και απινιδωτές'};
function markTitle(){
 const main=document.querySelector('main');if(!main)return;
 const cfg=CLEAN[relPath()],vis=e=>e&&e.getClientRects().length&&!e.closest('[hidden],.hidden');
 const cur=[...main.querySelectorAll('.b-page-title')];if(cur.some(vis))return;cur.forEach(e=>e.classList.remove('b-page-title'));
 let t=[...main.querySelectorAll('.chapter-heading')].find(vis)||(cfg&&main.querySelector(cfg.title));
 if(!vis(t))t=[...main.querySelectorAll('#catalogReaderQuestion,#seminarUnitTitle,h1,h2')].find(vis);
 const want=PAGE_TITLE[relPath()];
 if(want&&(!t||t.textContent.trim()!==want)){t=document.createElement('h1');t.textContent=want;main.prepend(t)}
 if(t)t.classList.add('b-page-title');
}
function cleanPage(){
 markTitle();
 const cfg=CLEAN[relPath()];if(!cfg)return;
 const main=document.querySelector('main');if(!main)return;
 for(const s of cfg.hide||[])for(const e of main.querySelectorAll(s))e.hidden=true;
 const title=main.querySelector(cfg.title);
 const texts=[];for(const s of cfg.info||[])for(const e of main.querySelectorAll(s)){if(!e.dataset.bInfo&&e.textContent.trim()){e.dataset.bInfo='1';texts.push(e.innerHTML);e.hidden=true}}
 if(title&&texts.length&&!title.querySelector('.b-info')){
  const id='bInfo'+Math.random().toString(36).slice(2,7);
  const btn=document.createElement('button');btn.type='button';btn.className='b-info';btn.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/></svg>';btn.setAttribute('aria-label','Πώς λειτουργεί');btn.setAttribute('popovertarget',id);
  const tip=document.createElement('div');tip.className='b-tip';tip.id=id;tip.setAttribute('popover','');tip.innerHTML='<ul>'+texts.map(t=>'<li>'+t+'</li>').join('')+'</ul>';
  title.append(' ',btn);document.body.append(tip);
 }
 const notes=[];for(const s of cfg.foot||[])for(const e of main.querySelectorAll(s)){if(!e.dataset.bFoot&&e.textContent.trim()){e.dataset.bFoot='1';notes.push(e.textContent.trim().replace(/\s+/g,' '));e.hidden=true}}
 if(notes.length){const p=document.createElement('p');p.className='b-foot';p.textContent=notes.join(' ');(main.querySelector(':scope>footer')||null)?main.querySelector(':scope>footer').before(p):main.append(p)}
}
{let n=0;const t=setInterval(()=>{cleanPage();if(++n>8)clearInterval(t)},400)}
// views that switch inside one page (catalogue ↔ practice ↔ question) keep exactly one visible title
document.addEventListener('click',()=>setTimeout(markTitle,60),true);
{let t=0;const mo=new MutationObserver(()=>{clearTimeout(t);t=setTimeout(markTitle,80)});const go=()=>{const m=document.querySelector('main');if(m)mo.observe(m,{attributes:true,attributeFilter:['hidden','class'],childList:true,subtree:true})};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();addEventListener('hashchange',()=>setTimeout(markTitle,80))}

/* No emoji in the app's text (rule 9): older pages put emoji before labels; remove them as the page renders. */
{
 const EMO=/(?:\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}])(?:️|‍(?:\p{Extended_Pictographic}))*\s?/gu;
 const strip=root=>{if(!document.documentElement.classList.contains('b-legacy'))return;const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;
  while((n=w.nextNode())){const p=n.parentElement;if(!p||p.closest('.b-info,script,style,textarea,input,.b-viewer'))continue;
   if(EMO.test(n.textContent)){EMO.lastIndex=0;n.textContent=n.textContent.replace(EMO,'')}EMO.lastIndex=0}};
 const run=()=>{const m=document.querySelector('main');if(m)strip(m)};
 let t=0;const later=()=>{clearTimeout(t);t=setTimeout(run,120)};
 addEventListener('DOMContentLoaded',()=>{run();const m=document.querySelector('main');if(m)new MutationObserver(later).observe(m,{childList:true,subtree:true,characterData:true})});
 if(document.readyState!=='loading'){run();const m=document.querySelector('main');if(m)new MutationObserver(later).observe(m,{childList:true,subtree:true,characterData:true})}
}

/* Notifications: a bell next to search with the number of unread notices. Every part of the app adds notices
   here (window.EkabBell.add); they share the store of the older notification centre (ekab.ui.notifications.v1).
   Answers waiting for AI grading are graded from any page; when ready, a notice opens the results. */
const NOTICES='ekab.ui.notifications.v1';
const readNotices=()=>{try{const a=JSON.parse(localStorage.getItem(NOTICES)||'[]');return Array.isArray(a)?a.filter(x=>x&&x.id&&x.title):[]}catch{return[]}};
const writeNotices=a=>{try{localStorage.setItem(NOTICES,JSON.stringify(a.slice(0,60)))}catch{}};
window.EkabBell={
 add({id,title,body='',href=''}){const a=readNotices().filter(x=>x.id!==id);a.unshift({id,kind:'review',title,body,href,at:Date.now(),read:false});writeNotices(a);paintBell()},
 all:readNotices
};
const BELL='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>';
function paintBell(){
 const b=document.querySelector('.b-top .b-bell');if(!b)return;
 const n=readNotices().filter(x=>!x.read&&!x.resolved).length;
 const badge=b.querySelector('.b-bell-n');badge.textContent=n>9?'9+':String(n);badge.hidden=!n;
 b.setAttribute('aria-label',n?`Ειδοποιήσεις: ${n} νέες`:'Ειδοποιήσεις');
}
function openBell(){
 let sheet=document.getElementById('b-bell-sheet');
 if(!sheet){sheet=document.createElement('div');sheet.id='b-bell-sheet';sheet.className='b-tip b-bell-sheet';sheet.setAttribute('popover','');document.body.append(sheet)}
 const list=readNotices();
 const when=t=>{const d=new Date(t);return d.toLocaleDateString('el-GR',{day:'numeric',month:'short'})+' '+d.toLocaleTimeString('el-GR',{hour:'2-digit',minute:'2-digit'})};
 sheet.innerHTML='<div class="b-bell-head"><b>Ειδοποιήσεις</b>'+(list.some(x=>!x.read)?'<button type="button" class="b-bell-all">Όλες διαβασμένες</button>':'')+'</div>'+
  (list.length?'<ul>'+list.slice(0,20).map(x=>`<li class="${x.read?'':'is-new'}"><${x.href?`a href="${at(x.href)}"`:'span'} data-id="${String(x.id).replace(/"/g,'')}"><b></b><span></span><small>${when(x.at||Date.now())}</small></${x.href?'a':'span'}></li>`).join('')+'</ul>':'<p class="b-bell-empty">Δεν υπάρχουν ειδοποιήσεις.</p>');
 // titles/bodies as text (no HTML from storage)
 sheet.querySelectorAll('[data-id]').forEach((el,i)=>{el.querySelector('b').textContent=list[i].title;el.querySelector('span').textContent=list[i].body||''});
 sheet.querySelector('.b-bell-all')?.addEventListener('click',()=>{writeNotices(readNotices().map(x=>({...x,read:true})));paintBell();openBell()});
 sheet.querySelectorAll('[data-id]').forEach(el=>el.addEventListener('click',()=>{writeNotices(readNotices().map(x=>x.id===el.dataset.id?{...x,read:true}:x));paintBell()}));
 try{sheet.showPopover()}catch{}
}
function mountBell(){
 const tools=document.querySelector('.b-top .b-tools');if(!tools||tools.querySelector('.b-bell'))return;
 const b=document.createElement('button');b.type='button';b.className='b-icon b-bell';b.innerHTML=BELL+'<span class="b-bell-n" hidden></span>';
 b.addEventListener('click',openBell);
 tools.insertBefore(b,tools.querySelector('[data-theme-toggle]'));paintBell();
}
addEventListener('storage',e=>{if(e.key===NOTICES)paintBell()});
/* In-app reminders, at most one of each kind: the exam countdown 7, 3 and 1 days before and on the day
   (from the exam calendar), and in the evening a reminder to keep a study streak that would otherwise break. */
async function reminders(){
 const once=n=>{if(!readNotices().some(x=>x.id===n.id))window.EkabBell.add(n)};
 const key=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
 try{
  const p=await import('./services/study-plan/plan.mjs');
  for(const e of p.parseExams(localStorage.getItem(p.STORAGE_KEY)||'[]')){
   const d=p.daysUntil(e.date),name=p.EXAM_TYPES[e.type]||'Εξέταση';
   if([7,3,1,0].includes(d))once({id:`exam-${e.type}-${e.date}-${d}`,title:d===0?`${name}: σήμερα`:`${name}: σε ${d===1?'1 ημέρα':d+' ημέρες'}`,body:d===0?'Καλή επιτυχία.':'Δες τι μένει στο πλάνο μελέτης.',href:'pages/study/study-plan.html'});
  }
 }catch{}
 try{
  const now=new Date();if(now.getHours()<18)return;
  const days=new Set(JSON.parse(localStorage.getItem('ekab.study.days.v1')||'[]'));if(days.has(key(now)))return;
  const d=new Date(now);d.setDate(d.getDate()-1);let run=0;while(days.has(key(d))){run++;d.setDate(d.getDate()-1)}
  if(run>=2)once({id:'streak-'+key(now),title:`Σερί ${run} ημερών`,body:'Δεν έχεις μελετήσει σήμερα. Λίγες κάρτες επανάληψης αρκούν για να συνεχίσει.',href:'pages/practice/flashcards.html'});
 }catch{}
}
// Grade answers that were waiting, from whichever page is open (one at a time across tabs).
async function drainAIQueue(){
 let q=[];try{q=JSON.parse(localStorage.getItem('ekab.ai.queue.v1')||'[]')}catch{}
 if(!Array.isArray(q)||!q.length||navigator.onLine===false)return;
 const lock=Number(localStorage.getItem('ekab.ai.drain.lock')||0);if(Date.now()-lock<60000)return;
 try{localStorage.setItem('ekab.ai.drain.lock',String(Date.now()))}catch{}
 const load=src=>new Promise((ok,no)=>{const n=document.createElement('script');n.src=at(src);n.onload=ok;n.onerror=no;document.head.append(n)});
 try{if(!window.EkabAIConfig)await load('app/grading/ai-grading-config.js?v=27.1.82');if(!window.EkabAIGrade)await load('ai-grading-client.js?v=20261202-sub')}catch{return}
 const ai=window.EkabAIGrade;if(!ai?.evaluateBatch)return;
 let done={};try{done=JSON.parse(localStorage.getItem('ekab.ai.done.v1')||'{}')||{}}catch{}
 for(const job of ai.queue.all()){
  try{
   const results=await ai.evaluateBatch(job.items);
   if(!results.every(r=>r&&r.ok))continue;
   done[job.id]={section:job.section,items:job.items,results};ai.queue.remove(job.id);
   try{localStorage.setItem('ekab.ai.done.v1',JSON.stringify(done))}catch{}
   const correct=results.filter(r=>r.verdict==='correct').length;
   window.EkabBell.add({id:'review:ai-'+job.id,title:'Η αξιολόγηση είναι έτοιμη',
    body:`${job.section==='saek'?'Τεστ ΣΑΕΚ':'Εξάσκηση ΕΟΠΠΕΠ'}: ${results.length} απαντήσεις, σωστές ${correct}.`,
    href:job.section==='saek'?'pages/practice/saek-exams.html?review=last':'pages/study/theory.html?mode=exam&section=practice'});
  }catch{break}
 }
 try{localStorage.removeItem('ekab.ai.drain.lock')}catch{}
}
{let n=0;const t=setInterval(()=>{mountBell();if(document.querySelector('.b-top .b-bell')||++n>40)clearInterval(t)},250)}
setTimeout(reminders,1500);
setTimeout(drainAIQueue,3000);addEventListener('online',drainAIQueue);

// Free AI gradings for today are used up: offer the subscription once per page (its only home: subscription.html).
addEventListener('ekab:subscription-required',()=>{
 if(document.getElementById('subSheet'))return document.getElementById('subSheet').showModal?.();
 const d=document.createElement('dialog');d.id='subSheet';d.className='b-sheet b-sub-sheet';d.setAttribute('aria-labelledby','subSheetT');
 d.innerHTML=`<div class="ws-head"><h2 id="subSheetT">Τέλος δωρεάν αξιολογήσεων</h2></div>
 <p class="b-sub-text">Τελείωσαν οι δωρεάν αξιολογήσεις AI για σήμερα. Οι απαντήσεις σου έμειναν αποθηκευμένες και θα αξιολογηθούν αύριο.</p>
 <div class="b-sub-actions"><button type="button" class="b-sub-later">Όχι τώρα</button><a class="b-sub-go" href="${at('pages/you/subscription.html')}">Γίνε συνδρομητής</a></div>`;
 d.querySelector('.b-sub-later').onclick=()=>d.close();document.body.append(d);d.showModal?.();
});

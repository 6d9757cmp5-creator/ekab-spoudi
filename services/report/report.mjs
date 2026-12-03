/* «Αναφορά λάθους»: the student describes a mistake in a lesson or question; the grader worker
   opens a GitHub issue (the token stays on the server). The page, the question and the text are sent;
   nothing else about the student. */
const WORKER=()=>(window.EkabAIConfig?.workerUrl||'https://ekab-spoudi-answer-grader.6d9757cmp5.workers.dev/').replace(/\/$/,'')+'/report';
/** POST to the worker's /report; kind 'feedback' is the weekly question. Throws with the worker's message. */
export async function postReport(body){
 const r=await fetch(WORKER(),{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(body)});
 const data=await r.json().catch(()=>({}));
 if(!r.ok)throw new Error(data.error||'');
 return data;
}
// The question in view, if the page shows one (exam/reader pages mark it with data-question-id or ?question=).
function questionInView(){
 const q=new URLSearchParams(location.search).get('question');if(q)return q;
 const marked=[...document.querySelectorAll('[data-question-id]')].find(n=>{const r=n.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight});
 return marked?.dataset.questionId||'';
}
// The page's own title: the first visible heading outside the top bar, else the <title> without the app name.
function pageTitle(){
 const h=[...document.querySelectorAll('h1,h2')].find(n=>!n.closest('header,.b-top,nav,dialog,.brand')&&n.getClientRects().length);
 return ((h?.textContent)||document.title.replace(/\s*[—·-]\s*ΕΚΑΒ Σπουδή.*$/,'')||'').trim().replace(/\s+/g,' ').slice(0,120)}
export function openReport(){
 let d=document.getElementById('reportSheet');
 if(!d){
  d=document.createElement('dialog');d.id='reportSheet';d.className='b-sheet b-report-sheet';d.setAttribute('aria-labelledby','reportT');
  d.innerHTML=`<form method="dialog" class="b-report-form">
   <div class="ws-head"><h2 id="reportT">Αναφορά λάθους</h2></div>
   <label class="b-report-label" for="reportText">Τι είναι λάθος;</label>
   <textarea id="reportText" maxlength="1500" rows="5" required placeholder="Π.χ. η απάντηση λέει 30 συμπιέσεις ανά 2 εμφυσήσεις, αλλά στο μάθημα γράφει…"></textarea>
   <p class="b-report-where" data-where></p>
   <p class="b-report-msg" data-msg role="status" aria-live="polite"></p>
   <div class="b-sub-actions"><button type="button" class="b-sub-later" data-cancel>Άκυρο</button><button type="submit" class="b-report-send">Αποστολή</button></div>
  </form>`;
  document.body.append(d);
  d.querySelector('[data-cancel]').onclick=()=>d.close();
  d.querySelector('form').addEventListener('submit',async e=>{
   e.preventDefault();
   const text=d.querySelector('#reportText').value.trim(),msg=d.querySelector('[data-msg]'),send=d.querySelector('.b-report-send');
   if(text.length<5){msg.textContent='Γράψε λίγα λόγια για το λάθος.';return}
   send.disabled=true;msg.textContent='Αποστολή…';
   try{
    await postReport({text,page:location.pathname.split('/').pop()+location.search,title:pageTitle(),question:questionInView()});
    msg.textContent='Ευχαριστούμε. Η αναφορά στάλθηκε.';d.querySelector('#reportText').value='';
    setTimeout(()=>d.close(),1400);
   }catch(err){msg.textContent=err.message||'Δεν στάλθηκε. Δοκίμασε ξανά σε λίγο.'}
   finally{send.disabled=false}
  });
 }
 const q=questionInView();
 d.querySelector('[data-where]').textContent='Σελίδα: '+pageTitle()+(q?' · ερώτηση '+q:'');
 d.querySelector('[data-msg]').textContent='';
 d.showModal?.();d.querySelector('#reportText').focus();
}

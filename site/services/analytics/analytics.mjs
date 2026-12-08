/* Anonymous page statistics (Google Analytics 4), only after the student says yes.
   Until MEASUREMENT_ID is set nothing loads and no question is shown. No advertising signals,
   no user id; the answer is kept on this device (ekab.analytics.consent). */
const MEASUREMENT_ID='G-N1E2MP3916'; // GA4 web stream «ΕΚΑΒ Σπουδή» (stream 16472910937)
const KEY='ekab.analytics.consent';
const read=()=>{try{return localStorage.getItem(KEY)}catch{return null}};
const write=v=>{try{localStorage.setItem(KEY,v)}catch{}};
function load(){
 if(window.gtag)return;
 window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};
 gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'});
 gtag('js',new Date());
 gtag('config',MEASUREMENT_ID,{allow_google_signals:false,allow_ad_personalization_signals:false});
 const s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(MEASUREMENT_ID);document.head.append(s);
}
function ask(){
 if(document.getElementById('consentBar'))return;
 const bar=document.createElement('div');bar.id='consentBar';bar.className='b-consent';bar.setAttribute('role','region');bar.setAttribute('aria-label','Στατιστικά');
 bar.innerHTML='<p>Μετράμε ανώνυμα ποιες σελίδες ανοίγουν και πού κολλάνε οι μαθητές, για να βελτιώνουμε την εφαρμογή. Δεν χρησιμοποιούνται για διαφημίσεις.</p><div><button type="button" data-no>Όχι</button><button type="button" data-yes>Εντάξει</button></div>';
 bar.querySelector('[data-yes]').onclick=()=>{write('granted');bar.remove();load()};
 bar.querySelector('[data-no]').onclick=()=>{write('denied');bar.remove()};
 document.body.append(bar);
}
/** «Όροι και απόρρητο» › change the answer: forget it, stop measuring and ask again. */
export function chooseAgain(){
 try{localStorage.removeItem(KEY)}catch{}
 if(window.gtag)gtag('consent','update',{analytics_storage:'denied'});
 ask();
}
export const enabled=()=>Boolean(MEASUREMENT_ID);
/* Learning events (pushed by the pages to window.__ekabLearnQ, kept until this module loads: answers, finished tests, lessons read, labs, the Home card)
   go to GA4 only with consent. Only ids, verdicts and numbers: never the student's answer text, name or account.
   They let the weekly report (tools/analytics-report) show which questions and lessons trouble students most. */
const EVENTS=new Set(['question_result','exam_finish','practical_finish','lesson_read','lab_check','home_focus']);
function forward(d){
 if(!d||!EVENTS.has(d.e)||read()!=='granted'||!window.gtag)return;
 const p={};for(const [k,v] of Object.entries(d.p||{}))if(/^[a-z_]{1,40}$/.test(k)&&(typeof v==='number'||typeof v==='string'))p[k]=typeof v==='string'?v.slice(0,100):v;
 gtag('event',d.e,p);
}
export function startAnalytics(){
 if(!MEASUREMENT_ID)return;
 const c=read();
 if(c==='granted')load();else if(c!=='denied')ask();
 // Send what the page queued before this module loaded, then everything new as it comes.
 const q=window.__ekabLearnQ||=[];q.splice(0).forEach(forward);q.push=d=>{forward(d);return 0};
}

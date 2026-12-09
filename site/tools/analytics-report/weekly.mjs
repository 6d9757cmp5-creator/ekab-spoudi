#!/usr/bin/env node
/**
 * Weekly study report from Google Analytics 4 → an issue in the private reports repository.
 * Joins the anonymous learning events (services/analytics/analytics.mjs) with the app's own question banks, so the
 * report names the questions, lessons and pages that trouble students most. No personal data is read or written.
 *
 * Env: GA4_SERVICE_ACCOUNT (service-account JSON, Viewer — or Editor to create the custom dimensions),
 *      GA4_PROPERTY_ID (numeric), REPORT_TOKEN (Issues: write on REPORT_REPO), REPORT_REPO (owner/name).
 * Usage: node tools/analytics-report/weekly.mjs [--dry]   (--dry prints the report instead of opening an issue)
 */
import {readFileSync,existsSync} from 'node:fs';
import {createSign} from 'node:crypto';
import {assetInputUrl} from '../ci/asset-layout.mjs';

export const DIMENSIONS=[['q_id','Ερώτηση'],['verdict','Αποτέλεσμα'],['source','Πηγή'],['exam_type','Τύπος εξέτασης'],
 ['course','Μάθημα ΣΑΕΚ'],['lab_id','Εργαστήριο'],['reason','Κάρτα αρχικής'],['scenario','Σενάριο πρακτικού']];
export const METRICS=[['grade','Βαθμός'],['passed','Επιτυχίες'],['score','Ποσοστό εργαστηρίου'],['covered','Βήματα πρακτικού']];

// Only vetted status codes cross the boundary from an API failure to the runner log.
const statusLabel=status=>Number.isInteger(status)&&status>=100&&status<=599?'HTTP '+status:'unavailable';
// Report fields can originate in analytics events. Preserve the surrounding Markdown
// without allowing a field to add a log line, table cell, or terminal controls.
export const reportField=value=>String(value??'')
 .replace(/[\p{Cc}\p{Zl}\p{Zp}\u202A-\u202E\u2066-\u2069]/gu,' ')
 .replace(/\|/g,'/').replace(/`/g,"'").trim().slice(0,200);
const b64u=b=>Buffer.from(b).toString('base64url');
async function token(sa,scope){
 const now=Math.floor(Date.now()/1000);
 const head=b64u(JSON.stringify({alg:'RS256',typ:'JWT'})),body=b64u(JSON.stringify({iss:sa.client_email,scope,aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600}));
 const sig=createSign('RSA-SHA256').update(head+'.'+body).sign(sa.private_key).toString('base64url');
 const r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
  body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:head+'.'+body+'.'+sig})});
 const j=await r.json();if(!r.ok)throw new Error('Google sign-in failed: '+statusLabel(r.status));return j.access_token;
}
async function api(url,tok,body){
 const r=await fetch(url,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+tok,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
 const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(statusLabel(r.status)),{status:r.status});return j;
}

/** Registers the event parameters as GA4 custom dimensions/metrics once, so reports can use them. Needs Editor. */
async function ensureCustom(prop,tok){
 const base=`https://analyticsadmin.googleapis.com/v1beta/properties/${prop}`;
 const have=new Set((await api(base+'/customDimensions?pageSize=200',tok)).customDimensions?.map(d=>d.parameterName)||[]);
 for(const [p,n] of DIMENSIONS)if(!have.has(p))await api(base+'/customDimensions',tok,{parameterName:p,displayName:n,scope:'EVENT'});
 const haveM=new Set((await api(base+'/customMetrics?pageSize=200',tok)).customMetrics?.map(d=>d.parameterName)||[]);
 for(const [p,n] of METRICS)if(!haveM.has(p))await api(base+'/customMetrics',tok,{parameterName:p,displayName:n,scope:'EVENT',measurementUnit:'STANDARD'});
}

const rows=r=>(r.rows||[]).map(x=>({d:x.dimensionValues.map(v=>v.value),m:x.metricValues.map(v=>Number(v.value))}));
const eventIs=name=>({filter:{fieldName:'eventName',stringFilter:{value:name}}});

/** Pure: per question, answers and share wrong (unanswered counts as wrong, partial as half). */
export function hardest(list,{min=5,top=20}={}){
 const by=new Map();
 for(const {d:[q,verdict,source],m:[n]} of list){
  if(!q||q==='(not set)')continue;const k=source+'|'+q,o=by.get(k)||{q,source,n:0,wrong:0};
  o.n+=n;o.wrong+=verdict==='incorrect'||verdict==='unanswered'?n:verdict==='partial'?n/2:0;by.set(k,o);
 }
 return [...by.values()].filter(x=>x.n>=min).map(x=>({...x,rate:x.wrong/x.n})).sort((a,b)=>b.rate-a.rate||b.n-a.n).slice(0,top);
}

export function questionText(root=new URL('../../',import.meta.url)){
 const map=new Map(),cut=s=>String(s||'').replace(/\s+/g,' ').trim().slice(0,110);
 try{for(const q of JSON.parse(readFileSync(assetInputUrl(root,'official_questions.json'),'utf8')))map.set(String(q.id),cut(q.question))}catch{}
 try{for(const q of JSON.parse(readFileSync(assetInputUrl(root,'saek-exams-bank.json'),'utf8')).items)map.set(String(q.id),cut((q.course?q.course+' · ':'')+q.question))}catch{}
 return map;
}
const pct=x=>Math.round(x*100)+'%';
const SOURCE={exam_sim:'Προσομοίωση',eoppep_theory:'Θεωρία ΕΟΠΠΕΠ',saek_test:'Τεστ ΣΑΕΚ',flashcards:'Κάρτες'};
const REASON={exam:'εξέταση κοντά','due-cards':'κάρτες για επανάληψη','due-review':'επανάληψη ΕΟΠΠΕΠ','historical-errors':'επαναλαμβανόμενα λάθη',resume:'συνέχεια μαθήματος'};

export function markdown({from,to,hard,exams,pages,home,labs,lessons},texts=new Map()){
 const out=[`Περίοδος ${from} έως ${to}. Ανώνυμα, μόνο από όσους δέχτηκαν τα στατιστικά.`,''];
 out.push('## Οι πιο δύσκολες ερωτήσεις','',hard.length?'| Λάθος | Απαντήσεις | Πού | Ερώτηση |\n|---|---|---|---|\n'+hard.map(h=>`| ${pct(h.rate)} | ${h.n} | ${reportField(Object.hasOwn(SOURCE,h.source)?SOURCE[h.source]:h.source)} | ${reportField(texts.get(h.q)||h.q)} (\`${reportField(h.q)}\`) |`).join('\n'):'Λίγα δεδομένα ακόμη (χρειάζονται τουλάχιστον 5 απαντήσεις ανά ερώτηση).','');
 out.push('## Τεστ','',exams.length?exams.map(e=>`- ${reportField(e.type)}: ${e.n} τεστ, μέσος βαθμός ${e.avg.toFixed(1)}/20, πέρασαν ${pct(e.pass)}`).join('\n'):'Κανένα ολοκληρωμένο τεστ.','');
 out.push('## Σελίδες όπου μένουν λίγο','',pages.length?pages.map(p=>`- ${reportField(p.path)}: ${p.views} προβολές, ${Math.round(p.secs)} δευτ. ανά προβολή`).join('\n'):'—','');
 out.push('## Κεφάλαια που διαβάστηκαν (ανά μάθημα)','',lessons.length?lessons.map(l=>`- Μάθημα ${reportField(l.course)}: ${l.n}`).join('\n'):'—','');
 out.push('## Εργαστήρια με τη χαμηλότερη επίδοση','',labs.length?labs.map(l=>`- ${reportField(l.lab)}: μέσο ${Math.round(l.avg)}% σε ${l.n} ελέγχους`).join('\n'):'—','');
 out.push('## Κάρτα αρχικής: τι πατήθηκε','',home.length?home.map(h=>`- ${reportField(Object.hasOwn(REASON,h.reason)?REASON[h.reason]:h.reason)}: ${h.n}`).join('\n'):'—','');
 out.push('','Τι κάνουμε: οι ερωτήσεις με το υψηλότερο λάθος ελέγχονται πρώτες (διατύπωση, απάντηση, εξήγηση) με το πρωτόκολλο ανεξάρτητου ελέγχου.');
 return out.join('\n');
}

async function main(){
 const dry=process.argv.includes('--dry');
 const {GA4_SERVICE_ACCOUNT:saRaw,GA4_PROPERTY_ID:prop,REPORT_TOKEN:gh,REPORT_REPO:repo='6d9757cmp5-creator/ekab-spoudi-reports'}=process.env;
 if(!saRaw||!prop){console.log('GA4_SERVICE_ACCOUNT or GA4_PROPERTY_ID not set: no report.');return}
 const sa=JSON.parse(saRaw);
 const tok=await token(sa,'https://www.googleapis.com/auth/analytics.edit https://www.googleapis.com/auth/analytics.readonly');
 try{await ensureCustom(prop,tok)}catch(e){console.log('Custom dimensions not created (%s). Give the service account the Editor role, or add them by hand.',statusLabel(e?.status))}
 const run=body=>api(`https://analyticsdata.googleapis.com/v1beta/properties/${prop}:runReport`,tok,{dateRanges:[{startDate:'7daysAgo',endDate:'yesterday'}],...body}).catch(e=>{console.log('Report request skipped: %s',statusLabel(e?.status));return {}});
 const ev=(name,dims,metrics,extra={})=>run({dimensions:dims.map(n=>({name:n})),metrics:metrics.map(n=>({name:n})),dimensionFilter:eventIs(name),limit:10000,...extra}).then(rows);
 const [q,ex,pg,hm,lb,ls]=await Promise.all([
  ev('question_result',['customEvent:q_id','customEvent:verdict','customEvent:source'],['eventCount']),
  ev('exam_finish',['customEvent:exam_type'],['eventCount','customEvent:grade','customEvent:passed']),
  run({dimensions:[{name:'pagePath'}],metrics:[{name:'screenPageViews'},{name:'userEngagementDuration'}],limit:200}).then(rows),
  ev('home_focus',['customEvent:reason'],['eventCount']),
  ev('lab_check',['customEvent:lab_id'],['eventCount','customEvent:score']),
  ev('lesson_read',['customEvent:course'],['eventCount'])
 ]);
 const day=d=>d.toISOString().slice(0,10),now=new Date();
 const data={from:day(new Date(now-7*864e5)),to:day(new Date(now-864e5)),hard:hardest(q),
  exams:ex.map(r=>({type:r.d[0],n:r.m[0],avg:r.m[0]?r.m[1]/r.m[0]:0,pass:r.m[0]?r.m[2]/r.m[0]:0})),
  pages:pg.filter(r=>r.m[0]>=10).map(r=>({path:r.d[0],views:r.m[0],secs:r.m[1]/r.m[0]})).sort((a,b)=>a.secs-b.secs).slice(0,10),
  home:hm.map(r=>({reason:r.d[0],n:r.m[0]})).sort((a,b)=>b.n-a.n),
  labs:lb.filter(r=>r.m[0]>=3).map(r=>({lab:r.d[0],n:r.m[0],avg:r.m[1]/r.m[0]})).sort((a,b)=>a.avg-b.avg).slice(0,10),
  lessons:ls.map(r=>({course:r.d[0],n:r.m[0]})).sort((a,b)=>b.n-a.n)};
 const text=markdown(data,questionText());
 if(dry||!gh){process.stdout.write(text+'\n');return}
 if(!/^[a-z0-9][a-z0-9-]*\/[a-z0-9_.-]+$/i.test(repo))throw new Error('Invalid reports repository');
 const r=await fetch(`https://api.github.com/repos/${repo}/issues`,{method:'POST',headers:{Authorization:'Bearer '+gh,Accept:'application/vnd.github+json','User-Agent':'ekab-spoudi-report'},
  body:JSON.stringify({title:'Εβδομαδιαία αναφορά μελέτης '+data.to,body:text,labels:['αναφορά μελέτης']})});
 if(!r.ok)throw new Error('GitHub issue failed: '+statusLabel(r.status));
 const issue=(await r.json()).number;
 if(!Number.isSafeInteger(issue)||issue<1)throw new Error('Missing issue number');
 console.log('Report issue: https://github.com/%s/issues/%d',repo,issue);
}
if(process.argv[1]&&import.meta.url.endsWith(process.argv[1].replace(/\\/g,'/').split('/').pop()))main().catch(()=>{console.error('Analytics report failed; verify the protected report configuration and service access.');process.exitCode=1});

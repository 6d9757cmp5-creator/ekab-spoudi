// Free daily AI limit: free accounts stop after the limit; the creator (verified email) and subscribers do not.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs';
// The worker file is plain .js (Cloudflare bundles it); load a temporary .mjs copy beside it for Node.
const copy=new URL('./src/.quota-test-copy.mjs',import.meta.url);
writeFileSync(copy,readFileSync(new URL('./src/index.js',import.meta.url)));
let worker;try{({default:worker}=await import(copy.href))}finally{unlinkSync(copy)}
const ORIGIN='https://6d9757cmp5-creator.github.io';
const kvStore=new Map();
// The creator of the test is a made-up address; its SHA-256 is handed to the worker, so no real
// address is written here. Keep the two in step if the address changes.
const CREATOR_EMAIL='creator@ekab-spoudi.test';
const CREATOR_SHA256=createHash('sha256').update(CREATOR_EMAIL).digest('hex');
const env={OWNER_EMAIL_SHA256:CREATOR_SHA256,AI:{run:async()=>{throw new Error('no model in test')}},GRADES:{get:async k=>kvStore.get(k)??null,put:async(k,v)=>{kvStore.set(k,v)}}};
let account;
globalThis.fetch=async()=>new Response(JSON.stringify(account),{status:200});
const call=()=>worker.fetch(new Request('https://w.test/',{method:'POST',headers:{Origin:ORIGIN,'X-Appwrite-JWT':'jwt','Content-Type':'application/json'},
 body:JSON.stringify({section:'eoppep',questionId:'EOP-A-001',answer:'Καθαρίζει, θερμαίνει και υγραίνει τον αέρα.'})}),env);
const day=new Date().toISOString().slice(0,10);
account={$id:'free1',email:'student@example.com',emailVerification:true,labels:[]};
kvStore.set('quota:free1:'+day,'5');
let r=await call();assert.equal(r.status,402);assert.equal((await r.json()).code,'subscription_required');
account={$id:'own1',email:CREATOR_EMAIL,emailVerification:true,labels:[]};
kvStore.set('quota:own1:'+day,'99');
r=await call();assert.notEqual(r.status,402);
account={$id:'own2',email:CREATOR_EMAIL,emailVerification:false,labels:[]};
kvStore.set('quota:own2:'+day,'5');
r=await call();assert.equal(r.status,402,'unverified email is not the creator');
account={$id:'sub1',email:'x@example.com',emailVerification:true,labels:['subscriber']};
kvStore.set('quota:sub1:'+day,'50');
r=await call();assert.notEqual(r.status,402);
account={$id:'free2',email:'y@example.com',emailVerification:true,labels:[]};
r=await call();assert.notEqual(r.status,402);assert.equal(kvStore.get('quota:free2:'+day),'1');
account={$id:'free3',email:'z@example.com',emailVerification:true,labels:[]};
const items=Array.from({length:10},()=>({section:'eoppep',questionId:'EOP-A-001',answer:'Καθαρίζει τον αέρα.'}));
r=await worker.fetch(new Request('https://w.test/',{method:'POST',headers:{Origin:ORIGIN,'X-Appwrite-JWT':'jwt','Content-Type':'application/json'},body:JSON.stringify({batch:items})}),env);
assert.notEqual(r.status,402);assert.equal(kvStore.get('quota:free3:'+day),'2','a 10-answer exam costs 2 units');
console.log('quota tests ok');

// «Αναφορά λάθους» route: no token → 503; with a token → one GitHub issue, mentions neutralised; 6th report a day → 429.
const report=(text='Λάθος αριθμός συμπιέσεων @someone')=>worker.fetch(new Request('https://w.test/report',{method:'POST',
 headers:{Origin:ORIGIN,'Content-Type':'application/json','CF-Connecting-IP':'203.0.113.9'},
 body:JSON.stringify({text,page:'theory.html?question=EOP-A-001',title:'Ρυθμίσεις εξάσκησης',question:'EOP-A-001'})}),env);
r=await report();assert.equal(r.status,503);
env.GITHUB_ISSUES_TOKEN='test-token';
let sent=[];globalThis.fetch=async(url,init)=>{sent.push({url,body:JSON.parse(init.body)});return new Response('{}',{status:201})};
r=await report();assert.equal(r.status,200);
assert.match(sent[0].url,/api\.github\.com\/repos\/6d9757cmp5-creator\/ekab-spoudi-reports\/issues$/);
assert.ok(!/@someone/.test(sent[0].body.body),'mention neutralised');
assert.deepEqual(sent[0].body.labels,['αναφορά λάθους']);
for(let i=0;i<4;i++)assert.equal((await report()).status,200);
assert.equal((await report()).status,429);
console.log('report tests ok');

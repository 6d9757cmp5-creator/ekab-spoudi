// Free daily AI limit: free accounts stop after the limit; the creator (verified email) and subscribers do not.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs';
// The worker file is plain .js (Cloudflare bundles it); load a temporary .mjs copy beside it for Node.
const copy=new URL('./src/.quota-test-copy.mjs',import.meta.url);
writeFileSync(copy,readFileSync(new URL('./src/index.js',import.meta.url)));
let worker;try{({default:worker}=await import(copy.href))}finally{unlinkSync(copy)}
const ORIGIN='https://6d9757cmp5-creator.github.io';
const kvStore=new Map();
const env={AI:{run:async()=>{throw new Error('no model in test')}},GRADES:{get:async k=>kvStore.get(k)??null,put:async(k,v)=>{kvStore.set(k,v)}}};
let account;
globalThis.fetch=async()=>new Response(JSON.stringify(account),{status:200});
const call=()=>worker.fetch(new Request('https://w.test/',{method:'POST',headers:{Origin:ORIGIN,'X-Appwrite-JWT':'jwt','Content-Type':'application/json'},
 body:JSON.stringify({section:'eoppep',questionId:'EOP-A-001',answer:'Καθαρίζει, θερμαίνει και υγραίνει τον αέρα.'})}),env);
const day=new Date().toISOString().slice(0,10);
account={$id:'free1',email:'student@example.com',emailVerification:true,labels:[]};
kvStore.set('quota:free1:'+day,'5');
let r=await call();assert.equal(r.status,402);assert.equal((await r.json()).code,'subscription_required');
account={$id:'own1',email:'Constantinospapadakes@gmail.com',emailVerification:true,labels:[]};
kvStore.set('quota:own1:'+day,'99');
r=await call();assert.notEqual(r.status,402);
account={$id:'own2',email:'constantinospapadakes@gmail.com',emailVerification:false,labels:[]};
kvStore.set('quota:own2:'+day,'5');
r=await call();assert.equal(r.status,402,'unverified email is not the creator');
account={$id:'sub1',email:'x@example.com',emailVerification:true,labels:['subscriber']};
kvStore.set('quota:sub1:'+day,'50');
r=await call();assert.notEqual(r.status,402);
account={$id:'free2',email:'y@example.com',emailVerification:true,labels:[]};
r=await call();assert.notEqual(r.status,402);assert.equal(kvStore.get('quota:free2:'+day),'1');
console.log('quota tests ok');

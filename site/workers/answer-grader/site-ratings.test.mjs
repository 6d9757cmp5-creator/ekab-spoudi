import {DatabaseSync} from 'node:sqlite';
import {strict as a} from 'node:assert';
import {initRatings, ratingAction,forwardSiteRating} from './src/site-ratings.mjs';
const db=new DatabaseSync(':memory:');
const sql={exec(q,...params){const rows=db.prepare(q).all(...params);return {toArray:()=>rows};}};
initRatings(sql);
const u='a'.repeat(64),v='b'.repeat(64);
const act=(user,op,score)=>ratingAction(sql,user,op,score);
a.deepEqual(act(u,'status')[0],{rating:null,liked:false,totals:null});
a.equal(act(u,'rate',6)[1],400);a.equal(act(u,'rate','5')[1],400);
a.equal(act(u,'rate',5)[0].rating,5);a.equal(act(u,'rate',1)[0].rating,5);
act(u,'like');act(u,'like');
a.equal(act(u,'status')[0].totals.likes,1);a.equal(act(v,'status')[0].totals,null);
act(v,'rate',3);act(v,'like');
a.deepEqual(act(u,'status')[0].totals,{ratings:2,average:4,likes:2});
act(v,'delete');a.deepEqual(act(u,'status')[0].totals,{ratings:1,average:5,likes:1});
let forwarded;
const env={SITE_RATINGS:{idFromName: n=>n,get:()=>({fetch:(_,req)=>{forwarded=JSON.parse(req.body);const [d,s]=act(forwarded.voter,forwarded.action,forwarded.score);return Response.json(d,{status:s});}})}};
a.equal((await forwardSiteRating({}, {id:'test'}, 'status'))[1],503);
a.equal((await forwardSiteRating(env,{id:'verified-account'},'rate',4))[1],200);
a.match(forwarded.voter,/^[a-f0-9]{64}$/);a.equal(JSON.stringify(forwarded).includes('verified-account'),false);
console.log('PASS: no seeds, hidden totals before rating, one vote/like, aggregates, deletion and pseudonyms');
const {default:worker}=await import('./src/index.js');
const nativeFetch=globalThis.fetch;
globalThis.fetch=async (url,init)=>{
 if(!String(url).endsWith('/account'))throw Error('unexpected network request');
 const token=init.headers['X-Appwrite-JWT'];
 return token==='signed-fixture'||token==='another-fixture'?Response.json({$id:token}):new Response(null,{status:401});
};
try{
 const origin='https://6d9757cmp5-creator.github.io';
 const req=(op,token,score,requestOrigin=origin)=>new Request('https://worker.local/site-rating/'+op,{method:'POST',
  headers:{origin:requestOrigin,'Content-Type':'application/json','X-Appwrite-JWT':token},body:JSON.stringify({score,userId:'ignored'})});
 a.equal((await worker.fetch(req('status',''),env)).status,401);
 a.equal((await worker.fetch(req('rate','bad',5),env)).status,401);
 a.equal((await worker.fetch(req('status','signed-fixture',undefined,'https://other.invalid'),env)).status,403);
 a.equal((await worker.fetch(req('status','signed-fixture'),{})).status,503);
 a.equal((await worker.fetch(req('rate','signed-fixture',7),env)).status,400);
 a.equal((await (await worker.fetch(req('status','signed-fixture'),env)).json()).totals,null);
 a.equal((await (await worker.fetch(req('rate','signed-fixture',2),env)).json()).rating,2);
 a.equal((await (await worker.fetch(req('rate','signed-fixture',5),env)).json()).rating,2);
 a.equal((await (await worker.fetch(req('status','another-fixture'),env)).json()).rating,null);
 console.log('PASS: full Worker route guards authentication, origin, score, outcome and storage outages');
}finally{globalThis.fetch=nativeFetch;}

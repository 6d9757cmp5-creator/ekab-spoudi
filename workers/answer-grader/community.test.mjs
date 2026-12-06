import "./site-ratings.test.mjs";
// Leaderboard, study groups and the push reminder, against an in-memory stand-in for Workers KV.
import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {submitScore,topScores,leaveBoard,subscribePush,unsubscribePush,sendReminders} from './src/community.js';

function memoryKV(){
 const m=new Map();
 return {
  async get(k,type){const v=m.get(k);if(!v)return null;return type==='json'?JSON.parse(v.value):v.value},
  async put(k,value,opt={}){m.set(k,{value,metadata:opt.metadata})},
  async delete(k){m.delete(k)},
  async list({prefix}){return {keys:[...m].filter(([k])=>k.startsWith(prefix)).map(([name,v])=>({name,metadata:v.metadata})),list_complete:true}},
  size:()=>m.size
 };
}

const kv=memoryKV();
assert.equal((await submitScore({name:'Α',points:10},{id:'u1'},kv))[1],400,'one-letter name refused');
assert.equal((await submitScore({name:'Νίκη',points:-1},{id:'u1'},kv))[1],400,'negative points refused');
assert.equal((await submitScore({name:'Νίκη',points:120,groups:['abc123','bad']},{id:'u1'},kv))[1],200);
await submitScore({name:'Λέων',points:300,groups:['ABC123']},{id:'u2'},kv);
await submitScore({name:'Μαρία',points:200},{id:'u3'},kv);
let [all]=await topScores({},{id:'u1'},kv);
assert.deepEqual(all.top.map(x=>x.n),['Λέων','Μαρία','Νίκη']);
assert.deepEqual(all.me,{rank:3,p:120,n:'Νίκη'});
assert.equal(all.top[2].me,true);
assert.ok(!('id' in all.top[0]),'account ids never leave the Worker');
await submitScore({name:'Μαρία',points:500},{id:'u3'},kv);
[all]=await topScores({},{id:'u1'},kv);
assert.equal(all.top[0].n,'Μαρία','a new score clears the cached ranking');
const [grp]=await topScores({group:'abc123'},{id:'u1'},kv);
assert.deepEqual(grp.top.map(x=>x.n),['Λέων','Νίκη'],'group view: only its members');
await leaveBoard({id:'u2'},kv);
[all]=await topScores({},{id:'u1'},kv);
assert.equal(all.total,2);

// Push: only real push services, an hour 0–23; gone subscriptions are removed.
assert.equal((await subscribePush({endpoint:'https://evil.example/x',hour:19},kv))[1],400);
assert.equal((await subscribePush({endpoint:'https://fcm.googleapis.com/fcm/send/abc',hour:24},kv))[1],400);
const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Athens',hour:'2-digit',hourCycle:'h23'}).format(new Date()));
await subscribePush({endpoint:'https://fcm.googleapis.com/fcm/send/now',hour},kv);
await subscribePush({endpoint:'https://fcm.googleapis.com/fcm/send/gone',hour},kv);
await subscribePush({endpoint:'https://fcm.googleapis.com/fcm/send/later',hour:(hour+1)%24},kv);
const {privateKey}=generateKeyPairSync('ec',{namedCurve:'P-256'});
const j=privateKey.export({format:'jwk'});
const env={GRADES:kv,VAPID_PRIVATE_KEY:j.d,VAPID_PUBLIC_KEY:Buffer.concat([Buffer.from([4]),Buffer.from(j.x,'base64url'),Buffer.from(j.y,'base64url')]).toString('base64url')};
const calls=[];
globalThis.fetch=async(url,opt)=>{calls.push({url,opt});return {ok:!url.endsWith('gone'),status:url.endsWith('gone')?410:201}};
assert.equal(await sendReminders(env),1);
assert.deepEqual(calls.map(c=>c.url).sort(),['https://fcm.googleapis.com/fcm/send/gone','https://fcm.googleapis.com/fcm/send/now']);
assert.match(calls[0].opt.headers.Authorization,/^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=[\w-]{87}$/);
assert.equal(calls[0].opt.body,undefined,'empty push: no payload');
const left=(await kv.list({prefix:'push:'})).keys.length;
assert.equal(left,2,'the gone subscription was removed');
await unsubscribePush({endpoint:'https://fcm.googleapis.com/fcm/send/now'},kv);
assert.equal((await kv.list({prefix:'push:'})).keys.length,1);
console.log('community: leaderboard, groups and push reminder OK');

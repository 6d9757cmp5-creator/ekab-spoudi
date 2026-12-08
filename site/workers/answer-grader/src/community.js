// Community features on the grader Worker, kept in Workers KV (env.GRADES): an opt-in leaderboard with study
// groups, and a daily study reminder by Web Push. Only a nickname, a points total, group codes and push
// endpoints are stored; no answers, no email. Points are computed on the student's device, so the
// leaderboard is for motivation, not proof.

const WEEK_TTL=60*60*24*120;           // entries disappear 120 days after the last update
const TOP_TTL_MS=10*60*1000;           // the shared ranking is rebuilt at most every 10 minutes
const NAME=/^[\p{L}\p{N} ._-]{2,24}$/u;
const GROUP=/^[A-Z0-9]{6}$/;

const clean=s=>typeof s==='string'?s.trim().replace(/\s+/g,' '):'';

/** POST /lb/submit {name, points, groups} — needs a signed-in user (user.id from the Appwrite JWT). */
export async function submitScore(input,user,kv){
 const name=clean(input?.name),points=Number(input?.points);
 if(!NAME.test(name))return [{error:'Ψευδώνυμο 2–24 γράμματα ή αριθμοί.'},400];
 if(!Number.isInteger(points)||points<0||points>1e7)return [{error:'Μη έγκυροι πόντοι'},400];
 const groups=[...new Set((Array.isArray(input?.groups)?input.groups:[]).map(g=>String(g).toUpperCase()).filter(g=>GROUP.test(g)))].slice(0,5);
 await kv.put('lb:'+user.id,'',{metadata:{n:name,p:points,g:groups,t:Date.now()},expirationTtl:WEEK_TTL});
 await kv.delete('lbtop');
 return [{ok:true},200];
}

/** POST /lb/leave — removes the student from the leaderboard. */
export async function leaveBoard(user,kv){await kv.delete('lb:'+user.id);await kv.delete('lbtop');return [{ok:true},200]}

/** The first few of the board, nicknames and points only: no ids, no groups, nothing else.
    The board is pseudonymous on purpose, so only what a student chose as a nickname ever leaves. */
export async function topFew(kv,howMany=5){
 const list=await allEntries(kv);
 return list.slice(0,howMany).map((x,i)=>({rank:i+1,n:x.n,p:x.p}));
}

async function allEntries(kv){
 const cached=await kv.get('lbtop','json').catch(()=>null);
 if(cached&&Date.now()-cached.at<TOP_TTL_MS)return cached.list;
 const list=[];let cursor;
 for(let page=0;page<10;page++){
  const r=await kv.list({prefix:'lb:',cursor});
  for(const k of r.keys)if(k.metadata&&typeof k.metadata.p==='number')list.push({id:k.name.slice(3),n:k.metadata.n,p:k.metadata.p,g:k.metadata.g||[]});
  if(r.list_complete)break;cursor=r.cursor;
 }
 list.sort((a,b)=>b.p-a.p);
 await kv.put('lbtop',JSON.stringify({at:Date.now(),list:list.slice(0,1000)}),{expirationTtl:3600}).catch(()=>{});
 return list;
}

/** POST /lb/top {group?} — the top 50 (of everyone or of one group) and the student's own place. */
export async function topScores(input,user,kv){
 const group=String(input?.group||'').toUpperCase();
 let list=await allEntries(kv);
 if(group){if(!GROUP.test(group))return [{error:'Μη έγκυρος κωδικός ομάδας'},400];list=list.filter(x=>x.g.includes(group))}
 const mine=list.findIndex(x=>x.id===user.id);
 return [{total:list.length,me:mine>=0?{rank:mine+1,p:list[mine].p,n:list[mine].n}:null,
  top:list.slice(0,50).map((x,i)=>({rank:i+1,n:x.n,p:x.p,me:x.id===user.id}))},200];
}

// ---- Web Push: daily reminder ------------------------------------------------------------------------
const b64u=buf=>btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const fromB64u=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4)),c=>c.charCodeAt(0));
async function hashKey(text){return b64u(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))).slice(0,32)}
const PUSH_HOSTS=/^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com|web\.push\.apple\.com|[a-z0-9.-]+\.push\.apple\.com)\//;

/** POST /push/subscribe {endpoint, hour} — hour 0–23, Greek time. No account needed. */
export async function subscribePush(input,kv){
 const endpoint=String(input?.endpoint||''),hour=Number(input?.hour);
 if(endpoint.length>800||!PUSH_HOSTS.test(endpoint))return [{error:'Μη έγκυρη συνδρομή ειδοποιήσεων'},400];
 if(!Number.isInteger(hour)||hour<0||hour>23)return [{error:'Μη έγκυρη ώρα'},400];
 await kv.put('push:'+await hashKey(endpoint),endpoint,{metadata:{h:hour},expirationTtl:60*60*24*200});
 return [{ok:true},200];
}
export async function unsubscribePush(input,kv){
 const endpoint=String(input?.endpoint||'');if(!endpoint)return [{error:'Λείπει η συνδρομή'},400];
 await kv.delete('push:'+await hashKey(endpoint));return [{ok:true},200];
}

/** VAPID JWT (ES256) for one push service origin. */
async function vapid(endpoint,env){
 const pub=fromB64u(env.VAPID_PUBLIC_KEY);
 const key=await crypto.subtle.importKey('jwk',{kty:'EC',crv:'P-256',d:env.VAPID_PRIVATE_KEY,x:b64u(pub.slice(1,33)),y:b64u(pub.slice(33,65)),ext:true},{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
 const head=b64u(new TextEncoder().encode(JSON.stringify({typ:'JWT',alg:'ES256'})));
 const body=b64u(new TextEncoder().encode(JSON.stringify({aud:new URL(endpoint).origin,exp:Math.floor(Date.now()/1000)+12*3600,sub:'https://6d9757cmp5-creator.github.io/ekab-spoudi/'})));
 const sig=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,new TextEncoder().encode(head+'.'+body));
 return 'vapid t='+head+'.'+body+'.'+b64u(sig)+', k='+env.VAPID_PUBLIC_KEY;
}
const greekHour=(d=new Date())=>Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Athens',hour:'2-digit',hourCycle:'h23'}).format(d));

/** Hourly cron: an empty push (no payload, so no encryption) to everyone whose hour has come. The service
 *  worker shows the reminder text. Gone subscriptions (404/410) are removed. */
export async function sendReminders(env){
 const kv=env.GRADES;if(!kv||!env.VAPID_PUBLIC_KEY||!env.VAPID_PRIVATE_KEY)return 0;
 const hour=greekHour();let sent=0,cursor;
 for(let page=0;page<20;page++){
  const r=await kv.list({prefix:'push:',cursor});
  for(const k of r.keys){
   if(k.metadata?.h!==hour)continue;
   const endpoint=await kv.get(k.name);if(!endpoint)continue;
   const res=await fetch(endpoint,{method:'POST',headers:{TTL:String(4*3600),Urgency:'normal',Authorization:await vapid(endpoint,env)}}).catch(()=>null);
   if(res&&(res.status===404||res.status===410))await kv.delete(k.name);else if(res&&res.ok)sent++;
  }
  if(r.list_complete)break;cursor=r.cursor;
 }
 return sent;
}

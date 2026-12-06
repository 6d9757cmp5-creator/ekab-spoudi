const TABLE = 'site_ratings_v1';
export function initRatings(sql) {
  sql.exec(`CREATE TABLE IF NOT EXISTS ${TABLE} (
    voter TEXT PRIMARY KEY NOT NULL,
    rating INTEGER CHECK (rating IS NULL OR rating BETWEEN 1 AND 5),
    liked INTEGER NOT NULL DEFAULT 0 CHECK (liked IN (0,1))
  ) STRICT`);
}
export function ratingAction(sql, voter, action, score) {
  if (typeof voter!=='string' || !/^[0-9a-f]{64}$/.test(voter)) return [{error:'invalid_user'},400];
  if (action==='rate') {
    if (!Number.isInteger(score)||score<1||score>5) return [{error:'invalid_rating'},400];
    sql.exec(`INSERT INTO ${TABLE} (voter,rating) VALUES (?,?)
      ON CONFLICT(voter) DO UPDATE SET rating=excluded.rating WHERE rating IS NULL`, voter, score);
  } else if (action==='like'){
    sql.exec(`INSERT INTO ${TABLE} (voter,liked) VALUES (?,1)
      ON CONFLICT(voter) DO UPDATE SET liked=1 WHERE liked=0`, voter);
  } else if(action==='delete'){
    sql.exec(`DELETE FROM ${TABLE} WHERE voter=?`,voter);
    return [{ok:true},200];
  } else if (action!=='status') return [{error:'not_found'},404];
  const row=sql.exec(`SELECT rating,liked FROM ${TABLE} WHERE voter=?`,voter).toArray()[0];
  const rating=row?.rating??null,liked=row?.liked===1;
  let totals=null;
  if(rating!==null){
    const t=sql.exec(`SELECT COUNT(rating) AS ratings, AVG(rating) AS average,
      COALESCE(SUM(liked),0) AS likes FROM ${TABLE}`).toArray()[0];
    totals={ratings:t.ratings,average:t.average,likes:t.likes};
  }
  return [{rating,liked,totals},200];
}
export class SiteRatings {
  constructor(state){ this.sql=state.storage.sql; initRatings(this.sql); }
  async fetch(request){ try{
    const body=await request.json();
    const [data,status]=ratingAction(this.sql,body.voter,body.action,body.score);
    return Response.json(data,{status});
  }catch{return Response.json({error:'unavailable'},{status:503});}}
}
export async function forwardSiteRating(env,user,action,score){
  if(!env.SITE_RATINGS) return [{error:'unavailable'},503];
  const data=new TextEncoder().encode('ekab-site-ratings:'+user.id);
  const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
  const voter=Array.from(bytes,v=>v.toString(16).padStart(2,'0')).join('');
  const stub=env.SITE_RATINGS.get(env.SITE_RATINGS.idFromName('main-v1'));
  const r=await stub.fetch('https://internal.invalid/ratings',{method:'POST',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({voter,action,score})});
  return [await r.json(),r.status];
}

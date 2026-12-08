import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../../services/learning-model/model.js';
import {queue,record,nextDays,when,RATINGS} from './core.mjs';
const M=globalThis.EkabLearningModel,DAY=86400000,now=Date.UTC(2026,11,3);
const bank=JSON.parse(fs.readFileSync(new URL('../../saek-exams-bank.json',import.meta.url),'utf8')).items;

test('new student: only new cards, in syllabus order, 20 per round',()=>{
 const q=queue(bank,{},M,{now});
 assert.equal(q.due,0);assert.equal(q.fresh,bank.length);assert.equal(q.ids.length,20);
 assert.equal(q.ids[0],bank[0].id);
});
test('a card answered long ago is due before new ones; a fresh correct answer is not due',()=>{
 const [a,b]=bank;
 const h={[a.id]:{correct:1,partial:0,incorrect:0,lastAt:now-30*DAY},[b.id]:{correct:1,partial:0,incorrect:0,lastAt:now-60000}};
 const q=queue(bank,h,M,{now});
 assert.equal(q.due,1);assert.equal(q.ids[0],a.id);assert.ok(!q.ids.includes(b.id));
});
test('course filter and read chapters first',()=>{
 const c=bank.find(q=>q.courseId==='05'),later=bank.filter(q=>q.courseId==='05').at(-1);
 const q=queue(bank,{},M,{now,course:'05',readSet:new Set(['05.'+later.chapter])});
 assert.ok(q.ids.every(id=>id.startsWith('saek-05-')));
 assert.equal(bank.find(x=>x.id===q.ids[0]).chapter,later.chapter);
 assert.ok(c);
});
test('record writes the same shape as the SAEK tests',()=>{
 const h={};assert.ok(record(h,'x','correct',5));assert.ok(record(h,'x','incorrect',9));
 assert.deepEqual(h.x,{correct:1,partial:0,incorrect:1,lastAt:9});
 assert.equal(record(h,'x','maybe'),false);
 assert.deepEqual(RATINGS.map(r=>r.id),['incorrect','partial','correct']);
});
test('knowing a card pushes it further away than missing it',()=>{
 const r={correct:2,partial:0,incorrect:0};
 assert.ok(nextDays(r,'correct',M)>nextDays(r,'partial',M));
 assert.ok(nextDays(r,'partial',M)>nextDays(r,'incorrect',M));
 assert.equal(when(0.6),'αύριο');assert.equal(when(4.2),'σε 4 μέρες');assert.equal(when(65),'σε 2 μήνες');
});

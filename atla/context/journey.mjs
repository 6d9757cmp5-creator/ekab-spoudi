/**
 * One educational journey across SAEK, EOPPEP, anatomy, pharmacy, protocols and MENTOR.
 * Public topic/heading and an allowlisted return page only; NO grades, notes, answer
 * text, account IDs, clinical records, chat, localStorage or personal information.
 * Context is visible in the URL and is never used to answer active exams.
 */
import {ALL_TOPICS} from '../../app/study/protocols-data.mjs';

const TOPICS=new Set(ALL_TOPICS.map(item=>item.id));
const SOURCES=new Set([
  'pages/study/saek.html','pages/practice/eoppep.html','pages/toolbox/farmaka.html','pages/practice/seminar-prep.html',
  'pages/labs/mentor-ecg.html','pages/toolbox/protocols.html','ui-tools/anatomy-3d/index.html'
]);
const COURSE=/^saek-course-(?:0[1-9]|1[0-9]|20)\.html$/;
const tidy=(value,max)=>String(value??'').replace(/[\x00-\x1f\x7f<>]/g,' ').replace(/\s+/g,' ').trim().slice(0,max);
export function validTopic(id){return TOPICS.has(id)?id:'';}
export function validSource(path){return SOURCES.has(path)||COURSE.test(String(path))?path:'';}
export function safeFocus(value){return tidy(value,90);}
export function safeChapter(value){return /^lesson-(?:[1-9]|[1-9][0-9]|100)$/.test(String(value||''))?value:'';}
export function contextFromQuery(query){
  const q=query instanceof URLSearchParams?query:new URLSearchParams(String(query||'').replace(/^\?/,''));
  const topic=validTopic(q.get('topic'));
  if(!topic)return null;
  const chapter=safeChapter(q.get('chapter'));
  return {topic,from:validSource(q.get('from')),focus:safeFocus(q.get('focus')),...(chapter?{chapter}:{})};
}
export function makeJourneyUrl(page,{topic,from='',focus='',chapter=''},view=''){
  if(page!=='pages/labs/mentor-lab.html')return '';
  const id=validTopic(topic);
  if(!id)return '';
  const params=new URLSearchParams({topic:id});
  const source=validSource(from);
  if(source)params.set('from',source);
  const caption=safeFocus(focus);
  if(caption)params.set('focus',caption);
  if(source&&COURSE.test(source)&&safeChapter(chapter))params.set('chapter',chapter);
  return page+'?'+params.toString()+'#mentor-presence';
}
export function topicForSource(from){
  const source=validSource(from);
  if(COURSE.test(source)||source==='pages/study/saek.html')return 'saek';
  return {
    'pages/practice/eoppep.html':'eoppep','pages/toolbox/farmaka.html':'pharmacy',
    'pages/practice/seminar-prep.html':'seminars','pages/labs/mentor-ecg.html':'ecg',
    'pages/toolbox/protocols.html':'trauma',
    'ui-tools/anatomy-3d/index.html':'anatomy'
  }[source]||'';
}
export function sourceFromPath(path){
  const raw=String(path||'');
  if(raw.endsWith('/ui-tools/anatomy-3d/index.html'))return 'ui-tools/anatomy-3d/index.html';
  return validSource(raw.split('/').pop());
}
export function journeyFromPage(path,focus='',chapter=''){
  const from=sourceFromPath(path),topic=topicForSource(from);
  const ch=COURSE.test(from)?safeChapter(chapter):'';
  return topic?{topic,from,focus:safeFocus(focus),...(ch?{chapter:ch}:{})}:null;
}
export function returnPage(context){
 const from=context?validSource(context.from):'';
 return from&&COURSE.test(from)&&safeChapter(context.chapter)?from+'#'+context.chapter:from;
}

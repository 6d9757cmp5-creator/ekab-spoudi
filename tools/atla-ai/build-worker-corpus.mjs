#!/usr/bin/env node
/**
 * Builds one copy of the published Greek study material (tools/atla-ai/build/corpus.json), with the book
 * library, as grounding for an AI service: a passage counts only if its text appears word for word here.
 * The chat Worker that used it was removed (03/12/2026); the corpus is kept for the AI grader and later AI.
 * Usage: node tools/atla-ai/build-worker-corpus.mjs (writes tools/atla-ai/build/corpus.json)
 */
import {readFileSync,writeFileSync,existsSync,mkdirSync,readdirSync} from 'node:fs';
import {SOURCES,parsePublishedSource,transformSource} from '../../atla/knowledge/read-only-index.mjs';

/** Same normalisation on both sides: whitespace collapsed, case and accents kept. */
export const squash=text=>String(text??'').replace(/\s+/g,' ').trim();
export const recordKey=(file,id)=>file+'#'+id;

export function buildCorpus(root='.'){
 const records={};let count=0;
 for(const source of SOURCES){
  const path=root+'/'+source.file;
  if(!existsSync(path))continue;
  const rows=transformSource(source,parsePublishedSource(source,readFileSync(path,'utf8')));
  for(const r of rows){if(!r.body)continue;records[recordKey(source.file,r.id)]={title:squash(r.title),body:squash(r.body),href:r.href||null};count++}
 }
 const glossary=JSON.parse(readFileSync(root+'/medical-terms.json','utf8')).items||[];
 for(const t of glossary)if(t.term&&t.definition){records[recordKey('medical-terms.json',t.term)]={title:squash(t.term),body:squash(t.definition),href:null};count++}
 // Book library (mentor/library/corpus): the owner confirmed the rights for AI use (03/12/2026). Each passage keeps
 // its licence and source. A non-commercial book (WHO-ICRC BEC, CC BY-NC-SA) goes in only with a recorded
 // "permission" field in its file; the text itself is never altered, so answers can still be checked word for word.
 const LIB=root+'/mentor/library/corpus';
 if(existsSync(LIB))for(const f of readdirSync(LIB).filter(f=>f.endsWith('.json')&&f!=='manifest.json').sort()){
  const book=JSON.parse(readFileSync(LIB+'/'+f,'utf8'));
  if(!Array.isArray(book.passages)||(/\bNC\b|non-?commercial/i.test(book.licence||'')&&!book.permission))continue;
  for(const x of book.passages)if(x&&x.id&&x.text){records[recordKey('mentor/library/corpus/'+f,x.id)]={title:squash(book.title+(x.section&&x.section!=='whole-book'?' · '+x.section:'')),body:squash(x.text),href:book.origin||null,licence:book.licence||null,...(book.permission?{permission:book.permission}:{})};count++}
 }
 return {version:new Date().toISOString().slice(0,10),count,records};
}

if(process.argv[1]&&import.meta.url.endsWith(process.argv[1].replace(/\\/g,'/').split('/').pop())){
 mkdirSync('tools/atla-ai/build',{recursive:true});
 const out='tools/atla-ai/build/corpus.json';
 const corpus=buildCorpus('.');
 writeFileSync(out,JSON.stringify(corpus));
 console.log(out+':',corpus.count,'records,',Math.round(JSON.stringify(corpus).length/1024),'KB');
}

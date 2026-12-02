#!/usr/bin/env node
/**
 * Builds one copy of the published Greek study material (tools/atla-ai/build/corpus.json), with the book
 * library, as grounding for an AI service: a passage counts only if its text appears word for word here.
 * The chat Worker that used it was removed (03/12/2026); the corpus is kept for the AI grader and later AI.
 * Usage: node tools/atla-ai/build-worker-corpus.mjs (writes tools/atla-ai/build/corpus.json)
 */
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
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
 return {version:new Date().toISOString().slice(0,10),count,records};
}

if(process.argv[1]&&import.meta.url.endsWith(process.argv[1].replace(/\\/g,'/').split('/').pop())){
 mkdirSync('tools/atla-ai/build',{recursive:true});
 const out='tools/atla-ai/build/corpus.json';
 const corpus=buildCorpus('.');
 writeFileSync(out,JSON.stringify(corpus));
 console.log(out+':',corpus.count,'records,',Math.round(JSON.stringify(corpus).length/1024),'KB');
}

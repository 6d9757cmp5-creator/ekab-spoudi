#!/usr/bin/env node
/**
 * Builds farmaka-search.json (the pharmacology entries of the app-wide search) from the drug catalog.
 * Run after editing tools/pharmacology/farmaka-catalog.js: node tools/pharmacology/build-search.mjs
 * The search shows name, category and mechanism only; doses stay on the drug card itself.
 */
import {readFileSync,writeFileSync} from 'node:fs';
import {assetInputUrl} from '../ci/asset-layout.mjs';
const ASSIGN='window.EKAB_PHARMA=';
// The catalogue is a single assignment of a JSON object, so it is parsed rather than run.
// Executing a data file to read it gives the file the power to do anything the build can;
// if the shape ever stops being plain JSON, build-search.test.mjs fails and says so.
export function catalog(){
 const text=readFileSync(new URL('./farmaka-catalog.js',import.meta.url),'utf8');
 const at=text.indexOf(ASSIGN);
 if(at<0)throw new Error('farmaka-catalog.js no longer starts with '+ASSIGN);
 const body=text.slice(at+ASSIGN.length).trim().replace(/;\s*$/,'');
 const data=JSON.parse(body);
 if(!Array.isArray(data.medicines))throw new Error('farmaka-catalog.js has no medicines array');
 return data.medicines;
}
export function searchItems(medicines=catalog()){
 return medicines.map(m=>({kind:'page',title:m.name,subtitle:'Φαρμακολογία · '+m.category+' · '+m.english,
  preview:String(m.mechanism||'').slice(0,220),href:'farmaka.html#drug-'+m.id,
  searchText:[m.name,m.english,m.category,m.mechanism].join(' '),keywords:'φάρμακο φαρμακολογία '+m.english}));
}
if(import.meta.url===`file:///${process.argv[1]?.replace(/\\/g,'/').replace(/^\//,'')}`){
 const out=assetInputUrl(new URL('../../',import.meta.url),'farmaka-search.json');
 writeFileSync(out,JSON.stringify({items:searchItems()})+'\n');
 console.log('farmaka-search.json:',searchItems().length,'drugs');
}

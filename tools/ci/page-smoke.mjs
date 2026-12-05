#!/usr/bin/env node
/**
 * Opens every published page in Chromium and fails on uncaught JavaScript errors.
 * Network failures of outside services (sign-in, CDNs) are not counted: the pages
 * must keep working without them. Usage: node tools/ci/page-smoke.mjs http://127.0.0.1:8799
 */
import {readdirSync} from 'node:fs';
import {chromium} from 'playwright';
const base=(process.argv[2]||'http://127.0.0.1:8799').replace(/\/$/,'');
const skip=/^(pr6-images-preview|oauth-callback)\.html$/;
// Οι σελίδες ζουν σε pages/<ενότητα>/ από 5/12/2026· η σάρωση κατεβαίνει στο δέντρο.
const SKIP_DIRS=new Set(['node_modules','vendor','third_party','.git','.claude','media','assets','styles']);
function walk(dir,rel=''){
 const out=[];
 for(const e of readdirSync(dir,{withFileTypes:true})){
  if(e.name.startsWith('.')||SKIP_DIRS.has(e.name))continue;
  if(e.isDirectory())out.push(...walk(dir+'/'+e.name,rel+e.name+'/'));
  else if(e.name.endsWith('.html')&&!skip.test(e.name))out.push(rel+e.name);
 }
 return out;
}
const pages=[...walk('.'),'ui-tools/anatomy-3d/index.html'];
const browser=await chromium.launch();
const failures=[];
for(const [i,page] of pages.entries()){
 for(const viewport of [{width:390,height:844},{width:1280,height:800}]){
  const context=await browser.newContext({viewport,serviceWorkers:'block'});
  const tab=await context.newPage();const errors=[];
  tab.on('pageerror',e=>errors.push(e.message.split('\n')[0]));
  try{await tab.goto(base+'/'+page,{waitUntil:'load',timeout:45000});await tab.waitForTimeout(1500)}
  catch(e){errors.push('did not load: '+e.message.split('\n')[0])}
  if(errors.length)failures.push(page+' ('+viewport.width+'px): '+[...new Set(errors)].join(' | '));
  await context.close();
 }
 process.stdout.write('.'+((i+1)%20?'':'\n'));
}
await browser.close();
console.log('');
if(failures.length){console.error(failures.length+' page(s) with errors:\n'+failures.join('\n'));process.exit(1)}
console.log('OK · '+pages.length+' pages load without JavaScript errors on phone and desktop width');

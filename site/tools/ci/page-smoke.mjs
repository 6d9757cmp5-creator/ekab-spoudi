#!/usr/bin/env node
/**
 * Opens every published page in Chromium and fails on uncaught JavaScript errors.
 * Network failures of outside services (sign-in, CDNs) are not counted: the pages
 * must keep working without them. Usage: node tools/ci/page-smoke.mjs http://127.0.0.1:8799
 *
 * Pages open in parallel (PAGE_SMOKE_CONCURRENCY, default 6), each in its own context,
 * so one page never sees another's state. Failures are reported in page order.
 */
import {readdirSync} from 'node:fs';
import {chromium} from 'playwright';
const base=(process.argv[2]||'http://127.0.0.1:8799').replace(/\/$/,'');
const skip=/^(pr6-images-preview|oauth-callback)\.html$/;
const pages=[...readdirSync('.').filter(f=>f.endsWith('.html')&&!skip.test(f)),'ui-tools/anatomy-3d/index.html'];
const viewports=[{width:390,height:844},{width:1280,height:800}];
const jobs=pages.flatMap(page=>viewports.map(viewport=>({page,viewport})));
const limit=Math.max(1,Number(process.env.PAGE_SMOKE_CONCURRENCY)||6);
const browser=await chromium.launch();
const results=new Array(jobs.length);
let next=0,done=0;
async function worker(){
 while(next<jobs.length){
  const index=next++;const {page,viewport}=jobs[index];
  const context=await browser.newContext({viewport,serviceWorkers:'block'});
  const tab=await context.newPage();const errors=[];
  tab.on('pageerror',e=>errors.push(e.message.split('\n')[0]));
  try{await tab.goto(base+'/'+page,{waitUntil:'load',timeout:45000});await tab.waitForTimeout(1500)}
  catch(e){errors.push('did not load: '+e.message.split('\n')[0])}
  results[index]=errors.length?page+' ('+viewport.width+'px): '+[...new Set(errors)].join(' | '):null;
  await context.close();
  done++;process.stdout.write('.'+(done%40?'':'\n'));
 }
}
await Promise.all(Array.from({length:Math.min(limit,jobs.length)},worker));
await browser.close();
console.log('');
const failures=results.filter(Boolean);
if(failures.length){console.error(failures.length+' page(s) with errors:\n'+failures.join('\n'));process.exit(1)}
console.log('OK · '+pages.length+' pages load without JavaScript errors on phone and desktop width');

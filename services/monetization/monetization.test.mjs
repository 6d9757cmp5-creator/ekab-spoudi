import assert from 'node:assert/strict';
import test from 'node:test';
import {adPage,paypalLink,TREATS} from './monetization.mjs';

test('ads only on reading pages of «Μελέτη»',()=>{
 for(const p of ['/ekab-spoudi/study.html','/ekab-spoudi/chapter.html','/ekab-spoudi/saek-course-03.html','/x/theory.html'])assert.equal(adPage(p,''),true,p);
 for(const p of ['/ekab-spoudi/','/ekab-spoudi/index.html','/ekab-spoudi/exam-sim.html','/ekab-spoudi/practice.html','/ekab-spoudi/flashcards.html','/ekab-spoudi/mentor-library.html','/ekab-spoudi/progress-v6.html','/ekab-spoudi/legal.html'])assert.equal(adPage(p,''),false,p);
 assert.equal(adPage('/x/theory.html','?mode=exam'),false);
 assert.equal(adPage('/x/seminar-prep.html','?section=practice'),false);
});

test('«κέρασέ με»: fixed PayPal amounts, starting at one espresso',()=>{
 assert.deepEqual(TREATS.slice(0,2),[['Ένας εσπρέσο',1],['Διπλός εσπρέσο',2]]);
 assert.equal(paypalLink(1,'ekab'),'https://paypal.me/ekab/1EUR');
 assert.equal(paypalLink(0,'ekab'),'https://paypal.me/ekab');
});

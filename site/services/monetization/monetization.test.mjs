import assert from 'node:assert/strict';
import test from 'node:test';
import {paypalLink,TREATS,donationsOn,PAYPAL_ME} from './monetization.mjs';


test('«κέρασέ με»: fixed PayPal amounts, starting at one espresso',()=>{
 assert.deepEqual(TREATS.slice(0,2),[['Ένας εσπρέσο',1],['Διπλός εσπρέσο',2]]);
 assert.equal(paypalLink(1,'ekab'),'https://paypal.me/ekab/1EUR');
 assert.equal(paypalLink(0,'ekab'),'https://paypal.me/ekab');
});

test('donations are on for a valid paypal.me name',()=>{
 assert.equal(PAYPAL_ME,'cretapsyy');
 assert.equal(donationsOn(),true);
});

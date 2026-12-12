import { client } from './appwrite-client.js?app=27.1.68';
import { Account } from './vendor/appwrite-29.1.0/account.js';
import { finishTelegramReturn } from './app/account/telegram-return.mjs';

const WORKER = 'https://ekab-spoudi-answer-grader.6d9757cmp5.workers.dev/telegram-login';
const account = new Account(client);

finishTelegramReturn({
  href: location.href,
  clearAddress: href => history.replaceState(null, '', href),
  exchange: async data => {
    const response = await fetch(WORKER, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
    });
    if (!response.ok) throw new Error('telegram-rejected');
    return response.json();
  },
  createSession: data => account.createSession(data),
  closeSession: () => account.deleteSession('current'),
  getUser: () => account.get()
}).then(() => {
  location.replace(new URL('./index.html?login=success', import.meta.url).href);
}).catch(() => {
  document.getElementById('authStatus').textContent =
    'Η σύνδεση με Telegram δεν ολοκληρώθηκε. Επέστρεψε στην εφαρμογή και δοκίμασε ξανά. Η τοπική πρόοδός σου δεν επηρεάστηκε.';
});

import { client, cloudFeatures } from './appwrite-client.js?app=27.1.68';
import { Account } from './vendor/appwrite-29.1.0/account.js';
import {STUDY_KEY,nextSchedule,localDayKey} from './services/recall/selector.mjs';
const EKAB_ACCOUNT_BASE=new URL('./',document.currentScript?.src||location.href);

const account = new Account(client);
let user = null;
let initialized = false;
// 'none' once the server said there is no session (401), so guests do not ask again on every page.
// A Google login (?login=…) always asks again; a network error never changes the hint.
const SESSION_HINT = 'ekab.account.session-hint';
function sessionHint(value) {
  try { if (value) localStorage.setItem(SESSION_HINT, value); return localStorage.getItem(SESSION_HINT); } catch { return null; }
}

// Keep return URLs on this installation, including the GitHub Pages subdirectory.
export function loginWithGoogle() {
  if (!cloudFeatures.googleLogin) throw new Error('google-not-configured');
  const success = new URL('./oauth-callback.html', import.meta.url).href;
  const failure = new URL('./index.html?login=failed', import.meta.url).href;
  return account.createOAuth2Token({ provider: 'google', success, failure });
}

// Telegram login. The widget popup signs the user's Telegram data; our Worker checks that signature with the
// bot token and answers with a one-time Appwrite token. The page never sees the bot token and cannot fake a user.
const TELEGRAM_LOGIN_URL = 'https://ekab-spoudi-answer-grader.6d9757cmp5.workers.dev/telegram-login';
// Telegram's widget wants the bot's numeric id, not its @username.
const TELEGRAM_BOT_ID = '9189611721';
const TELEGRAM_WIDGET = 'https://telegram.org/js/telegram-widget.js?22';
let widgetScript = null;

/** Loads Telegram's widget script once, on the first login attempt, so no third-party script runs unasked. */
function loadTelegramWidget() {
  if (window.Telegram?.Login) return Promise.resolve(true);
  if (widgetScript) return widgetScript;
  widgetScript = new Promise(resolve => {
    const script = document.createElement('script');
    script.src = TELEGRAM_WIDGET;
    script.async = true;
    script.onload = () => resolve(Boolean(window.Telegram?.Login));
    script.onerror = () => { widgetScript = null; resolve(false); };
    document.head.append(script);
  });
  return widgetScript;
}

/** Opens the Telegram widget popup and resolves with what Telegram signed, or null if the user closed it. */
export async function requestTelegramAuth(botId = TELEGRAM_BOT_ID) {
  if (!await loadTelegramWidget()) return null;
  return new Promise(resolve => {
    const widget = window.Telegram?.Login;
    if (!widget || typeof widget.auth !== 'function') { resolve(null); return; }
    try { widget.auth({ bot_id: botId, request_access: false }, data => resolve(data || null)); }
    catch { resolve(null); }
  });
}

export async function loginWithTelegram() {
  if (!cloudFeatures.telegramLogin) throw new Error('telegram-not-configured');
  const data = await requestTelegramAuth();
  if (!data) throw new Error('telegram-cancelled');
  const response = await fetch(TELEGRAM_LOGIN_URL, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
  });
  if (!response.ok) throw new Error('telegram-rejected');
  const { userId, secret } = await response.json();
  if (!userId || !secret) throw new Error('telegram-rejected');
  return account.createSession(userId, secret);
}

export function initAccountUI() {
  if (initialized) return;
  initialized = true;
  let triggers = [...document.querySelectorAll('[data-account-open]')];
  if (!triggers.length) {
    const host = document.querySelector('.header-row .utility, .top .utility');
    if (host) {
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'account-button';
    trigger.setAttribute('data-account-open', '');
    trigger.textContent = 'Σύνδεση';
    host.prepend(trigger);
    triggers = [trigger];
    }
  }
  for (const trigger of triggers) {
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-controls', 'accountDialog');
    trigger.disabled = false;
  }
  const dialog = document.createElement('dialog');
  let syncManager = null;
  dialog.id = 'accountDialog';
  dialog.setAttribute('aria-labelledby', 'accountTitle');
  dialog.innerHTML = `<div class="dialog-inner account-dialog">
    <div class="account-dialog-heading"><h2 id="accountTitle">Ο λογαριασμός σου</h2><button class="dialog-close" type="button" aria-label="Κλείσιμο λογαριασμού">×</button></div>
    <p data-account-message></p>
    <button class="btn google-signin full" type="button" data-google-login><span class="google-mark" aria-hidden="true">G</span>Συνέχεια με Google</button>
    <button class="btn telegram-signin full" type="button" data-telegram-login><span class="telegram-mark" aria-hidden="true">✈</span>Συνέχεια με Telegram</button>
    <button class="btn secondary full apple-signin" type="button" disabled aria-describedby="appleSoon">Συνέχεια με Apple <span id="appleSoon" class="soon-tag">Σύντομα</span></button>
    <a class="btn secondary full" href="pages/you/subscription.html">Συνδρομή</a>
    <button class="btn secondary full" type="button" data-account-logout hidden>Αποσύνδεση</button>
    <button class="btn secondary full account-delete" type="button" data-account-delete hidden>Διαγραφή λογαριασμού</button>
    <section class="cloud-controls" data-cloud-controls hidden><h3>Συγχρονισμός συσκευών</h3>
      <p data-cloud-status role="status" aria-live="polite">Έλεγχος συγχρονισμού…</p>
      <div class="actions"><button class="btn compact" data-sync-enable type="button">Ενεργοποίηση σε αυτή τη συσκευή</button><button class="btn compact" data-sync-now type="button" hidden>Συγχρονισμός τώρα</button><button class="btn compact secondary" data-sync-pause type="button" hidden>Παύση</button></div>
      <p class="small muted">Πρόοδος ΕΟΠΠΕΠ/ΣΑΕΚ/σεμιναρίων, σημειώσεις, PDF και ρυθμίσεις. Ιδιωτικά στον λογαριασμό σου. Δωρεάν όριο: 50 MB ανά PDF.</p>
      <button class="btn compact ghost" data-sync-recover type="button">Ανάκτηση τοπικού αντιγράφου</button>
    </section>
    <details class="fold storage-panel"><summary>Αποθήκευση, αντίγραφα &amp; ενημερώσεις <span class="storage-summary-note">Στη συσκευή σου</span></summary><div class="body">
<p class="sync-summary" data-sync-summary role="status" aria-live="polite">Τα τοπικά αντίγραφα είναι διαθέσιμα χωρίς σύνδεση Google.</p><div class="storage-intro"><p>Η πρόοδός σου αποθηκεύεται αυτόματα σε αυτή τη συσκευή.</p><p class="save-state" data-save-status role="status" aria-live="polite">Έλεγχος αποθήκευσης…</p></div>
<div class="backup-grid">
<section class="backup-card"><h3>Κράτησε ένα αντίγραφο</h3><p>Κατέβασε την πρόοδο ΕΟΠΠΕΠ και ΣΑΕΚ για να τη μεταφέρεις ή να την επαναφέρεις.</p><button class="btn compact" data-export-all type="button">Λήψη αντιγράφου προόδου</button><p class="small muted backup-hint">Τα προσωπικά PDF εξάγονται ξεχωριστά από τη βιβλιοθήκη «Τα PDF μου».</p></section>
<section class="backup-card"><h3>Επαναφορά από αντίγραφο</h3><p>Επίλεξε το αρχείο JSON που είχες εξαγάγει. Θα ζητηθεί επιβεβαίωση πριν αντικατασταθεί η πρόοδος.</p><div class="file-select"><input id="importEverything" data-restore-all type="file" accept=".json,application/json" aria-label="Επιλογή αρχείου αντιγράφου προόδου"><label class="btn compact secondary" for="importEverything">Επιλογή αρχείου JSON</label><span data-file-label>Δεν έχει επιλεγεί αρχείο</span></div></section>
</div>
<div class="app-version-row"><div><strong>Έκδοση <span id="currentAppVersion">v27.1.73</span></strong><p id="updateCheckStatus" role="status" aria-live="polite">Έλεγχος διαθέσιμης έκδοσης…</p></div><button class="btn compact secondary" id="checkAppUpdates" type="button">Έλεγχος ενημέρωσης</button></div>
<details class="storage-advanced"><summary>Προχωρημένες επιλογές</summary><div class="advanced-content"><h3>Παλαιό αντίγραφο ΕΟΠΠΕΠ</h3><p class="small muted">Μόνο για παλαιότερα αρχεία προόδου v15–v19.</p><div class="file-select"><input id="restore" type="file" accept=".json,application/json" aria-label="Επιλογή παλαιού αντιγράφου ΕΟΠΠΕΠ"><label class="btn compact secondary" for="restore">Επιλογή παλαιού JSON</label><span data-file-label>Δεν έχει επιλεγεί αρχείο</span></div><p class="small muted" id="restoreNotice" role="status" aria-live="polite"></p><div class="reset-progress"><h3>Επαναφορά προόδου ανά ενότητα</h3><p>Διάλεξε τι θέλεις να μηδενίσεις. Τα προσωπικά PDF, ο λογαριασμός και οι ρυθμίσεις σύνδεσης δεν διαγράφονται.</p>
<div class="actions"><button class="btn compact danger-button" data-reset-scope="all" type="button">Μηδενισμός όλων</button><button class="btn compact danger-button" data-reset-scope="eoppep" type="button">Μηδενισμός ΕΟΠΠΕΠ</button><button class="btn compact danger-button" data-reset-scope="saek" type="button">Μηδενισμός ΣΑΕΚ</button><button class="btn compact danger-button" data-reset-scope="seminar:bls" type="button">Μηδενισμός BLS/AED</button><button class="btn compact danger-button" data-reset-scope="seminar:pbls" type="button">Μηδενισμός PBLS</button><button class="btn compact danger-button" data-reset-scope="seminar:ils" type="button">Μηδενισμός ILS</button><button class="btn compact danger-button" data-reset-scope="seminar:phtls" type="button">Μηδενισμός PHTLS</button><button class="btn compact danger-button" data-reset-scope="seminar:als" type="button">Μηδενισμός ALS</button></div><p class="small muted" data-reset-notice role="status" aria-live="polite"></p></div></div></details>
</div></details>
    <details class="fold atlas-recall-settings"><summary>Υπενθυμίσεις επανάληψης</summary><div class="body">
      <p class="small muted" data-atlas-recall-status role="status" aria-live="polite"></p>
      <button class="btn compact secondary" type="button" data-atlas-recall-toggle>Παύση υπενθυμίσεων</button>
      <p class="small muted">Αυτόματες ερωτήσεις μόνο από διαβασμένη ύλη, χωρίς μόνιμο κουμπί στις σελίδες.</p>
    </div></details>
    <p class="account-local-note">Η πρόοδος μένει πάντα και στη συσκευή σου.</p>
    <p class="small muted" data-appwrite-status role="status" aria-live="polite"></p>
  </div>`;
  document.body.append(dialog);
  const message = dialog.querySelector('[data-account-message]');
  const login = dialog.querySelector('[data-google-login]');
  const telegramLogin = dialog.querySelector('[data-telegram-login]');
  const logout = dialog.querySelector('[data-account-logout]');
  const remove = dialog.querySelector('[data-account-delete]');
  const recallToggle=dialog.querySelector('[data-atlas-recall-toggle]');
  const recallStatus=dialog.querySelector('[data-atlas-recall-status]');
  function recallSettings(){
    try {
      const item=localStorage.getItem(STUDY_KEY);
      if(!item)return null;
      const parsed=JSON.parse(item);
      return parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed:null;
    }catch{return null}
  }
  function paintRecallSettings(){
    const paused=recallSettings()?.enabled===false;
    recallToggle.textContent=paused?'Επανενεργοποίηση υπενθυμίσεων':'Παύση υπενθυμίσεων';
    recallStatus.textContent=paused?'Οι αυτόματες ερωτήσεις είναι σε παύση στη συσκευή.':
      'Οι αυτόματες ερωτήσεις είναι ενεργές, εφόσον έχεις ήδη διαβάσει κεφάλαια ΣΑΕΚ.';
  }
  recallToggle.addEventListener('click',()=>{
    const current=recallSettings()||{day:localDayKey(Date.now()),shownToday:0,nextAt:0};
    const shouldEnable=current.enabled===false;
    current.enabled=shouldEnable;
    if(shouldEnable){
      // Resume on a randomized future deadline, not an immediate pop-up.
      current.nextAt=nextSchedule(Date.now());
      if(current.day!==localDayKey(Date.now())){current.day=localDayKey(Date.now());current.shownToday=0}
    }
    try{
      localStorage.setItem(STUDY_KEY,JSON.stringify(current));
      window.dispatchEvent(new Event('ekab:recall-settings-changed'));
      paintRecallSettings();
    }catch{
      recallStatus.textContent='Η ρύθμιση δεν αποθηκεύτηκε στη συσκευή. Έλεγξε την αποθήκευση του browser.';
    }
  });

  async function attachSync() {
    if(!user||!cloudFeatures.sync||syncManager)return;
    const panel=dialog.querySelector('[data-cloud-controls]');panel.hidden=false;
    try {
      const { initCloudSync }=await import('./cloud-sync.js?app=27.1.106');
      syncManager=await initCloudSync({user,status:panel.querySelector('[data-cloud-status]'),enableButton:panel.querySelector('[data-sync-enable]'),nowButton:panel.querySelector('[data-sync-now]'),pauseButton:panel.querySelector('[data-sync-pause]'),recoverButton:panel.querySelector('[data-sync-recover]')});
    }catch { panel.querySelector('[data-cloud-status]').textContent='Ο συγχρονισμός δεν είναι διαθέσιμος. Η τοπική αποθήκευση συνεχίζεται.'; }
  }
  function paint() {
    login.hidden = Boolean(user);
    login.disabled = !cloudFeatures.googleLogin;
    telegramLogin.hidden = Boolean(user) || !cloudFeatures.telegramLogin;
    telegramLogin.disabled = !cloudFeatures.telegramLogin;
    logout.hidden = !user;
    remove.hidden = !user;
    const ways = [cloudFeatures.googleLogin && 'Google', cloudFeatures.telegramLogin && 'Telegram'].filter(Boolean);
    message.textContent = user
      ? 'Έχεις συνδεθεί ως ' + (user.name || user.email || 'χρήστης') + '.'
      : ways.length
        ? 'Συνδέσου με ' + ways.join(' ή ') + '.'
        : 'Η σύνδεση είναι σε προετοιμασία. Μπορείς να συνεχίσεις κανονικά τη μελέτη σου χωρίς λογαριασμό.';
  }
  const openAccount = () => {
    paint();
    paintRecallSettings();
    const version=window.EkabUpdates?.version;
    if(version)dialog.querySelector('#currentAppVersion').textContent='v'+version;
    dialog.showModal();
    window.EkabProgress?.checkpoint().catch(()=>{});
    window.EkabUpdates?.check?.();
  };
  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-account-open]');
    if (!trigger) return;
    event.preventDefault();
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-controls', 'accountDialog');
    openAccount();
  });
  dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  login.addEventListener('click', async () => {
    login.disabled = true;
    try { await loginWithGoogle(); }
    catch { message.textContent = 'Η σύνδεση δεν ολοκληρώθηκε. Δοκίμασε ξανά αργότερα.'; login.disabled = !cloudFeatures.googleLogin; }
  });
  telegramLogin.addEventListener('click', async () => {
    telegramLogin.disabled = true;
    message.textContent = 'Άνοιξε το παράθυρο του Telegram…';
    try {
      await loginWithTelegram();
      sessionHint('yes');
      location.reload();
    } catch (error) {
      message.textContent = error?.message === 'telegram-cancelled'
        ? 'Η σύνδεση με Telegram ακυρώθηκε. Η τοπική σου πρόοδος δεν επηρεάστηκε.'
        : 'Η σύνδεση με Telegram δεν ολοκληρώθηκε. Δοκίμασε ξανά αργότερα.';
      telegramLogin.disabled = !cloudFeatures.telegramLogin;
    }
  });
  logout.addEventListener('click', async () => {
    logout.disabled = true;
    try { syncManager?.stop(); syncManager=null; await account.deleteSession({ sessionId: 'current' }); sessionHint('none'); user = null; dialog.querySelector('[data-cloud-controls]').hidden=true; paint(); }
    catch { message.textContent = 'Η αποσύνδεση δεν ολοκληρώθηκε. Έλεγξε τη σύνδεσή σου.'; }
    finally { logout.disabled = false; }
  });

  // Account deletion: the synced copies go first, then the account itself. The worker deletes the user when it
  // holds an Appwrite server key; without one the account is blocked, so it can no longer sign in.
  remove.addEventListener('click', async () => {
    if (!user || !confirm('Να διαγραφεί ο λογαριασμός σου; Σβήνονται τα αντίγραφα συγχρονισμού και ο λογαριασμός. Δεν αναιρείται. Η πρόοδος σε αυτή τη συσκευή μένει.')) return;
    remove.disabled = true; message.textContent = 'Διαγραφή…';
    try {
      syncManager?.stop(); syncManager = null;
      const { deleteCloudData } = await import('./cloud-sync.js?app=27.1.106');
      await deleteCloudData(user.$id);
      let deleted = false;
      try {
        const { jwt } = await account.createJWT();
        const endpoint = String(window.EkabAIConfig?.workerUrl || '').replace(/\/+$/, '');
        if (endpoint) { const r = await fetch(endpoint + '/account/delete', { method: 'POST', headers: { 'X-Appwrite-JWT': jwt } }); deleted = r.ok; }
      } catch {}
      if (!deleted) await account.updateStatus();
      try { await account.deleteSession({ sessionId: 'current' }); } catch {}
      sessionHint('none'); user = null; dialog.querySelector('[data-cloud-controls]').hidden = true; paint();
      message.textContent = 'Ο λογαριασμός διαγράφηκε.';
    } catch { message.textContent = 'Η διαγραφή δεν ολοκληρώθηκε. Δοκίμασε ξανά με σύνδεση.'; }
    finally { remove.disabled = false; }
  });

  const legacyInput=dialog.querySelector('#restore');
  const resetLabels={eoppep:'ΕΟΠΠΕΠ',saek:'ΣΑΕΚ','seminar:bls':'BLS/AED','seminar:pbls':'PBLS','seminar:ils':'ILS','seminar:phtls':'PHTLS','seminar:als':'ALS',all:'όλων των ενοτήτων'};
  function scopedKeys(scope){
    if(scope==='all'){
      // Everything the app stores, except the account/login, the theme and text settings and consent. Personal PDFs live in IndexedDB and stay.
      const keep=new Set(['ekab.theme.v1','ekab.text.v1','ekab.account.session-hint','ekab.sync.owner.v1','ekab.sync.device.v1','ekab.analytics.consent']);
      const all=[];
      for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&/^(ekab[.:_-]|oaa\.)/.test(k)&&!keep.has(k)&&!k.startsWith('ekab-cloud-sync'))all.push(k)}
      return all;
    }
    if(scope.startsWith('seminar:')){
      try{
        const saved=JSON.parse(localStorage.getItem('ekab.seminar-prep.local.v1')||'{}');
        return saved&&saved[scope.slice(8)]?[scope]:[];
      }catch{return []}
    }
    const result=[];
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i);
      const eoppep=k==='ekab-eoppep-official-v15';
      const saek=k.startsWith('ekab.saek.read.v1.')||k==='ekab.saek.exams.v1';
      if((scope==='eoppep'&&eoppep)||(scope==='saek'&&saek))result.push(k);
    }
    return result;
  }
  dialog.querySelectorAll('[data-reset-scope]').forEach(button=>button.addEventListener('click',async()=>{
    const scope=button.dataset.resetScope,label=resetLabels[scope];
    if(!label)return;
    const keys=scopedKeys(scope),notice=dialog.querySelector('[data-reset-notice]');
    if(!keys.length){notice.textContent='Δεν βρέθηκε αποθηκευμένη πρόοδος για '+label+'.';return}
    if(!confirm(scope==='all'?'1/2 — Να διαγραφούν ΟΛΑ τα δεδομένα μελέτης: πρόοδος, ιστορικό, σερί, σημειώσεις, εξετάσεις; Μένουν μόνο ο λογαριασμός, τα προσωπικά PDF και οι ρυθμίσεις εμφάνισης.':'1/2 — Να μηδενιστεί η πρόοδος '+label+'; Τα προσωπικά PDF διατηρούνται.'))return;
    if(!confirm('2/2 — ΟΡΙΣΤΙΚΗ ΕΠΙΒΕΒΑΙΩΣΗ: Θα διαγραφεί η αποθηκευμένη πρόοδος '+label+'. Έχεις κρατήσει αντίγραφο ασφαλείας;'))return;
    button.disabled=true;
    try{
      for(const key of keys){
        if(key.startsWith('seminar:')){
          const stored=JSON.parse(localStorage.getItem('ekab.seminar-prep.local.v1')||'{}');
          delete stored[key.slice(8)];
          localStorage.setItem('ekab.seminar-prep.local.v1',JSON.stringify(stored));
        }else localStorage.removeItem(key);
      }
      window.dispatchEvent(new Event('ekab:progress-changed'));
      await window.EkabProgress?.checkpoint?.();
      notice.textContent='Ο μηδενισμός ολοκληρώθηκε. Ενημέρωση σελίδας…';
      location.reload();
    }catch(error){notice.textContent='Ο μηδενισμός δεν ολοκληρώθηκε: '+error.message;button.disabled=false}
  }));
  legacyInput.addEventListener('change',async event=>{
    const file=event.target.files?.[0];
    if(!file)return;
    const notice=dialog.querySelector('#restoreNotice');
    try{
      if(file.size>2000000)throw Error('Το αρχείο είναι πολύ μεγάλο.');
      const data=JSON.parse(await file.text());
      const schemas=['ekab-official-progress-v15','ekab-official-progress-v16','ekab-official-progress-v17','ekab-official-progress-v18','ekab-official-progress-v19'];
      if(!schemas.includes(data.schema)||!data.progress||typeof data.progress!=='object'||Array.isArray(data.progress))
        throw Error('Δεν αναγνωρίστηκε αρχείο προόδου v15–v19.');
      const bankResponse=await fetch(new URL('official_questions.json',EKAB_ACCOUNT_BASE).href);
      if(!bankResponse.ok)throw Error('Δεν φορτώθηκε η τράπεζα ΕΟΠΠΕΠ.');
      const ids=new Set((await bankResponse.json()).map(q=>q.id));
      const clean={};
      for(const [id,v] of Object.entries(data.progress)){
        if(!ids.has(id))continue;
        if(!v||!Number.isInteger(v.seen)||v.seen<0||!Number.isInteger(v.weak)||v.weak<0||
          !Number.isInteger(v.streak)||v.streak<0||typeof v.draft!=='string'||v.draft.length>25000)
          throw Error('Μη έγκυρα δεδομένα προόδου.');
        clean[id]={seen:v.seen,weak:v.weak,streak:v.streak,selfCorrect:Number(v.selfCorrect)||0,selfAttempts:Number(v.selfAttempts)||0,draft:v.draft};
      }
      if(!confirm('Να αντικατασταθεί η τωρινή πρόοδος ΕΟΠΠΕΠ με το παλιό αντίγραφο;'))return;
      localStorage.setItem('ekab-eoppep-official-v15',JSON.stringify(clean));
      await window.EkabProgress?.flush();
      location.reload();
    }catch(error){notice.textContent='Σφάλμα: '+error.message}
    finally{event.target.value=''}
  });
  paint();
  // No session request until the provider is configured; never create guest users.
  if (cloudFeatures.googleLogin && navigator.onLine !== false) {
    const params = new URL(location.href).searchParams;
    if (params.has('login')) {
      const clean = new URL(location.href);
      clean.searchParams.delete('login');
      history.replaceState(null, '', clean.href);
    }
    if (params.has('login') || sessionHint() !== 'none') account.get().then(value => {
      sessionHint('yes');
      user = value; paint(); attachSync();
      if (params.get('login') === 'success') dialog.showModal();
    }).catch(error => {
      if (error?.code === 401) sessionHint('none');
      if (params.get('login') === 'success') {
        message.textContent = 'Η συνεδρία σύνδεσης δεν επιβεβαιώθηκε. Δοκίμασε ξανά τη σύνδεση Google.';
        dialog.showModal();
      }
    });
    if (params.get('login') === 'failed') {
      message.textContent = 'Η σύνδεση Google ακυρώθηκε ή απέτυχε. Η τοπική σου πρόοδος δεν επηρεάστηκε.';
      dialog.showModal();
    }
  }
  document.querySelectorAll('.file-select input[type="file"]').forEach(input => {
    input.addEventListener('change', () => {
      input.closest('.file-select').querySelector('[data-file-label]').textContent = input.files?.[0]?.name || 'Δεν έχει επιλεγεί αρχείο';
    });
  });
}

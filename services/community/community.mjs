// Community features: points, the opt-in leaderboard with study groups, and the daily study reminder.
// The Worker (workers/answer-grader/src/community.js) keeps only a nickname, a points total, group codes
// and push endpoints. Points are counted here, on the student's device, from data already stored.
import { SAEK_COURSES } from '../study-plan/plan.mjs';

const get = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
const json = (k, f) => { try { const v = JSON.parse(get(k) || 'null'); return v ?? f; } catch (_) { return f; } };

/** Same rule as the «Πόντοι» widget: correct ×10, partial ×5, chapter read ×20, study day ×5. */
export function points(read = get) {
 const j = (k, f) => { try { const v = JSON.parse(read(k) || 'null'); return v ?? f; } catch (_) { return f; } };
 const saek = Object.values(j('ekab.saek.exams.v1', {})?.history || {});
 const eop = Object.values(j('ekab-eoppep-official-v15', {}) || {}).flatMap(r => Array.isArray(r?.reviewHistory) ? r.reviewHistory : []);
 const correct = saek.reduce((a, h) => a + (+h.correct || 0), 0) + eop.filter(e => e?.result === 'correct').length;
 const partial = saek.reduce((a, h) => a + (+h.partial || 0), 0) + eop.filter(e => e?.result === 'partial' || e?.result === 'assisted').length;
 let chapters = 0; for (const c of SAEK_COURSES) for (let i = 1; i <= c.chapters; i++) if (read(`ekab.saek.read.v1.${c.id}.${i}`) === '1') chapters++;
 const d = j('ekab.study.days.v1', []); const days = new Set(Array.isArray(d) ? d : []).size;
 return { correct, partial, chapters, days, total: correct * 10 + partial * 5 + chapters * 20 + days * 5 };
}

const endpoint = path => { const base = window.EkabAIConfig?.workerUrl; if (!base) throw new Error('Η υπηρεσία δεν είναι διαθέσιμη αυτή τη στιγμή.'); return new URL(path, base).href; };

async function jwt() {
 try {
  const { client } = await import('../../app/appwrite-client.js');
  const { Account } = await import('../../vendor/appwrite-29.1.0/account.js');
  return (await new Account(client).createJWT()).jwt;
 } catch (_) { const e = new Error('Συνδέσου στον λογαριασμό σου.'); e.signin = true; throw e; }
}

async function call(path, body = {}, auth = true) {
 if (navigator.onLine === false) throw new Error('Χρειάζεται σύνδεση στο διαδίκτυο.');
 const headers = { 'Content-Type': 'application/json' };
 if (auth) headers['X-Appwrite-JWT'] = await jwt();
 let r; try { r = await fetch(endpoint(path), { method: 'POST', headers, body: JSON.stringify(body), cache: 'no-store' }); }
 catch (_) { throw new Error('Δεν απάντησε η υπηρεσία. Δοκίμασε ξανά σε λίγο.'); }
 const out = await r.json().catch(() => ({}));
 if (r.status === 401) { const e = new Error('Συνδέσου στον λογαριασμό σου.'); e.signin = true; throw e; }
 if (!r.ok) throw new Error(out.error || 'Κάτι πήγε στραβά. Δοκίμασε ξανά.');
 return out;
}

// ---- Leaderboard and groups -------------------------------------------------------------------------
const BOARD = 'ekab.board.v1', GROUPS = 'ekab.groups.v1';
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
export const board = () => json(BOARD, null);
export const groups = () => { const g = json(GROUPS, []); return Array.isArray(g) ? g.filter(x => /^[A-Z0-9]{6}$/.test(x?.code)) : []; };
export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
// No 0/O or 1/I, so a code read aloud or copied by hand is not mistaken.
export function newCode() { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint8Array(6)); return [...r].map(x => a[x % a.length]).join(''); }

export async function join(name) { await call('lb/submit', { name, points: points().total, groups: groups().map(g => g.code) }); save(BOARD, { name }); }
export async function refresh() { const b = board(); if (b) await call('lb/submit', { name: b.name, points: points().total, groups: groups().map(g => g.code) }); }
export async function leave() { await call('lb/leave'); try { localStorage.removeItem(BOARD); } catch (_) {} }
export const top = group => call('lb/top', group ? { group } : {});
export async function setGroups(list) { save(GROUPS, list.slice(0, 5)); await refresh(); }

// ---- Daily reminder (Web Push) ----------------------------------------------------------------------
export const VAPID_PUBLIC_KEY = 'BASMou5X9McNQxEjSHU3T662-HfLA5b7i1EdA8DcdZGT6PR6ryYfU6uyHLEWYulVOR4IHqRqz1UKhUJxmz2IM_A';
const REMINDER = 'ekab.reminder.v1';
export const reminder = () => json(REMINDER, null);
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const key = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));

/** hour 0–23 (Greek time) turns the reminder on; null turns it off. */
export async function setReminder(hour) {
 if (!pushSupported()) throw new Error('Αυτή η συσκευή δεν δέχεται ειδοποιήσεις. Στο iPhone, πρόσθεσε πρώτα την εφαρμογή στην αρχική οθόνη.');
 const reg = await navigator.serviceWorker.ready;
 let sub = await reg.pushManager.getSubscription();
 if (hour == null) {
  if (sub) { await call('push/unsubscribe', { endpoint: sub.endpoint }, false).catch(() => {}); await sub.unsubscribe().catch(() => {}); }
  try { localStorage.removeItem(REMINDER); } catch (_) {}
  return;
 }
 if (await Notification.requestPermission() !== 'granted') throw new Error('Οι ειδοποιήσεις είναι κλειστές για την εφαρμογή στις ρυθμίσεις της συσκευής.');
 sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key(VAPID_PUBLIC_KEY) });
 await call('push/subscribe', { endpoint: sub.endpoint, hour }, false);
 save(REMINDER, { hour });
}

/* The Viber community «ΕΚΑΒ Σπουδή»: release notes, the tip of the week and where students talk.
   The invite link is handed out by Viber itself and cannot be derived from the account, so it lives
   here as the one place to write it. While it is empty the row stays hidden, the same way the
   statistics stay silent until a measurement id exists. */
export const VIBER_COMMUNITY = 'https://invite.viber.com/?g2=AQBSUR%2F0Wjxqh1ePR7fhUpOHmiyp4Szd0aE4QlA2Aae%2Fd8ATVLLEVDZXxVLzV%2FPz';

/** Shows the community row once a link exists, and does nothing at all while it does not. */
export function linkCommunity(row = document.querySelector('[data-viber-community]')) {
 if (!row || !VIBER_COMMUNITY) return false;
 row.href = VIBER_COMMUNITY;
 row.removeAttribute('hidden');
 return true;
}

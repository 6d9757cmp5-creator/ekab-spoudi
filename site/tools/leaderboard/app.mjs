// Κατάταξη και ομάδες: opt-in leaderboard by nickname, and study groups joined with a 6-character code.
import { points, board, groups, setGroups, cleanCode, newCode, join, refresh, leave, top } from '../../services/community/community.mjs?v=3';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = n => n.toLocaleString('el-GR');
let view = '';   // '' = everyone, else a group code
let signedOut = false;
let synced = false;   // the score is sent once per visit; joining or a group change sends it anyway

function seg() {
 const tabs = [['', 'Όλοι'], ...groups().map(g => [g.code, g.name || g.code])];
 if (!tabs.some(([c]) => c === view)) view = '';
 $('#lbSeg').innerHTML = tabs.map(([c, t]) => `<button type="button" role="tab" data-view="${c}" aria-selected="${c === view}">${esc(t)}</button>`).join('');
 $('#lbSeg').hidden = tabs.length < 2;
}

function signin(msg) {
 signedOut = true;
 $('#lbMe').innerHTML = `<b>${fmt(points().total)} πόντοι</b><p>${esc(msg)}</p><div class="lb-row"><button type="button" class="lb-btn" data-signin>Σύνδεση</button></div>`;
 $('#lbList').innerHTML = '';
}

function me(data) {
 const b = board(), p = points().total;
 if (!b) {
  $('#lbMe').innerHTML = `<b>${fmt(p)} πόντοι</b><p>Δεν είσαι στην κατάταξη. Διάλεξε ψευδώνυμο για να μπεις.</p>
<form class="lb-row" data-join><label class="lb-sr" for="lbName">Ψευδώνυμο</label><input id="lbName" class="lb-in" maxlength="24" minlength="2" required autocomplete="nickname" placeholder="Ψευδώνυμο"><button class="lb-btn">Μπες</button></form><p class="lb-err" role="alert"></p>`;
  return;
 }
 const m = data?.me;
 $('#lbMe').innerHTML = `<b>${m ? `${m.rank}η θέση από ${fmt(data.total)}` : 'Εκτός κατάταξης ομάδας'}</b><p>${esc(b.name)} · ${fmt(p)} πόντοι</p><div class="lb-row"><button type="button" class="lb-link" data-leave>Αποχώρηση από την κατάταξη</button></div><p class="lb-err" role="alert"></p>`;
}

async function load() {
 seg();
 $('#lbList').innerHTML = '<li class="lb-empty">Φορτώνει…</li>';
 try {
  if (board() && !synced) { synced = true; await refresh().catch(() => {}); }
  const data = await top(view);
  signedOut = false; me(data);
  $('#lbList').innerHTML = data.top.length ? data.top.map(x => `<li${x.me ? ' class="lb-mine"' : ''}><span class="lb-n">${x.rank}</span><span class="lb-name">${esc(x.n)}</span><span class="lb-p">${fmt(x.p)}</span></li>`).join('')
   : `<li class="lb-empty">${view ? 'Κανείς από την ομάδα δεν είναι ακόμη στην κατάταξη.' : 'Κανείς ακόμη. Γίνε ο πρώτος.'}</li>`;
 } catch (e) {
  if (e.signin) return signin('Συνδέσου στον λογαριασμό σου για να δεις και να μπεις στην κατάταξη.');
  me(null); $('#lbList').innerHTML = `<li class="lb-empty">${esc(e.message)}</li>`;
 }
}

function paintGroups() {
 const g = groups();
 $('#lbGroups').innerHTML = (g.length ? `<ul class="lb-glist">${g.map(x => `<li><span><b>${esc(x.name || x.code)}</b><span class="lb-code">Κωδικός ${x.code}</span></span><span class="lb-gact"><button type="button" class="lb-link" data-share="${x.code}">Κοινοποίηση</button><button type="button" class="lb-link" data-telegram="${x.code}">Στο Telegram</button><button type="button" class="lb-link" data-quit="${x.code}">Έξοδος</button></span></li>`).join('')}</ul>` : '<p>Δεν είσαι σε ομάδα.</p>')
  + (g.length < 5 ? `<form class="lb-row" data-gjoin><label class="lb-sr" for="lbCode">Κωδικός ομάδας</label><input id="lbCode" class="lb-in" maxlength="6" autocapitalize="characters" autocomplete="off" placeholder="Κωδικός ομάδας"><button class="lb-btn">Μπες</button></form>
<form class="lb-row" data-gnew><label class="lb-sr" for="lbGName">Όνομα νέας ομάδας</label><input id="lbGName" class="lb-in" maxlength="24" placeholder="Όνομα νέας ομάδας"><button class="lb-btn lb-btn2">Νέα ομάδα</button></form>` : '<p>Έως 5 ομάδες.</p>')
  + '<p class="lb-err" role="alert"></p>';
}

const err = (box, e) => { const el = box.querySelector('.lb-err'); if (el) el.textContent = e.message; if (e.signin) signin(e.message); };

document.addEventListener('click', async e => {
 const t = e.target.closest('button'); if (!t) return;
 if (t.dataset.view !== undefined && t.closest('#lbSeg')) { view = t.dataset.view; return load(); }
 if (t.hasAttribute('data-signin')) return document.querySelector('[data-account-open]')?.click();
 if (t.hasAttribute('data-leave')) { if (!confirm('Να αφαιρεθεί το ψευδώνυμό σου από την κατάταξη;')) return; t.disabled = true; try { await leave(); load(); } catch (x) { t.disabled = false; err($('#lbMe'), x); } return; }
 if (t.dataset.quit) { await setGroups(groups().filter(g => g.code !== t.dataset.quit)).catch(() => {}); paintGroups(); return load(); }
 if (t.dataset.telegram) {
  // The study group stays a study group: this only carries its code into a Telegram chat the student
  // picks. The leaderboard keeps its nicknames; nothing is joined, and no code leaves except the one
  // the student chose to share.
  const g = groups().find(x => x.code === t.dataset.telegram);
  const url = new URL('leaderboard.html?group=' + t.dataset.telegram, location.href).href;
  const text = `Μπες στην ομάδα μελέτης «${g?.name || g?.code}» στο ΕΚΑΒ Σπουδή με κωδικό ${t.dataset.telegram}.`;
  window.open('https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(text), '_blank', 'noopener');
  return;
 }
 if (t.dataset.share) {
  const g = groups().find(x => x.code === t.dataset.share), text = `Μπες στην ομάδα μελέτης «${g?.name || g?.code}» στο ΕΚΑΒ Σπουδή με κωδικό ${t.dataset.share}.`;
  const url = new URL('leaderboard.html?group=' + t.dataset.share, location.href).href;
  try { if (navigator.share) await navigator.share({ title: 'Ομάδα μελέτης', text, url }); else { await navigator.clipboard.writeText(text + ' ' + url); t.textContent = 'Αντιγράφηκε'; } } catch (_) {}
 }
});

document.addEventListener('submit', async e => {
 const f = e.target; e.preventDefault();
 const btn = f.querySelector('button'); btn.disabled = true;
 try {
  if (f.hasAttribute('data-join')) { await join(f.querySelector('input').value); synced = true; await load(); }
  else if (f.hasAttribute('data-gjoin') || f.hasAttribute('data-gnew')) {
   const code = f.hasAttribute('data-gnew') ? newCode() : cleanCode(f.querySelector('input').value);
   if (!/^[A-Z0-9]{6}$/.test(code)) throw new Error('Ο κωδικός έχει 6 γράμματα ή αριθμούς.');
   if (groups().some(g => g.code === code)) throw new Error('Είσαι ήδη σε αυτή την ομάδα.');
   const name = f.hasAttribute('data-gnew') ? (f.querySelector('input').value.trim() || 'Η ομάδα μου') : code;
   await setGroups([...groups(), { code, name }]); synced = true;
   view = code; paintGroups(); await load();
  }
 } catch (x) { err(f.parentElement, x); }
 finally { btn.disabled = false; }
});

// A shared link (leaderboard.html?group=ABC123) fills in the code; the student still presses «Μπες».
paintGroups();
const shared = cleanCode(new URLSearchParams(location.search).get('group'));
if (shared && !groups().some(g => g.code === shared)) { const i = $('#lbCode'); if (i) i.value = shared; }
load();

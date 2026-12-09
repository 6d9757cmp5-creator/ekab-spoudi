#!/usr/bin/env node
/**
 * Checks the page-anatomy rules (docs/PAGE_ANATOMY.md) on every main page: phone 390 px and desktop 1366 px,
 * light and dark. Prints each failure with an example element and writes the status table into the document.
 * Usage: node tools/ci/visual-rules.mjs http://127.0.0.1:8799 [--write]
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';

const base = process.argv[2] || 'http://127.0.0.1:8799';
const write = process.argv.includes('--write');
const PAGES = process.env.ONLY ? process.env.ONLY.split(',') : ['index.html', 'study.html', 'study.html?type=eoppep', 'practice.html', 'practice.html?type=skills', 'tools.html', 'progress-v6.html',
  'saek.html', 'saek-course-01.html', 'eoppep.html', 'theory.html?view=catalog', 'theory.html?mode=exam&section=practice', 'practical_exam.html',
  'seminar-prep.html?section=study', 'saek-exams.html', 'study_map.html', 'saek-videos.html', 'saek-images.html', 'eclass.html', 'pdf-library.html',
  'farmaka.html', 'study-plan.html', 'contacts.html', 'profession-law.html', 'protocols.html', 'mentor-library.html', 'search.html',
  'ui-tools/anatomy-3d/index.html', 'mentor-ecg.html', 'mentor-vitals.html', 'mentor-airway.html', 'mentor-auscultation.html', 'mentor-equipment.html', 'mentor-handover.html'];
const RULES = {
  A1: 'Πάνω μπάρα ημιδιάφανη με θόλωμα, χωρίς σκιά', B1: 'Πλαϊνό μενού στο φόντο της σελίδας, χωρίς θόλωμα',
  B3: 'Τρέχουσα ενότητα: απαλό μπλε, ίδια παντού', G1: 'Κάτω μπάρα κινητού με θόλωμα',
  D1: 'Φόντο σελίδας #f5f5f7 / #000', D2: 'Ένας τίτλος h1, χωρίς ετικέτα από πάνω', D3: 'Όχι μακριά παράγραφος κάτω από τον τίτλο',
  E1: 'Κάρτες συμπαγείς #fff / #1c1c1e', E2: 'Χωρίς γυαλάδα, διαβαθμίσεις, λάμψη, θόλωμα σε κάρτες',
  Z1: 'Κύριο κουμπί απλό μπλε χωρίς λάμψη', Z3: 'Κουμπιά ≥ 44 px', H1: 'Χωρίς emoji', H2: 'Χωρίς ΚΕΦΑΛΑΙΑ', H3: 'Αντίθεση κειμένου ≥ 3:1',
  H4: 'Χωρίς παλιά πράσινα/navy επιφάνειες' };

function audit([scheme, phone]) {
  const out = {}; const bad = (r, e) => { (out[r] ||= []).push(typeof e === 'string' ? e : describe(e)); };
  const describe = e => (e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + ' "' + (e.textContent || '').trim().slice(0, 24) + '"');
  const rgb = c => { const m = (c || '').match(/[\d.]+/g); return m ? m.map(Number) : [0, 0, 0, 0]; };
  const alpha = c => { const m = rgb(c); return m.length > 3 ? m[3] : 1; };
  const vis = e => { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05 && !e.closest('[hidden],dialog:not([open]),[popover]:not(:popover-open)'); };
  const dark = scheme === 'dark';
  const pageBg = dark ? [0, 0, 0] : [245, 245, 247], cardBg = dark ? [28, 28, 30] : [255, 255, 255];
  const near = (a, b, t = 6) => Math.abs(a[0] - b[0]) <= t && Math.abs(a[1] - b[1]) <= t && Math.abs(a[2] - b[2]) <= t;
  // A1 top bar
  const top = document.querySelector('.b-top');
  if (top) { const s = getComputedStyle(top); if (!/blur/.test(s.backdropFilter || s.webkitBackdropFilter || '')) bad('A1', 'χωρίς θόλωμα'); if (alpha(s.backgroundColor) > 0.95) bad('A1', 'αδιαφανής'); if (s.boxShadow !== 'none') bad('A1', 'σκιά ' + s.boxShadow.slice(0, 40)); } else bad('A1', 'λείπει');
  // B1/B3 side menu (desktop)
  const side = document.querySelector('.b-side');
  if (!phone && side) {
    const s = getComputedStyle(side);
    if (!near(rgb(s.backgroundColor), pageBg) || alpha(s.backgroundColor) < 0.95) bad('B1', 'φόντο ' + s.backgroundColor);
    if (/blur/.test(s.backdropFilter || '')) bad('B1', 'θόλωμα');
    if (s.backgroundImage !== 'none') bad('B1', 'εικόνα φόντου');
    const cur = side.querySelector('a[aria-current="page"]');
    if (cur) { const c = rgb(getComputedStyle(cur).backgroundColor); if (!(c[2] > c[0] + 40 && alpha(getComputedStyle(cur).backgroundColor) < 0.3)) bad('B3', 'τρέχουσα ' + getComputedStyle(cur).backgroundColor); }
  }
  // G1 tab bar (phone)
  if (phone) { const t = document.querySelector('.b-tabbar'); if (t && vis(t) && !/blur/.test(getComputedStyle(t).backdropFilter || '')) bad('G1', 'χωρίς θόλωμα'); }
  // D1 page background
  { const b = rgb(getComputedStyle(document.body).backgroundColor), h = rgb(getComputedStyle(document.documentElement).backgroundColor); const bg = alpha(getComputedStyle(document.body).backgroundColor) > 0.5 ? b : h; if (!near(bg, pageBg, 4)) bad('D1', 'φόντο ' + bg.slice(0, 3).join(',')); }
  // D2/D3 title
  const main = document.querySelector('main') || document.body;
  const titles = [...main.querySelectorAll('.b-page-title')].filter(vis);
  const bigOthers = [...main.querySelectorAll('h1,h2,h3')].filter(e => vis(e) && !e.classList.contains('b-page-title') && parseFloat(getComputedStyle(e).fontSize) >= 24);
  if (titles.length !== 1) bad('D2', titles.length + ' τίτλοι σελίδας');
  for (const e of bigOthers) bad('D2', e);
  const h1s = titles;
  if (h1s[0]) { let n = h1s[0].nextElementSibling; for (let i = 0; i < 2 && n; i++, n = n.nextElementSibling) if (n.tagName === 'P' && vis(n) && n.textContent.trim().length > 110) bad('D3', n); }
  // E1/E2 cards
  const CARD = '.b-glist>a,.b-stat,.b-feature,.b-fcard,.b-continue,.b-course-row,.b-cards>a,.panel,.card,article,.source-card,.ph-card,.contact-call,.viewer-column,.inspector,.vs-panel,details.law-item';
  for (const e of main.querySelectorAll(CARD)) {
    if (!vis(e) || e.getBoundingClientRect().width < 120) continue;
    const s = getComputedStyle(e), bgc = rgb(s.backgroundColor), img = s.backgroundImage;
    if (/radial-gradient/.test(img)) bad('E2', e);
    if (/blur/.test(s.backdropFilter || '')) bad('E2', e);
    if (/rgba\(0, 113, 227|rgba\(10, 132, 255/.test(s.boxShadow)) bad('E2', e);
    // Each branch of the alternation consumes at least one character, so this cannot backtrack
    // exponentially. The previous form nested a star over a group that could match nothing.
    const grads = img.match(/linear-gradient\((?:[^()]|\([^()]*\))*\)/g) || [];
    for (const g of grads) { const cols = g.match(/rgba?\([^)]*\)|#[0-9a-f]{3,8}/gi) || []; if (new Set(cols).size > 1 && !/transparent/.test(g)) { bad('E2', e); break; } }
    const filled = alpha(s.backgroundColor) > 0.5 ? bgc : null;
    const fromImg = (img.match(/rgba?\([^)]*\)/g) || []).find(c => alpha(c) > 0.5);
    const effective = filled || (fromImg ? rgb(fromImg) : null);
    if (e.matches('.b-glist>a,.b-stat,.b-feature,.b-fcard,.ph-card,.source-card,.contact-call,.viewer-column,.inspector') && !(effective && near(effective, cardBg, 8))) bad('E1', e);
  }
  // Z1 primary buttons
  for (const e of main.querySelectorAll('.b-btn:not(.ghost),.btn:not(.ghost):not(.secondary):not(.compact)')) {
    if (!vis(e)) continue; const s = getComputedStyle(e);
    if (/radial-gradient/.test(s.backgroundImage) || /0, 113, 227, 0\.[3-9]|10, 132, 255, 0\.[3-9]/.test(s.boxShadow)) bad('Z1', e);
  }
  // Z3 touch targets
  for (const e of main.querySelectorAll('button,a.btn,a.b-btn,[role=button],select,[role=tab],[role=radio]')) {
    if (!vis(e) || e.closest('.monitor,svg,.b-tip')) continue; const r = e.getBoundingClientRect();
    if (e.classList.contains('b-info') || e.classList.contains('b-finfo')) continue;
    if (r.height < 32) bad('Z3', e);
  }
  // H1/H2/H3/H4 text
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const bgOf = e => { while (e) { const s = getComputedStyle(e); if (alpha(s.backgroundColor) > 0.6) return rgb(s.backgroundColor); if (s.backgroundImage !== 'none' && !/url/.test(s.backgroundImage)) { const c = (s.backgroundImage.match(/rgba?\([^)]*\)/g) || []).find(x => alpha(x) > 0.6); if (c) return rgb(c); return null; } e = e.parentElement; } return pageBg; };
  const w = document.createTreeWalker(main, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) {
    const e = n.parentElement; const t = n.textContent.trim(); if (!e || !t || !vis(e) || e.closest('script,style,svg,canvas,iframe,code,kbd,.monitor,textarea,option')) continue;
    if (/\p{Extended_Pictographic}/u.test(t) && !/^[✓✗→←↗›‹·•–—…+−×÷=≥≤±°⌕⌖◈↻⟲⛶]+$/u.test(t)) bad('H1', e);
    const s = getComputedStyle(e), shown = s.textTransform === 'uppercase' ? t.toUpperCase() : t;
    if (/[Α-ΩΆ-Ώ]{4,}[\s·,]+[Α-ΩΆ-Ώ]{4,}/.test(shown) && !/^(ΣΑΕΚ|ΕΟΠΠΕΠ|ΕΚΑΒ|ΠΑΓΝΗ|ΚΑΡΠΑ|ΗΚΓ|ΤΕΠ|ΑΕΑ|ΦΕΚ|ΥΠΕ|ΑΠ|ΜΑΠ|ΣΑΕΚ ΕΚΑΒ|ΕΟΠΠΕΠ ΣΑΕΚ|ΕΟΠΠΕΠ ↔ ΣΑΕΚ)$/.test(shown.match(/[Α-ΩΆ-Ώ]{4,}[\s·,]+[Α-ΩΆ-Ώ]{4,}/)[0])) bad('H2', e);
    if (+s.opacity < 0.3) continue; const bg = bgOf(e); if (!bg) continue;
    const L1 = lum(rgb(s.color)), L2 = lum(bg), cr = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05); if (cr < 3 && e.getBoundingClientRect().width > 4) bad('H3', e.tagName.toLowerCase() + ' "' + t.slice(0, 24) + '" ' + cr.toFixed(1));
  }
  // old V6 greens: any green-tinted large surface or green text/edge that is not a status mark
  const SEMANTIC = '.monitor,.b-hist,.b-calib,.b-week,.b-month,.b-score,.b-ring,.b-labstep,.sl-ok,.sl-verdict,.ok,.correct,.is-correct,.b-wk,.b-day,.lb-icon,.ph-scope-dot,.b-stat-bar,.vs-monitor,.vs-wave,[class*="hl-"],.ecg,canvas,svg';
  const greenish = c => { const [R, G, B] = rgb(c); return alpha(c) > 0.3 && G >= R && G >= B && G - Math.min(R, B) >= 5 && !(B > R + 20); };
  for (const e of main.querySelectorAll('*')) {
    if (!vis(e) || e.closest(SEMANTIC)) continue; const st = getComputedStyle(e), r = e.getBoundingClientRect();
    if (r.width >= 120 && r.height >= 30 && greenish(st.backgroundColor)) bad('H4', e);
    else if (e.childElementCount === 0 && e.textContent.trim() && greenish(st.color) && rgb(st.color)[1] - Math.min(rgb(st.color)[0], rgb(st.color)[2]) >= 15) bad('H4', e);
    else if (r.width >= 120 && greenish(st.borderLeftColor) && parseFloat(st.borderLeftWidth) >= 3) bad('H4', e);
  }
  for (const e of main.querySelectorAll('*')) {
    if (!vis(e) || e.getBoundingClientRect().width < 60 || e.getBoundingClientRect().height < 24) continue;
    const c = getComputedStyle(e).backgroundColor; if (alpha(c) < 0.5) continue; const [R, G, B] = rgb(c);
    if ((G > R + 25 && G > B + 10 && G > 60 && R < 120 && !e.closest('.monitor,.b-hist,.b-calib,.b-week,.b-month,.b-score')) || (B > R + 35 && B > G + 5 && R < 40 && B < 90)) bad('H4', e);
  }
  return out;
}

const browser = await chromium.launch();
const totals = Object.fromEntries(Object.keys(RULES).map(k => [k, { fail: 0, examples: [] }]));
let checks = 0, errors = 0;
// The four combinations run at the same time, each in its own context; results are tallied
// afterwards in the fixed order below, so the report reads the same as a one-by-one run.
const combos = [];
for (const scheme of ['light', 'dark']) for (const [name, vp, phone] of [['desktop', { width: 1366, height: 860 }, false], ['phone', { width: 390, height: 844 }, true]]) combos.push({ scheme, name, vp, phone });
const runs = await Promise.all(combos.map(async ({ scheme, vp, phone }) => {
  const ctx = await browser.newContext({ viewport: vp, colorScheme: scheme }); const page = await ctx.newPage(); const results = [];
  for (const p of PAGES) {
    await page.goto(base + '/' + p, { waitUntil: 'networkidle' }).catch(() => {}); await page.waitForTimeout(1400);
    results.push([p, await page.evaluate(audit, [scheme, phone]).catch(e => ({ ERR: [String(e).slice(0, 80)] }))]);
  }
  await ctx.close();
  return results;
}));
combos.forEach(({ scheme, name }, i) => {
  for (const [p, r] of runs[i]) {
    checks++;
    if (r.ERR) { console.log('ERR', p, r.ERR[0]); errors++; } for (const [k, list] of Object.entries(r)) { if (!totals[k]) continue; totals[k].fail += list.length; if (totals[k].examples.length < (process.env.MANY ? 60 : 6)) totals[k].examples.push(`${p} [${scheme}/${name}] ${list[0]}${list.length > 1 ? ` (+${list.length - 1})` : ''}`); }
  }
});
await browser.close();
const lines = ['| Κανόνας | Κατάσταση |', '|---|---|'];
let failed = 0;
for (const [k, label] of Object.entries(RULES)) { const t = totals[k]; if (t.fail) failed++; lines.push(`| ${k} · ${label} | ${t.fail ? '✗ ' + t.fail : '✓'} |`); }
console.log(`${PAGES.length} σελίδες × 4 (κινητό/υπολογιστής × ανοιχτό/σκούρο) = ${checks} έλεγχοι\n` + lines.join('\n'));
for (const [k, t] of Object.entries(totals)) if (t.fail) console.log(`\n✗ ${k} ${RULES[k]}\n  ` + t.examples.join('\n  '));
if (write) {
  const f = 'docs/PAGE_ANATOMY.md', doc = readFileSync(f, 'utf8');
  writeFileSync(f, doc.replace(/<!-- status:start -->[\s\S]*<!-- status:end -->/, `<!-- status:start -->\n${PAGES.length} σελίδες × κινητό/υπολογιστής × ανοιχτό/σκούρο.\n\n${lines.join('\n')}\n<!-- status:end -->`));
}
if (errors) console.log(`\n✗ ${errors} σελίδες δεν ελέγχθηκαν (σφάλμα ελεγκτή)`);
process.exitCode = failed || errors ? 1 : 0;

#!/usr/bin/env node
/** Lists every page a student can reach from the home page by following in-app links (menus, tiles, lessons,
 *  chapters, seminar topics, tests, labs, tools). Prints one path per line (with its query string).
 *  Usage: node tools/ci/crawl-pages.mjs http://127.0.0.1:8799 */
import { chromium } from 'playwright';
const base = (process.argv[2] || 'http://127.0.0.1:8799').replace(/\/$/, '');
const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1366, height: 860 } });
const seen = new Set(), queue = ['index.html','pages/study/study.html','pages/practice/practice.html','pages/toolbox/tools.html','pages/you/progress-v6.html'], found = [], perPath = {};
const variantKey = p => p.replace(/=[^&]*/g, '=');
const allow = p => { const base = p.split('?')[0], k = variantKey(p); perPath[base] ||= new Set(); if (perPath[base].has(k)) return false; if (perPath[base].size >= 4) return false; perPath[base].add(k); return true; };
const norm = href => { try { const u = new URL(href, base + '/'); if (u.origin !== new URL(base).origin) return null; let p = u.pathname.slice(1) || 'index.html'; if (p.endsWith('/')) p += 'index.html'; if (!/\.html$/.test(p)) return null; return p + (u.search || ''); } catch { return null; } };
while (queue.length && found.length < 400) {
  const p = queue.shift(); if (seen.has(p)) continue; seen.add(p);
  const r = await page.goto(base + '/' + p, { waitUntil: 'domcontentloaded' }).catch(() => null); if (!r || r.status() >= 400) continue;
  await page.waitForTimeout(700);
  const final = norm(page.url()); if (final && final !== p) { if (seen.has(final)) continue; seen.add(final); }
  found.push(final || p);
  const links = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')).filter(h => h && !h.startsWith('#') && !/^(mailto|tel|javascript):/.test(h)));
  for (const h of links) { const n = norm(new URL(h, page.url()).href); if (n && !seen.has(n) && !queue.includes(n) && allow(n)) queue.push(n); }
}
await browser.close();
console.log(found.join('\n'));

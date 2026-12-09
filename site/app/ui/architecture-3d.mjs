/* Ζωντανό τρισδιάστατο μοντέλο της αρχιτεκτονικής της ΕΚΑΒ Σπουδή.

   Τι κάνει: χτίζει τον γράφο του architecture-graph.mjs σε WebGL (three.js 0.180,
   η ίδια έκδοση που χρησιμοποιεί η 3D ανατομία). Κάθε υποσύστημα είναι μια κάρτα
   στον χώρο, πάνω από τον κόμβο του· ελεύθερη περιστροφή, zoom, pan, επιλογή,
   απομόνωση, επίπεδα, επαναφορά, αργή αυτόματη περιστροφή στην ηρεμία και
   κινούμενος παλμός πάνω σε κάθε σύνδεση.

   Τι δεν κάνει: δεν μιλά στο backend της εφαρμογής, δεν διαβάζει δεδομένα μαθητή και
   δεν γράφει πουθενά. Είναι αναπαράσταση — ο παλμός κινείται και προς τις δύο
   κατευθύνσεις σε κάθε γραμμή, αλλά η πραγματική κατεύθυνση γράφεται στην κάρτα
   της σύνδεσης («μονόδρομη» ή «αμφίδρομη στον κώδικα»).
*/

import { PHASES, NODES, EDGES, STATUS, HEALTH, EDGE_KINDS } from './architecture-graph.mjs?v=20261209-book-evidence';

const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';
const RAD = Math.PI / 180;

/* Χρώματα ανά θέμα, στις τιμές των κανόνων εμφάνισης.
   Το κόκκινο κρατιέται μόνο για ζωντανό πρόβλημα (health.error). Ό,τι δεν υπάρχει ακόμη
   είναι γκρι διακεκομμένο, ώστε να μη μοιάζει με βλάβη. */
const PALETTE = {
  light: {
    page:0xf5f5f7, card:'#ffffff', line:0xc7c7cc, ring:0xd8d8dc,
    text:'#1d1d1f', dim:'#6e6e73', edge:'rgba(0,0,0,.10)',
    status:{ active:0x0071e3, manual:0x6e6e73, code:0xff9f0a, beta:0x30b0c7, retired:0xaeaeb2, gap:0x8e8e93 },
    health:{ ok:0x34c759, error:0xff3b30, unknown:0xaeaeb2 }
  },
  dark: {
    page:0x000000, card:'#1c1c1e', line:0x48484a, ring:0x3a3a3c,
    text:'#f5f5f7', dim:'#98989d', edge:'rgba(255,255,255,.14)',
    status:{ active:0x0a84ff, manual:0x98989d, code:0xff9f0a, beta:0x40c8e0, retired:0x636366, gap:0x8e8e93 },
    health:{ ok:0x30d158, error:0xff453a, unknown:0x636366 }
  }
};
/* Ο παλμός δείχνει ροή, όχι κατάσταση: μένει στους τόνους του μπλε. */
const PULSE_FROM = { r:0.00, g:0.44, b:0.89 };
const PULSE_TO   = { r:0.39, g:0.82, b:1.00 };

function darkNow(){
  const set = document.documentElement.getAttribute('data-theme');
  if (set === 'dark') return true;
  if (set === 'light') return false;
  return matchMedia('(prefers-color-scheme: dark)').matches;
}
const theme = () => PALETTE[darkNow() ? 'dark' : 'light'];
const hex = v => '#' + v.toString(16).padStart(6, '0');

const byId = Object.fromEntries(NODES.map(n => [n.id, n]));
const neighbours = new Map(NODES.map(n => [n.id, new Set()]));
for (const e of EDGES) { neighbours.get(e.f)?.add(e.t); neighbours.get(e.t)?.add(e.f); }
const phaseOf = Object.fromEntries(PHASES.map(p => [p.id, p]));
const linksOf = id => EDGES.filter(e => e.f === id || e.t === id);

/* Θέση κάθε κόμβου: δίσκος ανά φάση, γωνία από τα δεδομένα. */
function position(node){
  const ph = phaseOf[node.p];
  if (node.core || node.a === null) return { x:0, y:ph.y, z:0 };
  const a = node.a * RAD;
  return { x:Math.sin(a) * ph.r, y:ph.y, z:Math.cos(a) * ph.r };
}

/* --- Οι κάρτες των κόμβων, ζωγραφισμένες σε canvas --- */
const CARD_W = 560;
function roundRect(g, x, y, w, h, r){
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function wrap(g, text, max){
  const words = text.split(' '), lines = [];
  let line = '';
  for (const w of words) {
    const next = line ? line + ' ' + w : w;
    if (g.measureText(next).width > max && line) { lines.push(line); line = w; } else line = next;
  }
  if (line) lines.push(line);
  return lines.slice(0, 2);
}

function cardTexture(THREE, node, colors, full, health){
  const W = CARD_W, H = full ? 260 : 150;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const accent = hex(colors.status[node.status]);
  const pad = 34;
  const live = health && HEALTH[health.state] ? health.state : null;

  g.clearRect(0, 0, W, H);
  roundRect(g, 6, 6, W - 12, H - 12, 30);
  g.fillStyle = colors.card;
  g.fill();
  /* Πρόβλημα: κόκκινο περίγραμμα σε όλη την κάρτα, για να φαίνεται από μακριά. */
  g.lineWidth = live === 'error' ? 10 : 2;
  g.strokeStyle = live === 'error' ? hex(colors.health.error) : colors.edge;
  g.stroke();

  /* Ζωντανή ένδειξη: κουκκίδα πάνω δεξιά (πράσινο, κόκκινο ή γκρι). */
  if (live) {
    g.beginPath();
    g.arc(W - 44, 44, 15, 0, Math.PI * 2);
    g.fillStyle = hex(colors.health[live]);
    g.fill();
  }

  /* Λωρίδα κατάστασης στην αριστερή ακμή. */
  g.save();
  roundRect(g, 6, 6, W - 12, H - 12, 30);
  g.clip();
  g.fillStyle = accent;
  g.globalAlpha = node.status === 'retired' ? 0.45 : 1;
  g.fillRect(6, 6, 12, H - 12);
  g.restore();

  g.textAlign = 'left';
  g.fillStyle = colors.text;
  g.font = '600 42px -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif';
  const lines = wrap(g, node.label, W - pad * 2 - (live ? 50 : 10));
  let y = lines.length > 1 ? 68 : 86;
  for (const l of lines) { g.fillText(l, pad, y); y += 48; }

  g.font = '700 36px ui-monospace,SFMono-Regular,Menlo,monospace';
  g.fillStyle = accent;
  g.fillText(node.metric, pad, lines.length > 1 ? 150 : 140, W - pad * 2);

  if (full) {
    g.font = '400 28px -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif';
    g.fillStyle = live === 'error' ? hex(colors.health.error) : colors.dim;
    /* Με πρόβλημα, η δεύτερη γραμμή λέει τι χάλασε αντί για την περιγραφή. */
    const subs = wrap(g, live === 'error' ? health.text : node.sub, W - pad * 2);
    let sy = 200;
    for (const s of subs) { g.fillText(s, pad, sy); sy += 34; }
  }

  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function outlineTexture(THREE, colors){
  const W = CARD_W, H = 260, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  roundRect(g, 4, 4, W - 8, H - 8, 32);
  g.lineWidth = 10;
  g.strokeStyle = hex(colors.status.active);
  g.stroke();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function phaseTexture(THREE, phase, colors){
  const W = 512, H = 128, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.textAlign = 'left';
  g.fillStyle = hex(colors.status.active);
  g.font = '700 46px ui-monospace,SFMono-Regular,Menlo,monospace';
  g.fillText(phase.n, 8, 56);
  g.fillStyle = colors.dim;
  g.font = '600 40px -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif';
  g.fillText(phase.name, 8, 110);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* --- Η επιφάνεια ελέγχου και η κάρτα πληροφοριών --- */
function buildUI(host){
  host.innerHTML = '';
  const canvasWrap = document.createElement('div');
  canvasWrap.className = 'a3-stage';

  const bar = document.createElement('div');
  bar.className = 'a3-bar';
  bar.innerHTML = `
    <button type="button" class="a3-btn" data-act="reset">Επαναφορά</button>
    <button type="button" class="a3-btn" data-act="isolate" disabled>Μόνο αυτό</button>
    <button type="button" class="a3-btn" data-act="cycle">Κύκλος ζωής</button>
    <button type="button" class="a3-btn" data-act="layers" aria-expanded="false">Επίπεδα</button>
    <button type="button" class="a3-btn" data-act="help" aria-expanded="false" aria-label="Οδηγίες και υπόμνημα">ⓘ</button>`;

  const layers = document.createElement('div');
  layers.className = 'a3-pop';
  layers.hidden = true;
  layers.innerHTML = PHASES.map(p =>
    `<label><input type="checkbox" checked data-phase="${p.id}"><span>${p.n} ${p.name}</span></label>`).join('');

  const help = document.createElement('div');
  help.className = 'a3-pop a3-help';
  help.hidden = true;
  help.innerHTML =
    `<p>Περιστροφή: σύρε με το ποντίκι ή με ένα δάχτυλο. Zoom: ροδέλα ή δύο δάχτυλα. Μετακίνηση: δύο δάχτυλα, ή σύρε με δεξί πλήκτρο. Πάτησε κάρτα για τα στοιχεία, τις εξαρτήσεις και, όπου υπάρχουν, τους τύπους του υποσυστήματος.</p>` +
    `<p>Κουκκίδα πάνω δεξιά στην κάρτα: ζωντανός έλεγχος, ανανεώνεται κάθε λεπτό.</p>` +
    `<p class="a3-legend">` + Object.entries(HEALTH).map(([k, v]) =>
      `<span><i class="a3-dot a3-h-${k}"></i>${v.name} — ${v.hint}</span>`).join('') + `</p>` +
    `<p>Χρώμα στην αριστερή άκρη της κάρτας: τι είναι το κάθε μέρος.</p>` +
    `<p class="a3-legend">` + Object.entries(STATUS).map(([k, v]) =>
      `<span><i class="a3-dot a3-${k}"></i>${v.name} — ${v.hint}</span>`).join('') + `</p>` +
    `<p class="a3-legend">` + Object.entries(EDGE_KINDS).map(([k, v]) =>
      `<span><i class="a3-dash a3-e-${k}"></i>${v}</span>`).join('') + `</p>` +
    `<p>Ο μπλε παλμός δείχνει τη ροή. Η πραγματική κατεύθυνση γράφεται σε κάθε σύνδεση.</p>`;

  /* Σύνοψη με μια ματιά: τι έχει πρόβλημα τώρα. Πατώντας ένα όνομα ανοίγει ο κόμβος. */
  const summary = document.createElement('div');
  summary.className = 'a3-sum';
  summary.setAttribute('role', 'status');
  summary.innerHTML = '<p>Έλεγχος λειτουργίας σε εξέλιξη…</p>';

  const card = document.createElement('div');
  card.className = 'a3-card';
  card.hidden = true;

  const hint = document.createElement('p');
  hint.className = 'a3-hint';
  hint.textContent = 'Πάτησε μια κάρτα για τα στοιχεία της.';

  host.append(summary, canvasWrap, bar, layers, help, card, hint);
  return { summary, canvasWrap, bar, layers, help, card, hint };
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' })[c]);

/* Η γραμμή σύνοψης πάνω από το μοντέλο. */
export function summaryHTML(health, facts){
  const entries = Object.entries(health || {}).filter(([id]) => byId[id]);
  if (!entries.length) return '<p>Έλεγχος λειτουργίας σε εξέλιξη…</p>';
  const source = facts?.checkedAt
    ? `<p class="a3-sum-u">Στοιχεία από τον κώδικα${facts.version ? ' · έκδοση ' + esc(facts.version) : ''} · μέτρηση ${esc(new Date(facts.checkedAt).toLocaleString('el-GR', { day:'numeric', month:'numeric', hour:'2-digit', minute:'2-digit' }))} · ανανεώνεται μόνο του</p>`
    : '';
  const bad = entries.filter(([, h]) => h.state === 'error');
  const ok = entries.filter(([, h]) => h.state === 'ok').length;
  const unknown = entries.filter(([, h]) => h.state === 'unknown');
  const pick = ([id, h]) => `<button type="button" class="a3-pick" data-node="${esc(id)}"><i class="a3-dot a3-h-${esc(h.state)}"></i>${esc(byId[id].label)}</button>`;
  const head = bad.length
    ? `<p class="a3-sum-h"><i class="a3-dot a3-h-error"></i>${bad.length === 1 ? '1 μέρος έχει πρόβλημα' : bad.length + ' μέρη έχουν πρόβλημα'} · ${ok} λειτουργούν</p>`
    : `<p class="a3-sum-h"><i class="a3-dot a3-h-ok"></i>Λειτουργούν όλα όσα ελέγχονται (${ok})</p>`;
  return head +
    (bad.length ? `<div class="a3-picks">${bad.map(pick).join('')}</div>` : '') +
    (unknown.length ? `<p class="a3-sum-u">Χωρίς επιβεβαίωση: ${unknown.map(([id]) => esc(byId[id].label)).join(', ')}.</p>` : '') +
    source;
}

export function cardHTML(node, health){
  const st = STATUS[node.status];
  const live = health && HEALTH[health.state];
  const links = linksOf(node.id).map(e => {
    const other = e.f === node.id ? byId[e.t] : byId[e.f];
    const arrow = e.k === 'gap' ? '⇢' : (e.dir === 'both' ? '↔' : (e.f === node.id ? '→' : '←'));
    return `<li><b>${arrow} ${other.label}</b><span>${EDGE_KINDS[e.k]}${e.dir === 'both' ? ' · αμφίδρομη στον κώδικα' : ' · μονόδρομη'}. ${e.note}</span></li>`;
  }).join('');
  const math = (node.math || []).map(m =>
    `<figure><figcaption>${m.t}</figcaption><p><code>${m.f}</code></p><p class="a3-mnote">${m.d}</p></figure>`).join('');
  return `<div class="a3-ch"><h3>${node.label}</h3><button type="button" class="a3-x" data-act="close" aria-label="Κλείσιμο">×</button></div>
    <p class="a3-st"><i class="a3-dot a3-${node.status}"></i>${st.name} — ${st.hint}</p>
    <p class="a3-st${health?.state === 'error' ? ' a3-st-err' : ''}" data-health-node="${node.id}">${live
      ? `<i class="a3-dot a3-h-${health.state}"></i>${live.name} — ${esc(health.text)}`
      : 'Δεν υπάρχει ζωντανός έλεγχος για αυτό το μέρος.'}</p>
    <p class="a3-in">${node.info}</p>
    <ul class="a3-facts">${node.facts.map(f => `<li>${f}</li>`).join('')}</ul>
    ${math ? `<h4>Οι τύποι</h4><div class="a3-math">${math}</div>` : ''}
    <h4>Συνδέσεις και εξαρτήσεις (${linksOf(node.id).length})</h4>
    <ul class="a3-links">${links}</ul>`;
}

/* Μία δεύτερη προσπάθεια: ένα χαμένο αίτημα στο CDN δεν αφήνει τη σελίδα χωρίς μοντέλο. */
async function load(){
  try { return await import(THREE_URL); }
  catch { await new Promise(r => setTimeout(r, 900)); return import(THREE_URL); }
}

export async function start(host){
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ui = buildUI(host);
  /* Ζωντανή κατάσταση ανά κόμβο, από τον έλεγχο της σελίδας. Η σύνοψη δουλεύει ακόμη
     κι αν δεν φορτώσουν τα γραφικά. */
  let health = host.archHealth || {};
  /* Αριθμοί και καταστάσεις από τον κώδικα (στιγμιότυπο του main). Υπερισχύουν των
     τιμών του γράφου, που μένουν μόνο ως αρχική τιμή μέχρι να έρθει το στιγμιότυπο. */
  let facts = host.archFacts || null;
  const shown = n => ({ ...n, ...(facts?.nodes?.[n.id] || {}) });
  let onHealth = () => {};
  const showSummary = () => { ui.summary.innerHTML = summaryHTML(health, facts); };
  host.addEventListener('architecture:facts', ev => { facts = ev.detail || null; });
  host.addEventListener('architecture:health', ev => {
    health = ev.detail || {};
    showSummary();
    onHealth();
  });
  showSummary();
  let THREE;
  try {
    THREE = await load();
  } catch {
    host.classList.add('a3-fail');
    ui.hint.textContent = 'Το τρισδιάστατο μοντέλο δεν φόρτωσε: δεν ήταν διαθέσιμη η βιβλιοθήκη γραφικών. Δοκίμασε ξανά με σύνδεση στο διαδίκτυο.';
    return;
  }

  let colors = theme();
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(colors.page, 110, 320);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 900);
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias:true, alpha:true, powerPreference:'high-performance' });
  } catch {
    host.classList.add('a3-fail');
    ui.hint.textContent = 'Ο browser δεν έδωσε WebGL, άρα το τρισδιάστατο μοντέλο δεν μπορεί να σχεδιαστεί εδώ.';
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  ui.canvasWrap.append(renderer.domElement);
  renderer.domElement.setAttribute('aria-label', 'Τρισδιάστατο μοντέλο της αρχιτεκτονικής');

  /* --- Κόμβοι: ένας μικρός στερεός δείκτης και μια κάρτα από πάνω --- */
  const markerGeo = new THREE.OctahedronGeometry(0.7, 0);
  const coreGeo = new THREE.IcosahedronGeometry(2.1, 1);
  const planeGeo = new THREE.PlaneGeometry(1, 1);
  const markerMat = {};
  for (const key of Object.keys(STATUS)) {
    markerMat[key] = new THREE.MeshBasicMaterial({
      color: colors.status[key], transparent:true, opacity: key === 'retired' ? 0.5 : 1
    });
  }
  /* Κόμβος με πρόβλημα: κόκκινος δείκτης, ανεξάρτητα από το είδος του. */
  const errorMat = new THREE.MeshBasicMaterial({ color: colors.health.error });
  const markerFor = n => health[n.id]?.state === 'error' ? errorMat : markerMat[shown(n).status];

  const CARD = { w: 12.2, hFull: 5.7, hShort: 3.3 };
  const markers = [], cards = [], rings = [], phaseLabels = [];
  for (const n of NODES) {
    const p = position(n);
    const marker = new THREE.Mesh(n.core ? coreGeo : markerGeo, markerFor(n));
    marker.position.set(p.x, p.y, p.z);
    marker.userData.node = n;
    scene.add(marker);
    markers.push(marker);

    const card = new THREE.Mesh(planeGeo, new THREE.MeshBasicMaterial({
      map: cardTexture(THREE, shown(n), colors, false, health[n.id]), transparent:true, alphaTest:0.4, side:THREE.DoubleSide
    }));
    card.userData.node = n;
    card.userData.full = false;
    card.userData.tex = { c: card.material.map, f: cardTexture(THREE, shown(n), colors, true, health[n.id]) };
    card.userData.live = JSON.stringify([health[n.id] || null, facts?.nodes?.[n.id] || null]);
    card.userData.base = n.core ? 1.25 : 1;
    card.position.set(p.x, p.y + (n.core ? 5.2 : 3.4), p.z);
    card.scale.set(CARD.w, CARD.hShort, 1);
    scene.add(card);
    cards.push(card);
  }

  /* Περίγραμμα του επιλεγμένου: ένα και μόνο, μετακινείται στην κάρτα του. */
  const outline = new THREE.Mesh(planeGeo, new THREE.MeshBasicMaterial({
    map: outlineTexture(THREE, colors), transparent:true, depthTest:false, side:THREE.DoubleSide
  }));
  outline.visible = false;
  outline.renderOrder = 2;
  scene.add(outline);

  /* --- Οι δίσκοι των φάσεων και οι ετικέτες τους --- */
  for (const ph of PHASES) {
    const pts = [];
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.sin(a) * ph.r, ph.y, Math.cos(a) * ph.r));
    }
    const ring = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: colors.ring, transparent:true, opacity:0.55 })
    );
    scene.add(ring);
    rings.push(ring);

    const tag = new THREE.Sprite(new THREE.SpriteMaterial({
      map: phaseTexture(THREE, ph, colors), transparent:true, depthWrite:false, depthTest:false
    }));
    tag.scale.set(10, 2.5, 1);
    tag.position.set(-ph.r - 7, ph.y, 0);
    scene.add(tag);
    phaseLabels.push(tag);
  }

  /* --- Συνδέσεις: καμπύλη ανά σύνδεση, γραμμή και παλμός --- */
  const SAMPLES = 26;
  const edgeObjects = [];
  const pulsePos = [], pulseCol = [];
  for (const e of EDGES) {
    const a = position(byId[e.f]), b = position(byId[e.t]);
    const av = new THREE.Vector3(a.x, a.y, a.z), bv = new THREE.Vector3(b.x, b.y, b.z);
    const mid = av.clone().add(bv).multiplyScalar(0.5);
    const out = new THREE.Vector3(mid.x, 0, mid.z);
    if (out.lengthSq() < 0.001) out.set(1, 0, 0);
    mid.add(out.normalize().multiplyScalar(av.distanceTo(bv) * 0.14));
    const curve = new THREE.QuadraticBezierCurve3(av, mid, bv);
    const pts = curve.getPoints(SAMPLES);

    const dashed = e.k === 'gap' || e.k === 'control';
    const colorFor = e.k === 'gap' ? colors.status.gap : (e.k === 'flow' ? colors.status.active : colors.line);
    const material = dashed
      ? new THREE.LineDashedMaterial({ color: colorFor, dashSize:0.9, gapSize:0.7, transparent:true, opacity: e.k === 'gap' ? 0.95 : 0.5 })
      : new THREE.LineBasicMaterial({ color: colorFor, transparent:true, opacity: e.k === 'flow' ? 0.55 : 0.4 });
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), material);
    if (dashed) line.computeLineDistances();
    scene.add(line);

    edgeObjects.push({ e, curve, line, material, phase:Math.random(), pulse: e.k !== 'gap', index: pulsePos.length / 3 });
    pulsePos.push(0, 0, 0);
    pulseCol.push(PULSE_FROM.r, PULSE_FROM.g, PULSE_FROM.b);
  }

  const pulseGeo = new THREE.BufferGeometry();
  pulseGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pulsePos), 3));
  pulseGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pulseCol), 3));
  const pulses = new THREE.Points(pulseGeo, new THREE.PointsMaterial({
    size:1.6, vertexColors:true, sizeAttenuation:true, transparent:true, opacity:0.95, depthWrite:false
  }));
  scene.add(pulses);

  /* --- Κάμερα και χειρισμός --- */
  const view = { az: 0.72, pol: 1.14, dist: 118, target: new THREE.Vector3(0, 0, 0) };
  const want = { az: view.az, pol: view.pol, dist: view.dist, target: view.target.clone() };
  const HOME = { az: 0.72, pol: 1.14, dist: 118, y: 0 };
  const DETAIL = 84;   // κάτω από αυτή την απόσταση οι κάρτες δείχνουν και τη δεύτερη γραμμή

  function cardDetail(full){
    for (const card of cards) {
      if (card.userData.full === full) continue;
      card.userData.full = full;
      card.material.map = full ? card.userData.tex.f : card.userData.tex.c;
      card.material.needsUpdate = true;
    }
  }

  function placeCamera(){
    const sp = Math.sin(view.pol), cp = Math.cos(view.pol);
    camera.position.set(
      view.target.x + view.dist * sp * Math.sin(view.az),
      view.target.y + view.dist * cp,
      view.target.z + view.dist * sp * Math.cos(view.az)
    );
    camera.lookAt(view.target);
  }

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  let lastTouch = performance.now(), userMoved = false;
  const touched = () => { lastTouch = performance.now(); userMoved = true; };

  const pointers = new Map();
  let dragged = 0, mode = '';
  const el = renderer.domElement;
  el.style.touchAction = 'none';

  el.addEventListener('pointerdown', ev => {
    pointers.set(ev.pointerId, { x:ev.clientX, y:ev.clientY, sx:ev.clientX, sy:ev.clientY });
    /* Η σύλληψη του δείκτη κρατά το σύρσιμο όταν το δάχτυλο βγει από τον καμβά.
       Δεν είναι απαραίτητη: αν ο browser τη ρίξει, η περιστροφή συνεχίζει. */
    try { el.setPointerCapture(ev.pointerId); } catch {}
    dragged = 0;
    mode = pointers.size > 1 ? 'two' : (ev.button === 2 || ev.shiftKey ? 'pan' : 'orbit');
    touched();
  });
  el.addEventListener('contextmenu', ev => ev.preventDefault());

  function pinchState(){
    const [a, b] = [...pointers.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y), mx:(a.x + b.x) / 2, my:(a.y + b.y) / 2 };
  }
  let lastPinch = null;

  el.addEventListener('pointermove', ev => {
    const p = pointers.get(ev.pointerId);
    if (!p) return;
    const dx = ev.clientX - p.x, dy = ev.clientY - p.y;
    p.x = ev.clientX; p.y = ev.clientY;
    dragged = Math.max(dragged, Math.hypot(ev.clientX - p.sx, ev.clientY - p.sy));
    touched();
    if (pointers.size >= 2) {
      const now = pinchState();
      if (lastPinch) {
        if (lastPinch.d > 0) want.dist = clamp(want.dist * (lastPinch.d / now.d), 26, 220);
        pan(now.mx - lastPinch.mx, now.my - lastPinch.my);
      }
      lastPinch = now;
      return;
    }
    if (mode === 'pan') pan(dx, dy);
    else {
      want.az -= dx * 0.006;
      want.pol = clamp(want.pol - dy * 0.006, 0.18, Math.PI - 0.18);
    }
  });

  function endPointer(ev){
    const p = pointers.get(ev.pointerId);
    pointers.delete(ev.pointerId);
    if (pointers.size < 2) lastPinch = null;
    if (p && dragged < 7 && mode !== 'pan') pick(ev.clientX, ev.clientY);
    touched();
  }
  el.addEventListener('pointerup', endPointer);
  el.addEventListener('pointercancel', endPointer);

  el.addEventListener('wheel', ev => {
    ev.preventDefault();
    want.dist = clamp(want.dist * Math.exp(ev.deltaY * 0.0012), 26, 220);
    touched();
  }, { passive:false });

  function pan(dx, dy){
    const right = new THREE.Vector3().subVectors(camera.position, view.target).cross(camera.up).normalize();
    const up = camera.up.clone().normalize();
    const k = want.dist * 0.0016;
    want.target.addScaledVector(right, -dx * k).addScaledVector(up, dy * k);
    want.target.y = clamp(want.target.y, -40, 40);
    want.target.x = clamp(want.target.x, -40, 40);
    want.target.z = clamp(want.target.z, -40, 40);
  }

  /* --- Επιλογή κόμβου --- */
  const ray = new THREE.Raycaster();
  let selected = null, isolated = false;

  function pick(cx, cy){
    const rect = el.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((cx - rect.left) / rect.width) * 2 - 1,
      -((cy - rect.top) / rect.height) * 2 + 1
    );
    ray.setFromCamera(pointer, camera);
    const hits = ray.intersectObjects([...cards, ...markers].filter(o => o.visible), false);
    select(hits.length ? hits[0].object.userData.node : null);
  }

  function select(node){
    selected = node;
    ui.bar.querySelector('[data-act="isolate"]').disabled = !node;
    if (!node) {
      ui.card.hidden = true;
      outline.visible = false;
      if (isolated) { isolated = false; applyVisibility(); }
      highlight();
      return;
    }
    ui.card.innerHTML = cardHTML(shown(node), health[node.id]);
    host.dispatchEvent(new Event('architecture:selection'));
    ui.card.hidden = false;
    ui.card.scrollTop = 0;
    const p = position(node);
    want.target.set(p.x * 0.55, p.y, p.z * 0.55);
    want.dist = clamp(Math.min(want.dist, 62), 26, 220);
    if (isolated) applyVisibility();
    highlight();
    touched();
  }

  function highlight(){
    for (const card of cards) {
      const n = card.userData.node;
      const near = selected && (n.id === selected.id || neighbours.get(selected.id).has(n.id));
      const k = card.userData.base * (selected ? (n.id === selected.id ? 1.3 : (near ? 1.05 : 0.8)) : 1);
      card.userData.k = k;
      card.material.opacity = selected && !near ? 0.35 : 1;
      card.material.transparent = true;
    }
    for (const m of markers) {
      const n = m.userData.node;
      const near = selected && (n.id === selected.id || neighbours.get(selected.id).has(n.id));
      m.scale.setScalar(selected ? (n.id === selected.id ? 1.6 : (near ? 1.1 : 0.7)) : 1);
    }
    for (const o of edgeObjects) {
      const on = !selected || o.e.f === selected.id || o.e.t === selected.id;
      o.material.opacity = on ? (o.e.k === 'gap' ? 0.95 : (o.e.k === 'flow' ? 0.65 : 0.45)) : 0.1;
    }
  }

  /* --- Επίπεδα, απομόνωση, κύκλος ζωής --- */
  const hiddenPhases = new Set();
  let cyclePhase = null;

  function visibleNode(n){
    if (hiddenPhases.has(n.p)) return false;
    if (cyclePhase !== null && PHASES.findIndex(p => p.id === n.p) > cyclePhase) return false;
    if (isolated && selected) return n.id === selected.id || neighbours.get(selected.id).has(n.id);
    return true;
  }

  function applyVisibility(){
    for (let i = 0; i < NODES.length; i++) {
      const on = visibleNode(NODES[i]);
      markers[i].visible = on;
      cards[i].visible = on;
    }
    for (const o of edgeObjects) o.line.visible = visibleNode(byId[o.e.f]) && visibleNode(byId[o.e.t]);
    for (let i = 0; i < rings.length; i++) {
      const on = !hiddenPhases.has(PHASES[i].id) && (cyclePhase === null || i <= cyclePhase);
      rings[i].visible = on && !isolated;
      phaseLabels[i].visible = on && !isolated;
    }
    const pos = pulseGeo.getAttribute('position');
    for (const o of edgeObjects) if (!o.line.visible) pos.setXYZ(o.index, 0, 1e4, 0);
    pos.needsUpdate = true;
  }

  let cycleTimer = 0;
  function runCycle(on){
    clearInterval(cycleTimer);
    const btn = ui.bar.querySelector('[data-act="cycle"]');
    if (!on) { cyclePhase = null; btn.classList.remove('a3-on'); applyVisibility(); return; }
    btn.classList.add('a3-on');
    isolated = false;
    cyclePhase = 0;
    step();
    cycleTimer = setInterval(step, 2300);
    function step(){
      if (cyclePhase === null) return;
      const ph = PHASES[cyclePhase];
      want.target.set(0, ph.y, 0);
      want.dist = 82;
      applyVisibility();
      ui.hint.textContent = `Κύκλος ζωής · ${ph.n} ${ph.name}`;
      cyclePhase = cyclePhase + 1 > PHASES.length - 1 ? null : cyclePhase + 1;
      if (cyclePhase === null) {
        clearInterval(cycleTimer);
        btn.classList.remove('a3-on');
        ui.hint.textContent = 'Πάτησε μια κάρτα για τα στοιχεία της.';
        setTimeout(applyVisibility, 40);
      }
    }
  }

  /* Νέα ζωντανή κατάσταση: ξαναζωγραφίζονται μόνο οι κάρτες που άλλαξαν. */
  onHealth = () => {
    for (let i = 0; i < cards.length; i++) {
      const card = cards[i], n = NODES[i];
      markers[i].material = markerFor(n);
      const live = JSON.stringify([health[n.id] || null, facts?.nodes?.[n.id] || null]);
      if (card.userData.live === live) continue;
      card.userData.live = live;
      card.userData.tex.c.dispose();
      card.userData.tex.f.dispose();
      card.userData.tex = {
        c: cardTexture(THREE, shown(n), colors, false, health[n.id]),
        f: cardTexture(THREE, shown(n), colors, true, health[n.id])
      };
      card.material.map = card.userData.full ? card.userData.tex.f : card.userData.tex.c;
      card.material.needsUpdate = true;
    }
    if (selected) {
      const line = ui.card.querySelector('[data-health-node]');
      const fresh = document.createElement('div');
      fresh.innerHTML = cardHTML(shown(selected), health[selected.id]);
      const next = fresh.querySelector('[data-health-node]');
      if (line && next) line.replaceWith(next);
    }
  };
  onHealth();

  host.addEventListener('click', ev => {
    const pickBtn = ev.target.closest('.a3-pick');
    if (pickBtn && byId[pickBtn.dataset.node]) {
      select(byId[pickBtn.dataset.node]);
      ui.canvasWrap.scrollIntoView({ block:'nearest' });
      return;
    }
    const act = ev.target.closest('[data-act]')?.dataset.act;
    touched();
    if (act === 'reset') {
      runCycle(false);
      isolated = false; hiddenPhases.clear();
      for (const cb of ui.layers.querySelectorAll('input')) cb.checked = true;
      want.az = HOME.az; want.pol = HOME.pol; want.dist = HOME.dist; want.target.set(0, HOME.y, 0);
      select(null); applyVisibility();
      ui.hint.textContent = 'Πάτησε μια κάρτα για τα στοιχεία της.';
    } else if (act === 'isolate') {
      if (!selected) return;
      isolated = !isolated;
      ev.target.classList.toggle('a3-on', isolated);
      applyVisibility();
    } else if (act === 'cycle') {
      runCycle(cyclePhase === null);
    } else if (act === 'layers' || act === 'help') {
      const pop = act === 'layers' ? ui.layers : ui.help;
      const other = act === 'layers' ? ui.help : ui.layers;
      other.hidden = true;
      host.querySelector(`[data-act="${act === 'layers' ? 'help' : 'layers'}"]`).setAttribute('aria-expanded', 'false');
      pop.hidden = !pop.hidden;
      ev.target.setAttribute('aria-expanded', String(!pop.hidden));
    } else if (act === 'close') {
      select(null);
    }
  });

  ui.layers.addEventListener('change', ev => {
    const id = ev.target.dataset.phase;
    if (!id) return;
    if (ev.target.checked) hiddenPhases.delete(id); else hiddenPhases.add(id);
    applyVisibility();
    touched();
  });

  /* --- Μέγεθος --- */
  function resize(){
    const w = ui.canvasWrap.clientWidth || host.clientWidth || 320;
    const h = ui.canvasWrap.clientHeight || 420;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
    /* Όλος ο πύργος χωράει στην οθόνη: ύψος 70 και πλάτος 66 μονάδες, με fov 38. */
    const fit = Math.max(102, 96 / camera.aspect);
    HOME.dist = fit;
    if (!userMoved) { want.dist = fit; view.dist = fit; placeCamera(); }
  }
  new ResizeObserver(resize).observe(ui.canvasWrap);
  resize();

  /* --- Θέμα: ξαναχτίζονται χρώματα και κάρτες --- */
  function repaint(){
    colors = theme();
    scene.fog.color.setHex(colors.page);
    for (const key of Object.keys(markerMat)) markerMat[key].color.setHex(colors.status[key]);
    errorMat.color.setHex(colors.health.error);
    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      card.userData.tex.c.dispose();
      card.userData.tex.f.dispose();
      card.userData.tex = {
        c: cardTexture(THREE, shown(NODES[i]), colors, false, health[NODES[i].id]),
        f: cardTexture(THREE, shown(NODES[i]), colors, true, health[NODES[i].id])
      };
      card.material.map = card.userData.full ? card.userData.tex.f : card.userData.tex.c;
      card.material.needsUpdate = true;
    }
    outline.material.map.dispose();
    outline.material.map = outlineTexture(THREE, colors);
    outline.material.needsUpdate = true;
    for (let i = 0; i < phaseLabels.length; i++) {
      phaseLabels[i].material.map.dispose();
      phaseLabels[i].material.map = phaseTexture(THREE, PHASES[i], colors);
      phaseLabels[i].material.needsUpdate = true;
    }
    for (const r of rings) r.material.color.setHex(colors.ring);
    for (const o of edgeObjects) {
      o.material.color.setHex(o.e.k === 'gap' ? colors.status.gap : (o.e.k === 'flow' ? colors.status.active : colors.line));
    }
  }
  new MutationObserver(repaint).observe(document.documentElement, { attributes:true, attributeFilter:['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', repaint);

  /* --- Ο βρόχος σχεδίασης --- */
  let onScreen = true, running = true, prev = performance.now();
  new IntersectionObserver(entries => { onScreen = entries[0].isIntersecting; }, { threshold:0.01 }).observe(host);
  document.addEventListener('visibilitychange', () => { prev = performance.now(); });
  el.addEventListener('webglcontextlost', ev => {
    ev.preventDefault();
    running = false;
    ui.hint.textContent = 'Τα γραφικά σταμάτησαν από τον browser. Ανανέωσε τη σελίδα για να ξαναφορτώσει το μοντέλο.';
  });

  const tmp = new THREE.Vector3();
  function frame(now){
    requestAnimationFrame(frame);
    if (!running) return;
    const dt = Math.min((now - prev) / 1000, 0.05);
    prev = now;
    if (document.hidden || !onScreen) return;

    if (!reduced.matches && now - lastTouch > 6000 && !pointers.size) want.az += dt * 0.07;

    const k = 1 - Math.pow(0.0025, dt);
    view.az += (want.az - view.az) * k;
    view.pol += (want.pol - view.pol) * k;
    view.dist += (want.dist - view.dist) * k;
    view.target.lerp(want.target, k);
    placeCamera();

    const full = view.dist < DETAIL;
    cardDetail(full);
    const h = full ? CARD.hFull : CARD.hShort;
    /* Σταθερό μέγεθος στην οθόνη: μια κάρτα μακριά δεν γίνεται δυσανάγνωστη
       και μια κοντινή δεν καταπίνει τη σκηνή. */
    for (const card of cards) {
      card.quaternion.copy(camera.quaternion);
      const d = camera.position.distanceTo(card.position);
      const s = (card.userData.k ?? card.userData.base) * clamp(d / 95, 0.62, 1.5);
      card.scale.set(CARD.w * s, h * s, 1);
    }
    if (selected) {
      const card = cards[NODES.findIndex(n => n.id === selected.id)];
      outline.visible = card.visible;
      outline.position.copy(card.position);
      outline.quaternion.copy(camera.quaternion);
      outline.scale.set(card.scale.x * 1.06, card.scale.y * 1.08, 1);
    }

    if (!reduced.matches) {
      const pos = pulseGeo.getAttribute('position');
      const col = pulseGeo.getAttribute('color');
      for (const o of edgeObjects) {
        if (!o.pulse || !o.line.visible) continue;
        o.phase = (o.phase + dt * 0.22) % 1;
        /* τρίγωνο 0→1→0: πηγαίνει στον προορισμό και επιστρέφει */
        const t = o.phase < 0.5 ? o.phase * 2 : (1 - o.phase) * 2;
        o.curve.getPoint(t, tmp);
        pos.setXYZ(o.index, tmp.x, tmp.y, tmp.z);
        col.setXYZ(o.index,
          PULSE_FROM.r + (PULSE_TO.r - PULSE_FROM.r) * t,
          PULSE_FROM.g + (PULSE_TO.g - PULSE_FROM.g) * t,
          PULSE_FROM.b + (PULSE_TO.b - PULSE_FROM.b) * t);
      }
      pos.needsUpdate = true;
      col.needsUpdate = true;
    }
    renderer.render(scene, camera);
  }
  applyVisibility();
  highlight();
  placeCamera();
  requestAnimationFrame(frame);
}

export default start;

'use strict';
/* Riftbinder — scanner: fotocamera, lettura del codice stampato (es. UNL · 121/219) e del nome, sessione da rivedere */

const TESS_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
let tessP = null, tessW = null, tessReady = null;
let SESSION = LS.get('riftbinder.scan', { items: [] });
const saveSession = () => LS.set('riftbinder.scan', SESSION);

function loadTess() {
  if (!tessP) tessP = new Promise((res, rej) => { const s = document.createElement('script'); s.src = TESS_URL; s.onload = () => res(window.Tesseract); s.onerror = () => { tessP = null; rej(new Error('rete')); }; document.head.appendChild(s); });
  return tessP;
}
function ocrWorker() {
  if (!tessReady) tessReady = (async () => { const T = await loadTess(); tessW = await T.createWorker('eng', 1); await tessW.setParameters({ tessedit_pageseg_mode: '11' }); return tessW; })().catch(e => { tessReady = null; throw e; });
  return tessReady;
}

/* ---------- riconoscimento ---------- */
const bigr = s => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const g = s.slice(i, i + 2); m.set(g, (m.get(g) || 0) + 1); } return m; };
function dice(a, b) { if (a.length < 2 || b.length < 2) return 0; const A = bigr(a), B = bigr(b); let m = 0; for (const [g, n] of A) { const x = B.get(g); if (x) m += Math.min(n, x); } return 2 * m / (a.length + b.length - 2); }
let NAMES = null;
function nameIndex() {
  if (NAMES && NAMES.n === CARDS.length) return NAMES;
  const m = {};
  CARDS.forEach(c => { if (c.v === 'token') return; (m[c.nn] = m[c.nn] || []).push(c); });
  NAMES = { n: CARDS.length, list: Object.entries(m).map(([nn, cs]) => ({ nn, parts: nn.split(' ').length > 2 ? [nn, ...cs[0].bn.split(/ - |, /).map(norm).filter(x => x.length > 3)] : [nn], cs })) };
  return NAMES;
}
function closestSet(code) {
  const c = code.toUpperCase().replace(/0/g, 'O').replace(/1/g, 'I').replace(/5/g, 'S').replace(/8/g, 'B');
  if (SETBY[c]) return c;
  let best = null, bd = 9;
  SETS.forEach(s => { let d = 0; for (let i = 0; i < 3; i++) if (s.id[i] !== c[i]) d++; if (d < bd) { bd = d; best = s.id; } });
  return bd <= 1 ? best : null;
}
/* restituisce { cards:[candidati], sure:bool, how } */
function matchText(txt) {
  const T = String(txt || '').toUpperCase();
  const re = /([A-Z0-9]{3})[^A-Z0-9\n]{1,5}(\d{1,3})\s*([A*])?\s*[\/|]\s*(\d{2,3})/g;
  let m;
  while ((m = re.exec(T))) {
    const set = closestSet(m[1]); if (!set) continue;
    const no = parseInt(m[2], 10);
    const cs = CARDS.filter(c => c.s === set && c.no === no);
    if (cs.length) {
      const suf = m[3];
      cs.sort((a, b) => (VORD[a.v] ?? 9) - (VORD[b.v] ?? 9));
      if (suf === '*') cs.sort((a, b) => (b.v === 'sig') - (a.v === 'sig'));
      if (suf === 'A') cs.sort((a, b) => (b.v === 'alt') - (a.v === 'alt'));
      return { cards: cs, sure: true, how: 'codice ' + set + ' ' + no };
    }
  }
  const idx = nameIndex().list;
  const lines = T.split(/\n/).map(norm).filter(l => l.length >= 4);
  const cand = [];
  for (let i = 0; i < lines.length; i++) cand.push(lines[i]), i + 1 < lines.length && cand.push(lines[i] + ' ' + lines[i + 1]);
  let best = null, bs = 0;
  for (const l of cand) for (const e of idx) for (const p of e.parts) { const s = dice(l, p); if (s > bs) { bs = s; best = e; } }
  if (best && bs >= 0.62) return { cards: best.cs.slice().sort((a, b) => (VORD[a.v] ?? 9) - (VORD[b.v] ?? 9) || SETBY[b.s].i - SETBY[a.s].i), sure: bs > 0.85, how: 'nome' };
  return null;
}

/* ritaglio dell'area dentro la cornice, in coordinate del video */
function grab(video, frame, part) {
  const vw = video.videoWidth, vh = video.videoHeight; if (!vw) return null;
  const vr = video.getBoundingClientRect(), fr = frame.getBoundingClientRect();
  const sc = Math.max(vr.width / vw, vr.height / vh), ox = (vr.width - vw * sc) / 2, oy = (vr.height - vh * sc) / 2;
  let sx = (fr.left - vr.left - ox) / sc, sy = (fr.top - vr.top - oy) / sc, sw = fr.width / sc, sh = fr.height / sc;
  if (part === 'code') { sy += sh * 0.9; sh *= 0.1; sw *= 0.62; }
  return cropTo(video, sx, sy, sw, sh, part === 'code' ? 1400 : 900);
}
function cropTo(src, sx, sy, sw, sh, target) {
  const k = target / Math.max(sw, sh * (sw > sh ? 1 : 0.75));
  const cv = document.createElement('canvas'); cv.width = Math.round(sw * k); cv.height = Math.round(sh * k);
  const x = cv.getContext('2d', { willReadFrequently: true });
  x.filter = 'grayscale(1) contrast(1.35)';
  x.drawImage(src, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
  return cv;
}

/* ---------- interfaccia ---------- */
let SC = null;
async function openScanner() {
  if (!CARDS.length) { toast('Catalogo non ancora pronto'); return; }
  const el = document.createElement('div');
  el.className = 'scan';
  el.innerHTML = `<video playsinline muted autoplay></video>
   <div class="bar"><button class="ib" data-x aria-label="Chiudi">${ICON.x}</button><div class="acts"><button class="ib" data-find aria-label="Cerca a mano">${ICON.search}</button><button class="ib" data-torch aria-label="Torcia" hidden>${ICON.bolt}</button><button class="ib" data-auto aria-pressed="true" aria-label="Scansione automatica"><b style="font-size:13px">AUTO</b></button></div></div>
   <div class="status" id="scSt">Avvio la fotocamera…</div>
   <div class="frame"></div>
   <div class="pop" hidden></div>
   <div class="tray"><button class="ib" data-photo aria-label="Usa una foto">${ICON.cam}</button><div class="tot"><span id="scN">0 carte</span><b id="scV">${money(0)}</b></div><button class="shutter" data-shot aria-label="Scansiona ora"></button><button class="btn pri" data-review>Rivedi</button></div>
   <input type="file" accept="image/*" capture="environment" hidden>`;
  document.body.appendChild(el);
  overlays.push(closeScanner);
  SC = { el, video: $('video', el), frame: $('.frame', el), auto: true, busy: false, last: null, lastT: 0, stream: null, timer: null, pending: null };
  const st = t => { const s = $('#scSt', el); if (s) s.textContent = t; };
  updTray();
  try {
    SC.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
    SC.video.srcObject = SC.stream; await SC.video.play().catch(() => {});
    const tr = SC.stream.getVideoTracks()[0], cap = tr.getCapabilities ? tr.getCapabilities() : {};
    if (cap.torch) $('[data-torch]', el).hidden = false;
    st('Inquadra la carta dentro la cornice');
  } catch (e) {
    st('Fotocamera non disponibile: usa il pulsante foto in basso a sinistra');
    SC.auto = false; $('[data-auto]', el).setAttribute('aria-pressed', 'false');
  }
  ocrWorker().then(() => { if (SC && SC.stream) st('Pronto: inquadra la carta'); loop(); }).catch(() => st('Serve internet la prima volta per scaricare il riconoscimento'));
  el.onclick = e => onScanClick(e, st);
  $('input[type=file]', el).onchange = async e => {
    const f = e.target.files[0]; if (!f) return; e.target.value = '';
    st('Leggo la foto…');
    try { const bmp = await createImageBitmap(f); const cv = cropTo(bmp, 0, 0, bmp.width, bmp.height, 1300); await recognize(cv, null, st, true); } catch (err) { st('Foto non leggibile'); }
  };
}
function closeScanner(fromHistory) {
  if (!SC) return;
  clearTimeout(SC.timer);
  try { SC.stream && SC.stream.getTracks().forEach(t => t.stop()); } catch (e) {}
  SC.el.remove(); SC = null;
  const i = overlays.indexOf(closeScanner); if (i >= 0) overlays.splice(i, 1);
  /* nessuna voce di cronologia: l'app installata non ha il tasto indietro del browser */
  nav.refresh();
}

function loop() {
  if (!SC) return;
  clearTimeout(SC.timer);
  SC.timer = setTimeout(async () => {
    if (!SC) return;
    if (SC.auto && !SC.busy && !SC.pending && SC.stream && !document.hidden) await scanFrame(false);
    loop();
  }, 900);
}
async function scanFrame(manual) {
  if (!SC || SC.busy) return;
  const st = t => { const s = $('#scSt', SC.el); if (s) s.textContent = t; };
  SC.busy = true;
  try {
    const w = await ocrWorker();
    const code = grab(SC.video, SC.frame, 'code'); if (!code) { SC.busy = false; return; }
    let r = await w.recognize(code);
    let hit = matchText(r.data.text);
    if (!hit || !hit.sure) { const full = grab(SC.video, SC.frame, 'full'); if (full) { r = await w.recognize(full); hit = matchText(r.data.text) || hit; } }
    if (!SC) return;
    if (hit) showHit(hit, st);
    else if (manual) st('Non riconosciuta: avvicina la carta o usa la lente per cercarla');
  } catch (e) { st('Riconoscimento non disponibile'); }
  if (SC) SC.busy = false;
}
async function recognize(canvas, _, st, manual) {
  SC.busy = true;
  try {
    const w = await ocrWorker();
    const r = await w.recognize(canvas);
    const hit = matchText(r.data.text);
    if (hit) showHit(hit, st); else st('Carta non riconosciuta: prova la ricerca a mano');
  } catch (e) { st('Riconoscimento non disponibile'); }
  if (SC) SC.busy = false;
}

function showHit(hit, st) {
  const c = hit.cards[0], now = Date.now();
  const same = SC.last === c.k && now - SC.lastT < 5000;
  SC.frame.classList.add('hit'); setTimeout(() => SC && SC.frame.classList.remove('hit'), 500);
  if (same) return;
  if (hit.sure) { SC.last = c.k; SC.lastT = now; addToSession(c.k, false); st(`Aggiunta: ${c.bn}`); try { navigator.vibrate && navigator.vibrate(30); } catch (e) {} showPop(hit, true); }
  else { SC.pending = hit; showPop(hit, false); st('Conferma la carta'); }
}
function showPop(hit, added) {
  const pop = $('.pop', SC.el); let cur = hit.cards[0].k, foil = false;
  const draw = () => {
    const c = BY[cur], p = autoPrice(cur, foil);
    pop.innerHTML = `<div class="th">${imgTag(c, 200)}</div><div><b style="display:block;font-size:17px">${esc(c.bn)}</b><span class="mut" style="font-size:13px">${esc(c.s)} ${c.no} · ${esc(VAR_IT[c.v] || '')} · da ${esc(hit.how)}</span><div class="pr">${p ? money(p.eur) : '–'}</div>
      <div style="display:flex;gap:8px;margin-top:8px"><div class="seg" style="flex:1"><button data-pf="0" aria-pressed="${!foil}">Normale</button><button data-pf="1" aria-pressed="${foil}">Foil</button></div>${added ? `<button class="btn" data-undo style="min-height:40px">Annulla</button>` : `<button class="btn pri" data-ok style="min-height:40px">Aggiungi</button>`}</div></div>
      ${hit.cards.length > 1 ? `<div class="alts">${hit.cards.slice(0, 12).map(x => `<button data-alt="${esc(x.k)}" aria-current="${x.k === cur}"><div class="im">${imgTag(x, 120)}</div></button>`).join('')}</div>` : ''}`;
  };
  draw(); pop.hidden = false;
  clearTimeout(SC.popT);
  if (added) SC.popT = setTimeout(() => { if (SC && !SC.pending) pop.hidden = true; }, 4500);
  pop.onclick = e => {
    e.stopPropagation();
    const a = e.target.closest('[data-alt]');
    if (a) { const prev = cur; cur = a.dataset.alt; if (added) replaceLast(prev, cur, foil); draw(); clearTimeout(SC.popT); return; }
    const pf = e.target.closest('[data-pf]');
    if (pf) { foil = pf.dataset.pf === '1'; if (added) { const it = SESSION.items[SESSION.items.length - 1]; if (it) { it.f = foil; saveSession(); updTray(); } } draw(); clearTimeout(SC.popT); return; }
    if (e.target.closest('[data-ok]')) { addToSession(cur, foil); SC.last = cur; SC.lastT = Date.now(); SC.pending = null; pop.hidden = true; return; }
    if (e.target.closest('[data-undo]')) { SESSION.items.pop(); saveSession(); updTray(); pop.hidden = true; SC.pending = null; return; }
  };
}
function replaceLast(prev, k, foil) { const it = SESSION.items[SESSION.items.length - 1]; if (it && it.k === prev) { it.k = k; it.f = foil; saveSession(); updTray(); } }
function addToSession(k, foil) { SESSION.items.push({ k, f: !!foil, t: Date.now() }); saveSession(); updTray(); }
function sessionValue() { return SESSION.items.reduce((a, it) => a + (BY[it.k] ? unitPriceAuto(it.k, it.f) : 0), 0); }
const unitPriceAuto = (k, f) => { const a = autoPrice(k, f); return a ? a.eur : 0; };
function updTray() {
  if (!SC) return;
  const n = SESSION.items.length;
  $('#scN', SC.el).textContent = n === 1 ? '1 carta scansionata' : `${n} carte scansionate`;
  $('#scV', SC.el).textContent = money(sessionValue());
}
function onScanClick(e, st) {
  const t = e.target;
  if (t.closest('.pop')) return;
  if (t.closest('[data-x]')) { closeScanner(); return; }
  if (t.closest('[data-shot]')) { if (SC.pending) { SC.pending = null; $('.pop', SC.el).hidden = true; } st('Leggo…'); scanFrame(true); return; }
  if (t.closest('[data-photo]')) { $('input[type=file]', SC.el).click(); return; }
  if (t.closest('[data-auto]')) { SC.auto = !SC.auto; t.closest('[data-auto]').setAttribute('aria-pressed', SC.auto); st(SC.auto ? 'Scansione automatica attiva' : 'Tocca il pulsante bianco per scansionare'); return; }
  if (t.closest('[data-torch]')) { const tr = SC.stream && SC.stream.getVideoTracks()[0]; if (tr) { SC.torch = !SC.torch; tr.applyConstraints({ advanced: [{ torch: SC.torch }] }).catch(() => {}); } return; }
  if (t.closest('[data-find]')) { manualFind(k => { addToSession(k, false); showPop({ cards: [BY[k]], sure: true, how: 'ricerca' }, true); }); return; }
  if (t.closest('[data-review]')) reviewSession();
}
function manualFind(cb) {
  const sh = sheets.open(`<label class="search">${ICON.search}<input id="mfQ" type="search" placeholder="Nome o codice, es. UNL 121" autocomplete="off"></label><div class="list" id="mfL"></div>`, { title: 'Cerca la carta', full: true });
  const inp = $('#mfQ', sh.body); setTimeout(() => inp.focus(), 300);
  const draw = () => { const l = inp.value.trim().length < 2 ? [] : filterCards({ ...DEF_F(), q: inp.value, sort: 'name' }).slice(0, 40); $('#mfL', sh.body).innerHTML = l.map(c => `<button class="li" data-k="${esc(c.k)}"><span class="th">${imgTag(c, 120)}</span><span class="tx"><b>${esc(c.bn)}</b><small>${esc(c.s)} ${c.no} · ${esc(VAR_IT[c.v])}</small></span><span class="rt">${money(marketOf(c.k))}</span></button>`).join('') || '<div class="li mut">Scrivi almeno 2 lettere</div>'; };
  inp.oninput = debounce(draw, 150); draw();
  $('#mfL', sh.body).onclick = e => { const b = e.target.closest('[data-k]'); if (b) { sheets.close(); cb(b.dataset.k); } };
}

/* revisione prima di aggiungere alla collezione */
function reviewSession() {
  const sh = sheets.open('', { title: 'Carte scansionate', full: true });
  const draw = () => {
    const it = SESSION.items;
    sh.body.innerHTML = it.length ? `<p class="mut" style="margin:0 0 10px">${pl(it.length, 'carta', 'carte')} · valore ${money(sessionValue())}. Controlla versione e foil, poi aggiungile tutte.</p>
      <div class="list">${it.map((x, i) => { const c = BY[x.k]; if (!c) return ''; const had = owned(x.k); return `<div class="li"><span class="th">${imgTag(c, 120)}</span><span class="tx"><b>${esc(c.bn)}</b><small>${esc(c.s)} ${c.no} · ${esc(VAR_IT[c.v])}${had ? ` · ne hai già ${had}` : ' · nuova'}</small></span><button class="chip" data-tf="${i}" aria-pressed="${x.f}">Foil</button><span class="rt" style="min-width:64px"><b>${money(unitPriceAuto(x.k, x.f))}</b></span><button class="x" data-rm="${i}" aria-label="Togli">${ICON.x}</button></div>`; }).join('')}</div>
      <button class="btn pri w" style="margin-top:14px" data-all>Aggiungi ${pl(it.length, 'carta', 'carte')} alla collezione</button><button class="btn ghost w" style="margin-top:8px" data-clear>Svuota la sessione</button>`
      : `<div class="empty"><b>Nessuna carta scansionata</b>Inquadra una carta: il codice in basso a sinistra viene letto da solo.</div>`;
  };
  draw();
  sh.body.onclick = async e => {
    const tf = e.target.closest('[data-tf]'); if (tf) { const x = SESSION.items[+tf.dataset.tf]; x.f = !x.f; saveSession(); draw(); updTray(); return; }
    const rm = e.target.closest('[data-rm]'); if (rm) { SESSION.items.splice(+rm.dataset.rm, 1); saveSession(); draw(); updTray(); return; }
    if (e.target.closest('[data-all]')) {
      const items = SESSION.items.slice();
      items.forEach(x => addCopies(x.k, 1, x.f));
      S.scans.unshift({ id: uid(), date: todayStr(), t: Date.now(), items, value: sessionValue() });
      S.scans = S.scans.slice(0, 40); save();
      SESSION.items = []; saveSession(); updTray();
      toast(items.length === 1 ? '1 carta aggiunta alla collezione' : `${items.length} carte aggiunte alla collezione`); sheets.close();
      return;
    }
    if (e.target.closest('[data-clear]')) { if (await ask('Svuotare la sessione?', 'Le carte scansionate non ancora aggiunte andranno perse.', 'Svuota', true)) { SESSION.items = []; saveSession(); updTray(); draw(); } }
  };
}

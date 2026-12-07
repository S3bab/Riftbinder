'use strict';
/* Riftbinder — mazzi: elenco, costruttore con Leggenda, controlli di legalità, import/export, immagine, proxy */

const SEC_IT = { legend: 'Leggenda', champ: 'Campione scelto', main: 'Mazzo principale', bf: 'Campi di battaglia', runes: 'Rune', side: 'Sideboard' };
const MAIN_MIN = 40, RUNES_N = 12, BF_N = 3, SIDE_MAX = 8, COPIES = 3;

function fixDeck(d) {
  d.main = d.main || {}; d.side = d.side || {}; d.runes = d.runes || {}; d.bf = Array.isArray(d.bf) ? d.bf : [];
  if (d.cards) { /* mazzi della versione precedente: una sola lista */
    for (const k in d.cards) { const c = BY[k]; if (!c) continue; for (let i = 0; i < d.cards[k]; i++) deckAdd(d, k, 1, null, true); }
    delete d.cards;
  }
  d.legend = d.legend && BY[d.legend] ? d.legend : (d.legend || null);
  return d;
}
const deckById = id => S.decks.find(d => d.id === id);
const legendOf = d => d && d.legend ? BY[d.legend] : null;
const identity = d => { const l = legendOf(d); return l ? (l.d || []) : []; };
const champTags = d => { const l = legendOf(d); return l ? (l.tg || []) : []; };
const fitsChamp = (d, c) => c.ty === 'Champion' && champTags(d).some(t => (c.tg || []).includes(t));
const inIdentity = (d, c) => { const id = identity(d); if (!id.length) return true; const cd = (c.d || []).filter(x => x !== 'Colorless'); return cd.every(x => id.includes(x)); };

function deckQty(d, k) {
  if (!d) return 0;
  return (d.legend === k ? 1 : 0) + (d.champ === k ? 1 : 0) + (d.main[k] || 0) + (d.side[k] || 0) + (d.bf.includes(k) ? 1 : 0) + (d.runes[k] || 0);
}
const nameCount = (d, c) => {
  let n = 0;
  const add = (k, q) => { const x = BY[k]; if (x && x.nn === c.nn && x.ty === c.ty) n += q; };
  for (const k in d.main) add(k, d.main[k]);
  for (const k in d.side) add(k, d.side[k]);
  if (d.champ) add(d.champ, 1);
  return n;
};
const mainCount = d => Object.values(d.main).reduce((a, b) => a + b, 0) + (d.champ ? 1 : 0);
const runeCount = d => Object.values(d.runes).reduce((a, b) => a + b, 0);
const sideCount = d => Object.values(d.side).reduce((a, b) => a + b, 0);

function autoSec(d, c) {
  if (c.ty === 'Legend') return 'legend';
  if (c.ty === 'Battlefield') return 'bf';
  if (c.ty === 'Rune') return 'runes';
  if (c.ty === 'Champion' && !d.champ && fitsChamp(d, c)) return 'champ';
  return 'main';
}
/* aggiunge (delta>0) o toglie (delta<0) una copia; rispetta i limiti del formato */
function deckAdd(d, k, delta, sec, quiet) {
  const c = BY[k]; if (!c) return false;
  if (delta > 0) {
    sec = sec || autoSec(d, c);
    if (sec === 'legend') d.legend = k;
    else if (sec === 'champ') { if (d.champ && d.champ !== k) d.main[d.champ] = (d.main[d.champ] || 0) + 1; d.champ = k; }
    else if (sec === 'bf') { if (d.bf.includes(k)) { quiet || toast('Questo campo di battaglia è già nel mazzo'); return false; } if (d.bf.length >= BF_N) { quiet || toast('Massimo 3 campi di battaglia'); return false; } d.bf.push(k); }
    else if (sec === 'runes') { if (runeCount(d) >= RUNES_N) { quiet || toast('Il mazzo delle rune ha già 12 carte'); return false; } d.runes[k] = (d.runes[k] || 0) + 1; }
    else {
      if (nameCount(d, c) >= COPIES) { quiet || toast(`Massimo ${COPIES} copie di ${c.bn}`); return false; }
      if (sec === 'side' && sideCount(d) >= SIDE_MAX) { quiet || toast('La sideboard ha già 8 carte'); return false; }
      d[sec][k] = (d[sec][k] || 0) + 1;
    }
  } else {
    const order = sec ? [sec] : ['side', 'main', 'runes', 'bf', 'champ', 'legend'];
    for (const s of order) {
      if (s === 'legend' && d.legend === k) { d.legend = null; break; }
      if (s === 'champ' && d.champ === k) { d.champ = null; break; }
      if (s === 'bf' && d.bf.includes(k)) { d.bf = d.bf.filter(x => x !== k); break; }
      if ((s === 'main' || s === 'side' || s === 'runes') && d[s][k]) { d[s][k]--; if (!d[s][k]) delete d[s][k]; break; }
    }
  }
  d.updated = Date.now(); save(); return true;
}

function deckIssues(d) {
  const out = [], l = legendOf(d);
  if (!l) { out.push('Scegli una Leggenda: decide i due domini del mazzo'); return out; }
  if (!d.champ) out.push(`Scegli il Campione: un campione ${champTags(d).join('/') || 'della Leggenda'}`);
  else if (!fitsChamp(d, BY[d.champ])) out.push(`${BY[d.champ].bn} non è un campione della Leggenda`);
  const mc = mainCount(d);
  if (mc < MAIN_MIN) out.push(`Mazzo principale: ${mc}/${MAIN_MIN} carte, ne mancano ${MAIN_MIN - mc}`);
  const off = [], names = {}, bad = [];
  const each = (k, q) => { const c = BY[k]; if (!c) return; if (!inIdentity(d, c)) off.push(c.bn); if (['Legend', 'Battlefield', 'Rune', 'Token'].includes(c.ty)) bad.push(c.bn); const key = c.nn + '|' + c.ty; names[key] = { n: (names[key] ? names[key].n : 0) + q, bn: c.bn }; };
  for (const k in d.main) each(k, d.main[k]);
  for (const k in d.side) each(k, d.side[k]);
  if (d.champ) each(d.champ, 1);
  Object.values(names).filter(x => x.n > COPIES).forEach(x => out.push(`${x.bn}: ${x.n} copie, il massimo è ${COPIES}`));
  if (off.length) out.push(`Fuori dai domini ${identity(d).join(' + ')}: ${[...new Set(off)].slice(0, 4).join(', ')}${off.length > 4 ? '…' : ''}`);
  if (bad.length) out.push(`Non vanno nel mazzo principale: ${[...new Set(bad)].join(', ')}`);
  const sig = [...Object.keys(d.main), ...Object.keys(d.side)].filter(k => BY[k] && BY[k].ty === 'Signature');
  const sigN = sig.reduce((a, k) => a + (d.main[k] || 0) + (d.side[k] || 0), 0);
  if (sigN > 3) out.push(`Carte Firma: ${sigN}, il massimo è 3`);
  if (sig.some(k => !champTags(d).some(t => (BY[k].tg || []).includes(t)))) out.push('Le carte Firma devono essere del campione della Leggenda');
  if (d.bf.length !== BF_N) out.push(`Campi di battaglia: ${d.bf.length}/${BF_N}`);
  const rc = runeCount(d);
  if (rc !== RUNES_N) out.push(`Rune: ${rc}/${RUNES_N}`);
  const offR = Object.keys(d.runes).filter(k => BY[k] && !inIdentity(d, BY[k]));
  if (offR.length) out.push(`Rune fuori dai domini: ${offR.map(k => BY[k].bn).join(', ')}`);
  if (sideCount(d) > SIDE_MAX) out.push(`Sideboard: ${sideCount(d)}/${SIDE_MAX}`);
  return out;
}

/* tutte le carte del mazzo, con quantità, per valore e confronto con la collezione */
function deckEntries(d) {
  const e = [];
  if (d.legend && BY[d.legend]) e.push([d.legend, 1, 'legend']);
  if (d.champ && BY[d.champ]) e.push([d.champ, 1, 'champ']);
  for (const k in d.main) if (BY[k]) e.push([k, d.main[k], 'main']);
  d.bf.forEach(k => BY[k] && e.push([k, 1, 'bf']));
  for (const k in d.runes) if (BY[k]) e.push([k, d.runes[k], 'runes']);
  for (const k in d.side) if (BY[k]) e.push([k, d.side[k], 'side']);
  return e;
}
/* copie possedute di una carta contando tutte le sue versioni */
const ownedByName = c => CARDS.reduce((a, x) => a + (x.nn === c.nn && x.ty === c.ty ? owned(x.k) : 0), 0);
function deckStats(d) {
  let val = 0, miss = 0, need = 0, have = 0;
  const used = {};
  deckEntries(d).forEach(([k, q]) => {
    const c = BY[k], p = marketOf(k) || unitPrice(k, false);
    val += p * q; need += q;
    const key = c.nn + '|' + c.ty; used[key] = (used[key] || 0);
    const avail = Math.max(0, ownedByName(c) - used[key]), got = Math.min(q, avail);
    used[key] += got; have += got; miss += (q - got) * p;
  });
  return { val, miss, need, have };
}

/* ---------- elenco mazzi ---------- */
VIEWS.decks = () => {
  const v = $('#v-decks');
  S.decks.forEach(fixDeck);
  let q = '';
  const draw = () => {
    const l = S.decks.filter(d => !q || norm(d.name + ' ' + (legendOf(d) ? legendOf(d).bn : '')).includes(norm(q))).sort((a, b) => (b.updated || 0) - (a.updated || 0));
    $('#dl', v).innerHTML = l.length ? l.map(d => {
      const lg = legendOf(d), st = deckStats(d), mc = mainCount(d), ok = !deckIssues(d).length;
      return `<button class="drow" data-deck="${esc(d.id)}">${lg ? imgTag(lg, 600) : ''}<span class="in"><span><h3>${esc(d.name)}</h3><span class="lg">${lg ? domDots(lg.d) + ' ' + esc(lg.bn) : 'Nessuna Leggenda'}</span></span><span class="bt"><span class="cnt ${ok ? 'ok' : 'ko'} num">${mc}/${MAIN_MIN}${ok ? ' · legale' : ''}</span><span class="num">${money(st.val)}</span></span></span></button>`;
    }).join('') : `<div class="empty"><b>${S.decks.length ? 'Nessun mazzo trovato' : 'Ancora nessun mazzo'}</b>Tocca + per crearne uno partendo dalla Leggenda, oppure importa una lista.</div>`;
  };
  v.innerHTML = `<div class="top"><h1>I miei mazzi</h1><div class="acts"><button class="ib" id="dImp" aria-label="Importa lista">${ICON.share}</button></div></div>
   <label class="search">${ICON.search}<input id="dQ" type="search" placeholder="Cerca mazzi" autocomplete="off" aria-label="Cerca mazzi"></label>
   <div class="decklist" id="dl"></div><button class="fab" id="dNew" aria-label="Nuovo mazzo">${ICON.plus}</button>`;
  draw();
  $('#dQ', v).oninput = e => { q = e.target.value; draw(); };
  $('#dl', v).onclick = e => { const b = e.target.closest('[data-deck]'); if (b) openDeck(b.dataset.deck); };
  $('#dNew', v).onclick = () => pickLegend(k => { const d = newDeck(k); openDeck(d.id); });
  $('#dImp', v).onclick = () => importDeck();
};
function newDeck(legend, name) {
  const lg = legend ? BY[legend] : null;
  const d = { id: uid(), name: name || (lg ? lg.bn.split(/ - |, /)[0] + ' ' + (S.decks.length + 1) : 'Mazzo ' + (S.decks.length + 1)), legend: legend || null, champ: null, main: {}, side: {}, bf: [], runes: {}, created: Date.now(), updated: Date.now() };
  S.decks.push(d); save(); return d;
}

function pickLegend(cb) {
  const legs = CARDS.filter(c => c.ty === 'Legend' && (c.v === 'base' || c.v === 'promo'));
  const uniq = []; const seen = {};
  legs.forEach(c => { if (!seen[c.nn]) { seen[c.nn] = 1; uniq.push(c); } });
  const sh = sheets.open(`<label class="search">${ICON.search}<input id="lgQ" type="search" placeholder="Cerca Leggenda" autocomplete="off"></label><div class="legs" id="lgL"></div><button class="btn ghost w" style="margin-top:14px" data-none>Crea senza Leggenda</button>`, { title: 'Scegli la Leggenda', full: true });
  const draw = q => { $('#lgL', sh.body).innerHTML = uniq.filter(c => !q || c.nn.includes(norm(q))).map(c => `<button data-lg="${esc(c.k)}"><div class="im">${imgTag(c, 300)}</div>${domDots(c.d)} ${esc(c.bn)}</button>`).join('') || '<p class="mut">Nessuna Leggenda trovata</p>'; };
  draw('');
  $('#lgQ', sh.body).oninput = e => draw(e.target.value);
  sh.body.onclick = e => { const b = e.target.closest('[data-lg]'); if (b) { sheets.close(); cb(b.dataset.lg); } if (e.target.closest('[data-none]')) { sheets.close(); cb(null); } };
}

/* ---------- pagina del mazzo ---------- */
function openDeck(id) {
  const d0 = deckById(id); if (!d0) return;
  fixDeck(d0);
  nav.push((el, pg) => {
    const d = deckById(id); if (!d) { nav.pop(); return; }
    const lg = legendOf(d), st = deckStats(d), iss = deckIssues(d), mc = mainCount(d);
    const row = (k, q, sec) => {
      const c = BY[k], hv = ownedByName(c);
      return `<div class="dcard"><button class="th" data-card="${esc(k)}">${imgTag(c, 120)}</button><button class="tx" data-card="${esc(k)}"><b>${c.e != null ? `<span class="cost">${c.e}</span>` : ''}${esc(c.bn)}</b><small>${domDots(c.d)} ${money(marketOf(k))} · <span class="have ${hv >= q ? 'up' : 'down'}">hai ${hv}</span></small></button>${sec === 'legend' || sec === 'champ' || sec === 'bf' ? `<button class="ib" data-rm="${esc(k)}" data-sec="${sec}" aria-label="Togli">${ICON.x}</button>` : `<span class="step"><button data-dd="${esc(k)}" data-sec="${sec}" data-v="-1">−</button><output>${q}</output><button data-dd="${esc(k)}" data-sec="${sec}" data-v="1">+</button></span>`}</div>`;
    };
    const mainBy = {};
    Object.keys(d.main).forEach(k => { const c = BY[k]; if (!c) return; (mainBy[c.ty] = mainBy[c.ty] || []).push(k); });
    const sortK = a => a.sort((x, y) => ((BY[x].e ?? 99) - (BY[y].e ?? 99)) || BY[x].bn.localeCompare(BY[y].bn));
    const curve = Array.from({ length: 8 }, () => ({}));
    const addCurve = (k, q) => { const c = BY[k]; if (!c || c.e == null) return; const i = Math.min(7, c.e), dm = (c.d && c.d[0]) || 'Colorless'; curve[i][dm] = (curve[i][dm] || 0) + q; };
    Object.keys(d.main).forEach(k => addCurve(k, d.main[k])); if (d.champ) addCurve(d.champ, 1);
    const cmax = Math.max(1, ...curve.map(o => Object.values(o).reduce((a, b) => a + b, 0)));
    el.innerHTML = navBar('', `<button class="ib" data-menu aria-label="Azioni mazzo">${ICON.share}</button>`) +
     `<div class="dhead">${lg ? imgTag(lg, 744) : ''}<div class="in"><h1>${esc(d.name)}</h1><div class="mut">${lg ? domDots(lg.d) + ' ' + esc(lg.bn) : 'Nessuna Leggenda'}</div></div></div>
     <div class="dstats"><div><b class="${mc >= MAIN_MIN ? 'up' : ''}">${mc}/${MAIN_MIN}</b><span>carte</span></div><div><b>${st.have}/${st.need}</b><span>possedute</span></div><div><b>${money(st.val, { round: st.val >= 100 })}</b><span>valore</span></div><div><b class="${st.miss ? 'down' : 'up'}">${money(st.miss, { round: st.miss >= 100 })}</b><span>da comprare</span></div></div>
     <div class="panel"><h3>Curva dei costi</h3><div class="curve">${curve.map(o => { const tot = Object.values(o).reduce((a, b) => a + b, 0); return `<div class="col"><span class="n">${tot || ''}</span>${Object.entries(o).map(([dm, n]) => `<i style="height:${n / cmax * 92}%;background:${DCOL[dm] || DCOL.Colorless}"></i>`).join('')}</div>`; }).join('')}</div><div class="lb">${[0, 1, 2, 3, 4, 5, 6, '7+'].map(x => `<span>${x}</span>`).join('')}</div></div>
     <div class="panel"><h3>${iss.length ? `Problemi del mazzo (${iss.length})` : 'Controllo del formato'}</h3><ul class="issues">${iss.length ? iss.map(x => `<li>${esc(x)}</li>`).join('') : '<li class="ok">Mazzo legale: 40 carte, 12 rune, 3 campi di battaglia</li>'}</ul></div>
     <div class="row2"><button class="btn pri" data-add="main">${ICON.plus}Aggiungi carte</button><button class="btn" data-legend>${lg ? 'Cambia Leggenda' : 'Scegli Leggenda'}</button></div>
     <div class="dsec"><h3><span>Leggenda</span></h3>${lg ? row(d.legend, 1, 'legend') : '<p class="mut">Nessuna</p>'}</div>
     <div class="dsec"><h3><span>Campione scelto</span></h3>${d.champ && BY[d.champ] ? row(d.champ, 1, 'champ') : `<button class="btn ghost w" data-add="champ">Scegli il campione</button>`}</div>
     ${['Unit', 'Champion', 'Spell', 'Gear', 'Signature', 'Token', 'Legend', 'Battlefield', 'Rune'].filter(t => mainBy[t]).map(t => `<div class="dsec"><h3><span>${TYPE_IT[t] || t}</span><span class="num">${mainBy[t].reduce((a, k) => a + d.main[k], 0)}</span></h3>${sortK(mainBy[t]).map(k => row(k, d.main[k], 'main')).join('')}</div>`).join('')}
     <div class="dsec"><h3><span>Campi di battaglia</span><span class="num">${d.bf.length}/${BF_N}</span></h3>${d.bf.map(k => row(k, 1, 'bf')).join('')}${d.bf.length < BF_N ? `<button class="btn ghost w" data-add="bf">Aggiungi campo di battaglia</button>` : ''}</div>
     <div class="dsec"><h3><span>Rune</span><span class="num">${runeCount(d)}/${RUNES_N}</span></h3>${Object.keys(d.runes).map(k => row(k, d.runes[k], 'runes')).join('')}${runeCount(d) < RUNES_N ? `<button class="btn ghost w" data-add="runes">${lg && !runeCount(d) ? 'Riempi con 6 + 6 rune dei domini' : 'Aggiungi rune'}</button>` : ''}</div>
     <div class="dsec"><h3><span>Sideboard</span><span class="num">${sideCount(d)}/${SIDE_MAX}</span></h3>${Object.keys(d.side).map(k => BY[k] && row(k, d.side[k], 'side')).join('')}<button class="btn ghost w" data-add="side">Aggiungi alla sideboard</button></div>`;
    el.onclick = e => {
      const t = e.target;
      const dd = t.closest('[data-dd]'); if (dd) { deckAdd(d, dd.dataset.dd, +dd.dataset.v, dd.dataset.sec); pg.render(); return; }
      const rm = t.closest('[data-rm]'); if (rm) { deckAdd(d, rm.dataset.rm, -1, rm.dataset.sec); pg.render(); return; }
      const cd = t.closest('[data-card]'); if (cd) { openCard(cd.dataset.card, { deck: d }); return; }
      const ad = t.closest('[data-add]'); if (ad) {
        const sec = ad.dataset.add;
        if (sec === 'runes' && lg && !runeCount(d)) { const ids = identity(d); ids.forEach(dm => { const r = CARDS.find(c => c.ty === 'Rune' && c.v === 'rune' && (c.d || []).includes(dm)) || CARDS.find(c => c.ty === 'Rune' && (c.d || []).includes(dm)); if (r) for (let i = 0; i < RUNES_N / ids.length; i++) deckAdd(d, r.k, 1, 'runes', true); }); pg.render(); return; }
        openDeckPicker(d, sec, () => pg.render()); return;
      }
      if (t.closest('[data-legend]')) { pickLegend(k => { if (k) { d.legend = k; d.updated = Date.now(); save(); } pg.render(); }); return; }
      if (t.closest('[data-menu]')) deckMenu(d, pg);
    };
    const off = bus.on('col', () => { if (nav.stack[nav.stack.length - 1] === pg && !sheets.list.length) pg.render(); });
    pg.off = [off];
  }, { refresh: true });
}

function deckMenu(d, pg) {
  const sh = sheets.open(`<div class="list">
    <button class="li" data-m="export"><span class="ic">${ICON.share}</span><span class="tx"><b>Esporta lista</b><small>Testo da incollare o condividere</small></span></button>
    <button class="li" data-m="image"><span class="ic">${ICON.grid}</span><span class="tx"><b>Immagine del mazzo</b><small>Da condividere con gli amici</small></span></button>
    <button class="li" data-m="proxy"><span class="ic">${ICON.deck}</span><span class="tx"><b>Stampa proxy A4</b><small>9 carte per foglio, misura reale</small></span></button>
    <button class="li" data-m="wish"><span class="ic">${ICON.heart}</span><span class="tx"><b>Mancanti in wishlist</b><small>Aggiunge le copie che non hai</small></span></button>
    <button class="li" data-m="rename"><span class="ic">${ICON.edit}</span><span class="tx"><b>Rinomina</b></span></button>
    <button class="li" data-m="dup"><span class="ic">${ICON.plus}</span><span class="tx"><b>Duplica</b></span></button>
    <button class="li" data-m="del"><span class="ic">${ICON.trash}</span><span class="tx"><b style="color:var(--down)">Elimina mazzo</b></span></button></div>`, { title: esc(d.name) });
  sh.body.onclick = async e => {
    const m = e.target.closest('[data-m]'); if (!m) return;
    const a = m.dataset.m; sheets.close();
    if (a === 'export') { const t = deckText(d); const s2 = sheets.open(`<textarea class="f" rows="14" readonly style="font-family:ui-monospace,monospace;font-size:13px">${esc(t)}</textarea><div class="row2" style="margin-top:12px"><button class="btn" data-cp>Copia</button><button class="btn pri" data-sh>Condividi</button></div>`, { title: 'Lista del mazzo' }); s2.body.querySelector('[data-cp]').onclick = () => copyText(t); s2.body.querySelector('[data-sh]').onclick = () => { if (navigator.share) navigator.share({ title: d.name, text: t }).catch(() => {}); else copyText(t); }; }
    if (a === 'image') deckImage(d);
    if (a === 'proxy') printProxies(deckEntries(d).flatMap(([k, q]) => Array(q).fill(k)));
    if (a === 'wish') { let n = 0; deckEntries(d).forEach(([k, q]) => { const c = BY[k], hv = ownedByName(c); if (hv < q) { const r = rec(k); if (!r.w) n++; r.w = true; r.wq = Math.max(r.wq || 0, q); setRec(k, r); } }); toast(n ? `${n} carte aggiunte alla wishlist` : 'Hai già tutte le carte'); }
    if (a === 'rename') { const s2 = sheets.open(`<input class="f" id="rn" value="${esc(d.name)}" maxlength="60"><button class="btn pri w" style="margin-top:12px" data-ok>Salva</button>`, { title: 'Rinomina mazzo' }); const inp = s2.body.querySelector('#rn'); setTimeout(() => inp.focus(), 250); s2.body.querySelector('[data-ok]').onclick = () => { d.name = inp.value.trim() || d.name; d.updated = Date.now(); save(); sheets.close(); pg.render(); }; }
    if (a === 'dup') { const c = JSON.parse(JSON.stringify(d)); c.id = uid(); c.name = d.name + ' (copia)'; c.updated = Date.now(); S.decks.push(c); save(); toast('Mazzo duplicato'); }
    if (a === 'del') { if (await ask('Eliminare il mazzo?', `“${d.name}” verrà cancellato da questo dispositivo.`, 'Elimina', true)) { S.decks = S.decks.filter(x => x !== d); save(); nav.pop(); } }
  };
}

/* scelta delle carte da aggiungere: catalogo filtrato sui domini della Leggenda */
function openDeckPicker(d, sec, done) {
  const f = { ...DEF_F() };
  let allVers = false;
  nav.push((el, pg) => {
    const base = CARDS.filter(c => {
      if (!allVers && !['base', 'rune'].includes(c.v)) return false;
      if (sec === 'bf') return c.ty === 'Battlefield';
      if (sec === 'runes') return c.ty === 'Rune' && inIdentity(d, c);
      if (sec === 'champ') return fitsChamp(d, c) || (!legendOf(d) && c.ty === 'Champion');
      if (['Legend', 'Battlefield', 'Rune', 'Token'].includes(c.ty)) return false;
      return inIdentity(d, c);
    });
    const l = filterCards(f, base);
    el.innerHTML = navBar(SEC_IT[sec] || 'Aggiungi carte', `<button class="ib" data-f aria-label="Filtri">${ICON.filter}${activeFilters(f) ? `<span class="badge">${activeFilters(f)}</span>` : ''}</button>`) +
      `<p class="psub">${esc(d.name)} · ${mainCount(d)}/${MAIN_MIN} carte${identity(d).length ? ' · ' + identity(d).join(' + ') : ''}</p>
      <label class="search">${ICON.search}<input id="pkQ" type="search" placeholder="Cerca per nome" value="${esc(f.q)}" autocomplete="off"></label>
      <div class="chips"><button class="chip" data-av aria-pressed="${allVers}">Tutte le versioni</button></div>
      <p class="count">${int(l.length)} carte disponibili · tocca + per aggiungere</p><div id="pkGrid"></div>`;
    const o = {
      collect: true, deck: d, onTap: k => openCard(k, { deck: d }),
      onStep: (k, delta) => {
        const target = sec === 'main' ? (autoSec(d, BY[k]) === 'champ' ? 'champ' : 'main') : sec;
        deckAdd(d, k, delta, delta > 0 ? target : null);
        const ps = $('.psub', el); if (ps) ps.textContent = `${d.name} · ${mainCount(d)}/${MAIN_MIN} carte${identity(d).length ? ' · ' + identity(d).join(' + ') : ''}`;
        if (sec === 'champ' && delta > 0) setTimeout(() => nav.pop(), 150);
      }
    };
    mountGrid($('#pkGrid', el), l, o);
    $('#pkQ', el).oninput = debounce(e => { f.q = e.target.value; mountGrid($('#pkGrid', el), filterCards(f, base), o); }, 200);
    el.onclick = e => {
      if (e.target.closest('[data-f]')) { openFilters(f, () => pg.render(), { noShow: false }); return; }
      if (e.target.closest('[data-av]')) { allVers = !allVers; pg.render(); }
    };
    pg.off = [() => done && done()];
  });
}

/* scelta del mazzo dalla scheda carta */
function pickDeck(k) {
  const c = BY[k];
  const sh = sheets.open(`<div class="list">${S.decks.map(d => `<button class="li" data-d="${esc(d.id)}"><span class="th">${legendOf(d) ? imgTag(legendOf(d), 120) : ''}</span><span class="tx"><b>${esc(d.name)}</b><small>${mainCount(d)}/${MAIN_MIN} · ne contiene ${deckQty(d, k)}</small></span>${ICON.chev}</button>`).join('')}<button class="li" data-new><span class="ic">${ICON.plus}</span><span class="tx"><b>Nuovo mazzo</b></span></button></div>`, { title: 'Aggiungi “' + esc(c.bn) + '” a…' });
  sh.body.onclick = e => {
    const b = e.target.closest('[data-d]');
    if (b) { const d = deckById(b.dataset.d); fixDeck(d); if (deckAdd(d, k, 1)) toast(`Aggiunta a ${d.name}`); sheets.close(); return; }
    if (e.target.closest('[data-new]')) { sheets.close(); const d = newDeck(c.ty === 'Legend' ? k : null); if (c.ty !== 'Legend') deckAdd(d, k, 1); toast('Mazzo creato: lo trovi in Mazzi'); }
  };
}

/* ---------- testo della lista ---------- */
function deckText(d) {
  const L = [];
  const sec = (h, arr) => { if (arr.length) { L.push(h + ':'); arr.forEach(([k, q]) => L.push(`${q} ${BY[k].bn}`)); L.push(''); } };
  sec('Legend', d.legend && BY[d.legend] ? [[d.legend, 1]] : []);
  sec('Champion', d.champ && BY[d.champ] ? [[d.champ, 1]] : []);
  sec('MainDeck', Object.keys(d.main).filter(k => BY[k]).sort((a, b) => ((BY[a].e ?? 99) - (BY[b].e ?? 99)) || BY[a].bn.localeCompare(BY[b].bn)).map(k => [k, d.main[k]]));
  sec('Battlefields', d.bf.filter(k => BY[k]).map(k => [k, 1]));
  sec('Runes', Object.keys(d.runes).filter(k => BY[k]).map(k => [k, d.runes[k]]));
  sec('Sideboard', Object.keys(d.side).filter(k => BY[k]).map(k => [k, d.side[k]]));
  return `# ${d.name}\n` + L.join('\n').trim() + '\n';
}
function findByName(name) {
  const code = name.match(/\b([A-Z]{3})[- ]?(\d{1,3}[a*]?)\b/i);
  if (code) { const k = code[1].toUpperCase() + '-' + code[2].replace(/^\d+/, m => m.padStart(3, '0')); if (BY[k]) return BY[k]; }
  const n = norm(name.replace(/\([^)]*\)/g, '').replace(/\b[A-Z]{3}[- ]?\d{1,3}[a*]?\b/i, ''));
  const hits = CARDS.filter(c => c.nn === n);
  if (!hits.length) return null;
  return hits.find(c => c.v === 'base') || hits.find(c => c.v === 'rune') || hits[0];
}
function parseDeckText(txt, d) {
  const miss = []; let sec = null, n = 0;
  txt.split(/\r?\n/).forEach(raw => {
    const line = raw.trim(); if (!line) return;
    if (line.startsWith('#')) { if (!n && !d.named) { d.name = line.replace(/^#+\s*/, '') || d.name; d.named = 1; } return; }
    const h = line.toLowerCase().replace(/[:\s]+$/, '');
    if (/^legend/.test(h)) { sec = 'legend'; return; } if (/^champion/.test(h)) { sec = 'champ'; return; }
    if (/^(main|deck|maindeck)/.test(h)) { sec = 'main'; return; } if (/^battlefield/.test(h)) { sec = 'bf'; return; }
    if (/^rune/.test(h)) { sec = 'runes'; return; } if (/^side/.test(h)) { sec = 'side'; return; }
    const m = line.match(/^(\d+)\s*x?\s+(.+)$/i) || [null, '1', line];
    const q = parseInt(m[1], 10) || 1, c = findByName(m[2]);
    if (!c) { miss.push(m[2]); return; }
    const target = sec === 'main' ? (c.ty === 'Champion' && !d.champ && fitsChamp(d, c) ? 'champ' : 'main') : (sec || autoSec(d, c));
    for (let i = 0; i < q; i++) { deckAdd(d, c.k, 1, target === 'champ' && i > 0 ? 'main' : target, true); n++; }
  });
  delete d.named;
  return { n, miss };
}
function importDeck() {
  const sh = sheets.open(`<p class="mut" style="margin:0 0 10px">Incolla una lista da Piltover Archive, RiftMana, Discord o un altro mazzo esportato. Una carta per riga, con le copie davanti: “3 Flash”.</p><textarea class="f" id="imT" rows="12" placeholder="Legend:\n1 Jinx - Loose Cannon\nChampion:\n1 Jinx - Demolitionist\nMainDeck:\n3 …"></textarea><input class="f" id="imN" placeholder="Nome del mazzo" style="margin-top:10px"><button class="btn pri w" style="margin-top:12px" data-ok>Importa</button><p class="msg" id="imM" style="color:var(--down)"></p>`, { title: 'Importa lista' });
  sh.body.querySelector('[data-ok]').onclick = () => {
    const txt = $('#imT', sh.body).value; if (!txt.trim()) return;
    const d = newDeck(null, $('#imN', sh.body).value.trim() || null);
    /* prima la Leggenda, così il campione e i domini si riconoscono */
    const lgLine = txt.split(/\r?\n/).map(x => x.trim()).find(x => { const m = x.match(/^(\d+)\s*x?\s+(.+)$/i); const c = m && findByName(m[2]); return c && c.ty === 'Legend'; });
    if (lgLine) { const c = findByName(lgLine.match(/^(\d+)\s*x?\s+(.+)$/i)[2]); d.legend = c.k; }
    const res = parseDeckText(txt.split(/\r?\n/).filter(x => x.trim() !== lgLine).join('\n'), d);
    save();
    if (res.miss.length) toast(`Importate ${res.n} carte, ${res.miss.length} non riconosciute`);
    else toast(`Importate ${res.n} carte`);
    sheets.close(); openDeck(d.id);
  };
}

/* ---------- immagine del mazzo ---------- */
function loadImg(src) { return new Promise(res => { const i = new Image(); i.crossOrigin = 'anonymous'; i.referrerPolicy = 'no-referrer'; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; setTimeout(() => res(null), 6000); }); }
async function deckImage(d) {
  toast('Preparo l’immagine…');
  try { await document.fonts.load('700 40px Cinzel'); await document.fonts.load('600 24px Barlow'); } catch (e) {}
  const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1c2a4e'); g.addColorStop(1, '#0a0f1c'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const lg = legendOf(d);
  if (lg) { const im = await loadImg(imgUrl(lg, 744)); if (im) { x.globalAlpha = .45; const s = W / im.width; x.drawImage(im, 0, -im.height * s * .15, W, im.height * s); x.globalAlpha = 1; const g2 = x.createLinearGradient(0, 0, 0, 640); g2.addColorStop(0, 'rgba(10,15,28,.2)'); g2.addColorStop(1, '#0a0f1c'); x.fillStyle = g2; x.fillRect(0, 0, W, 700); } }
  x.fillStyle = '#f2d68b'; x.font = '700 64px Cinzel, Georgia, serif'; x.fillText(d.name.slice(0, 26), 60, 120);
  x.fillStyle = '#d9e0ee'; x.font = '600 34px Barlow, sans-serif'; x.fillText(lg ? lg.bn : '', 60, 172);
  (lg ? lg.d : []).forEach((dm, i) => { x.fillStyle = DCOL[dm]; x.beginPath(); x.arc(72 + i * 34, 214, 12, 0, 7); x.fill(); });
  const lines = [];
  if (d.champ && BY[d.champ]) lines.push(['Campione', '']), lines.push(['1', BY[d.champ].bn]);
  const mainK = Object.keys(d.main).filter(k => BY[k]).sort((a, b) => ((BY[a].e ?? 99) - (BY[b].e ?? 99)));
  lines.push(['Mazzo', '']); mainK.forEach(k => lines.push([String(d.main[k]), BY[k].bn]));
  if (d.bf.length) { lines.push(['Campi', '']); d.bf.forEach(k => BY[k] && lines.push(['1', BY[k].bn])); }
  if (runeCount(d)) { lines.push(['Rune', '']); Object.keys(d.runes).forEach(k => BY[k] && lines.push([String(d.runes[k]), BY[k].bn])); }
  const colH = 34, top = 280, per = Math.floor((H - top - 80) / colH);
  lines.slice(0, per * 2).forEach((l, i) => {
    const col = Math.floor(i / per), y = top + (i % per) * colH, X0 = 60 + col * 500;
    if (!l[1]) { x.fillStyle = '#d8b25a'; x.font = '700 26px Barlow, sans-serif'; x.fillText(l[0].toUpperCase(), X0, y); }
    else { x.fillStyle = '#93a0ba'; x.font = '700 26px Barlow, sans-serif'; x.fillText(l[0], X0, y); x.fillStyle = '#eef2fa'; x.font = '500 26px Barlow, sans-serif'; x.fillText(l[1].slice(0, 30), X0 + 40, y); }
  });
  const st = deckStats(d);
  x.fillStyle = '#93a0ba'; x.font = '500 24px Barlow, sans-serif'; x.fillText(`${mainCount(d)} carte · valore ${money(st.val)} · Riftbinder`, 60, H - 40);
  cv.toBlob(b => { if (b) shareOrDownload(d.name.replace(/[^\w\- ]+/g, '') + '.png', b, 'image/png'); else toast('Immagine non riuscita'); }, 'image/png');
}

/* ---------- proxy stampabili ---------- */
function printProxies(keys) {
  if (!keys.length) { toast('Nessuna carta da stampare'); return; }
  const box = $('#print');
  box.innerHTML = keys.map(k => BY[k] && imgUrl(BY[k]) ? `<img src="${esc(imgUrl(BY[k], 744))}" alt="" referrerpolicy="no-referrer">` : '').join('');
  toast(`Preparo ${keys.length} proxy…`);
  const imgs = $$('img', box);
  Promise.all(imgs.map(i => i.complete ? 1 : new Promise(r => { i.onload = i.onerror = r; setTimeout(r, 8000); }))).then(() => { try { window.print(); } catch (e) { toast('Stampa non disponibile'); } });
}

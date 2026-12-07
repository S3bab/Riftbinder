'use strict';
/* Riftbinder — Altro: wishlist, raccoglitori, avvisi di prezzo, sigillati, artisti, contapunti, profilo pubblico, backup, impostazioni */

const LCOL = ['#c9a033', '#c41f63', '#3f86e0', '#3fae6a', '#9a5ae0', '#ec8f2b', '#41c9c0', '#e0463f'];
const li = (act, icon, title, sub, right = '') => `<button class="li" data-go="${act}"><span class="ic">${icon}</span><span class="tx"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>${right}${ICON.chev}</button>`;

VIEWS.more = () => {
  const v = $('#v-more');
  const wish = Object.keys(S.col).filter(k => BY[k] && S.col[k].w).length;
  const hits = S.alerts.filter(a => a.hit && !a.seen).length;
  const sealedN = Object.values(S.sealed).reduce((a, b) => a + b, 0);
  v.innerHTML = `<div class="top"><h1>Altro</h1></div>
   <div class="list">
    ${li('wish', ICON.heart, 'Wishlist', `${pl(wish, 'carta', 'carte')} · ${money(wishCost())} per completarla`)}
    ${li('lists', ICON.folder, 'Raccoglitori', `${S.lists.length} raccoglitori personalizzati`)}
    ${li('alerts', ICON.bell, 'Avvisi di prezzo', hits ? `<span class="up">${hits} scattati</span>` : `${S.alerts.length} attivi`)}
    ${li('sealed', ICON.cart, 'Prodotti sigillati', `${sealedN} nella collezione`)}
   </div>
   <div class="sec"><h2>Giocare</h2></div>
   <div class="list">
    ${li('match', ICON.bolt, 'Contapunti partita', 'Punti fino a 8, timer del round, giochi vinti')}
    ${li('proxy', ICON.deck, 'Stampa proxy A4', 'Da un mazzo o dalla wishlist')}
    ${li('artists', ICON.edit, 'Artisti', 'Tutte le carte di ogni illustratore')}
    ${li('scans', ICON.cam, 'Storico scansioni', `${S.scans.length} sessioni salvate`)}
   </div>
   <div class="sec"><h2>Collezione</h2></div>
   <div class="list">
    ${li('profile', ICON.share, 'Profilo pubblico', 'Link da mandare per mostrare la collezione')}
    ${li('backup', ICON.folder, 'Backup e CSV', 'Sposta i dati tra telefono e PC, importa da TCGplayer')}
    ${li('settings', ICON.gear, 'Impostazioni', `${S.settings.cur} · ${srcName(S.settings.src)} · ${S.settings.kind === 'low' ? 'minimo' : 'mercato'}`)}
    ${li('data', ICON.grid, 'Dati e aggiornamenti', dataStatus())}
   </div>
   <p class="dim" style="font-size:12px;margin-top:20px">Riftbinder è un progetto personale non ufficiale. Riftbound, League of Legends, nomi e immagini delle carte appartengono a Riot Games. Dati carte dalla galleria ufficiale Riot e da Riftcodex; prezzi da Cardmarket e TCGplayer, solo indicativi.</p>`;
  v.onclick = e => { const g = e.target.closest('[data-go]'); if (g) goMore(g.dataset.go); };
};
function goMore(g) {
  ({ wish: openWish, lists: openLists, alerts: openAlerts, sealed: openSealed, match: openMatch, proxy: openProxyPick, artists: openArtists, scans: openScans, profile: openProfile, backup: openBackup, settings: openSettings, data: openData })[g]();
}
const dataStatus = () => `${int(CARDS.length)} carte${CAT.updated ? ' del ' + fmtDate(CAT.updated) : ''} · ${hasPrices() ? 'prezzi del ' + fmtDate(PR.updated) : 'prezzi automatici non attivi'}`;

/* ---------- wishlist ---------- */
const wishKeys = () => Object.keys(S.col).filter(k => BY[k] && S.col[k].w);
const wishMissing = k => Math.max(0, (S.col[k].wq || 1) - owned(k));
const wishCost = () => wishKeys().reduce((a, k) => a + wishMissing(k) * (marketOf(k) || unitPrice(k, false)), 0);
function openWish() {
  nav.push((el, pg) => {
    const ks = wishKeys().sort((a, b) => (marketOf(b) * wishMissing(b)) - (marketOf(a) * wishMissing(a)));
    const miss = ks.reduce((a, k) => a + wishMissing(k), 0);
    el.innerHTML = navBar('Wishlist', `<button class="ib" data-copy aria-label="Copia per Cardmarket">${ICON.share}</button>`) +
      `<p class="psub">${pl(ks.length, 'carta', 'carte')} · ${pl(miss, 'copia da trovare', 'copie da trovare')} · ${money(wishCost())} in totale</p>
      ${ks.length ? `<div class="list">${ks.map(k => { const c = BY[k], m = wishMissing(k); return `<button class="li" data-k="${esc(k)}"><span class="th">${imgTag(c, 120)}</span><span class="tx"><b>${esc(c.bn)}</b><small>${esc(codeOf(c))} · hai ${owned(k)} di ${S.col[k].wq || 1}${m ? '' : ' · completata'}</small></span><span class="rt"><b>${money(marketOf(k))}</b><small class="${m ? 'down' : 'up'}">${m ? `mancano ${m}` : 'ok'}</small></span></button>`; }).join('')}</div>
      <p class="mut" style="font-size:13px">Copia la lista per incollarla nelle “Wants” di Cardmarket o nel “Mass Entry” di TCGplayer.</p>` : `<div class="empty"><b>La wishlist è vuota</b>Apri una carta e tocca il cuore.</div>`}`;
    el.onclick = e => { const b = e.target.closest('[data-k]'); if (b) openCard(b.dataset.k); if (e.target.closest('[data-copy]')) copyText(ks.filter(k => wishMissing(k)).map(k => `${wishMissing(k)} ${BY[k].bn} (${SETBY[BY[k].s].name})`).join('\n')); };
    const off = bus.on('col', () => { if (nav.stack[nav.stack.length - 1] === pg) pg.render(); }); pg.off = [off];
  });
}

/* ---------- raccoglitori ---------- */
function newList(cb) {
  let col = LCOL[S.lists.length % LCOL.length];
  const sh = sheets.open(`<input class="f" id="nlN" placeholder="Nome, es. Raccoglitore rosso, Scambi, Da vendere" maxlength="40"><div class="wrap" id="nlC" style="margin:12px 0">${LCOL.map(c => `<button class="chip" data-c="${c}" aria-pressed="${c === col}"><i class="dd" style="background:${c}"></i></button>`).join('')}</div><button class="btn pri w" data-ok>Crea</button>`, { title: 'Nuovo raccoglitore' });
  setTimeout(() => $('#nlN', sh.body).focus(), 250);
  sh.body.onclick = e => {
    const c = e.target.closest('[data-c]'); if (c) { col = c.dataset.c; $$('[data-c]', sh.body).forEach(x => x.setAttribute('aria-pressed', x === c)); return; }
    if (e.target.closest('[data-ok]')) { const n = $('#nlN', sh.body).value.trim(); if (!n) return; const l = { id: uid(), name: n, color: col, cards: {} }; S.lists.push(l); save(); sheets.close(); cb && cb(l.id); }
  };
}
/* Collezionatore e Da vendere: raccoglitori automatici calcolati dalla collezione (sellMap in core.js) */
function autoBinder(kind) {
  const q = kind === 'sell' ? sellOf : keepOf;
  const ks = Object.keys(S.col).filter(k => BY[k] && owned(k)).filter(k => { const x = q(k); return x.n + x.f > 0; });
  const n = ks.reduce((a, k) => { const x = q(k); return a + x.n + x.f; }, 0);
  const val = ks.reduce((a, k) => { const x = q(k); return a + x.n * unitPrice(k, false) + x.f * unitPrice(k, true); }, 0);
  return { ks, n, val, q };
}
const autoBinderHTML = () => [['keep', 'Collezionatore', '#b8893a'], ['sell', 'Da vendere', '#2f9e8f']].map(([kind, name, col]) => {
  const b = autoBinder(kind);
  return `<button class="binder" data-auto="${kind}" style="--bc:${col}"><b>${name}</b><span class="num">${int(b.n)} carte · ${money(b.val)}</span></button>`;
}).join('');
function openAuto(kind) {
  nav.push((el, pg) => {
    const b = autoBinder(kind), L = keepLimits();
    const rule = `Tieni ${L.def} copie per nome, ${L.Legend} per Leggende e Battlefield, ${L.Token} per i token, ${L.Rune} per le rune.`;
    el.innerHTML = navBar('') + `<h1 class="ptitle" style="color:${kind === 'sell' ? 'var(--teal)' : 'var(--gold2)'}">${kind === 'sell' ? 'Da vendere' : 'Collezionatore'}</h1>
      <p class="psub">${int(b.n)} carte · ${money(b.val)}</p>
      <p class="dim" style="font-size:13px;margin:-6px 0 14px">${rule} ${kind === 'sell' ? 'Vanno qui le copie in più: prima le foil, poi le più costose. Per cambiarle apri la carta e usa “Da vendere”.' : 'Le copie in più finiscono in “Da vendere”.'}</p>
      ${kind === 'sell' && b.n ? '<button class="btn w" data-csv style="margin-bottom:14px">Esporta elenco (CSV)</button>' : ''}
      <div id="aGrid"></div>`;
    const list = b.ks.map(k => BY[k]).sort(kind === 'sell' ? ((x, y) => valOf(y.k) - valOf(x.k)) : ((x, y) => x.ix - y.ix));
    mountGrid($('#aGrid', el), list, { plain: true, empty: kind === 'sell' ? 'Nessuna copia in più. Quando superi il limite, le copie compaiono qui.' : 'La collezione è vuota.' });
    const badges = () => $$('#aGrid .tile', el).forEach(t => { const x = b.q(t.dataset.k), im = t.querySelector('.im'); if (!im || im.querySelector('.q')) return; im.insertAdjacentHTML('beforeend', `<span class="q${x.f && !x.n ? ' fo' : ''}">${x.n + x.f}</span>`); });
    badges();
    if (!pg.sub) { pg.sub = true; pg.off.push(bus.on('col', () => setTimeout(() => pg.render(), 0))); }
    el.onclick = e => {
      if (e.target.closest('[data-csv]')) {
        const rows = [['Nome', 'Set', 'Codice', 'Versione', 'Normali', 'Foil', 'Prezzo normale EUR', 'Prezzo foil EUR']];
        list.forEach(c => { const x = b.q(c.k); rows.push([c.n, SETBY[c.s].name, codeOf(c), VAR_IT[c.v] || c.v, x.n, x.f, unitPrice(c.k, false).toFixed(2), unitPrice(c.k, true).toFixed(2)]); });
        const csv = rows.map(r => r.map(v => /[",;\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v).join(';')).join('\n');
        shareOrDownload(`riftbinder-da-vendere-${todayStr()}.csv`, '\ufeff' + csv, 'text/csv');
      }
    };
  });
}
function openLists() {
  nav.push((el, pg) => {
    el.innerHTML = navBar('Raccoglitori') + `<p class="psub">Organizza le carte come nei tuoi raccoglitori veri, per mazzo o per scambi.</p>
      <div class="binders">${autoBinderHTML()}${S.lists.map(l => { const n = Object.values(l.cards).reduce((a, b) => a + b, 0); return `<button class="binder" data-list="${esc(l.id)}" style="--bc:${esc(l.color)}"><b>${esc(l.name)}</b><span class="num">${int(n)} carte</span></button>`; }).join('')}<button class="binder add" data-new>+ Nuovo raccoglitore</button></div>`;
    el.onclick = e => { const a = e.target.closest('[data-auto]'); if (a) { openAuto(a.dataset.auto); return; } const b = e.target.closest('[data-list]'); if (b) openList(b.dataset.list); if (e.target.closest('[data-new]')) newList(() => pg.render()); };
  });
}
function openList(id) {
  nav.push((el, pg) => {
    const l = S.lists.find(x => x.id === id); if (!l) { nav.pop(); return; }
    const ks = Object.keys(l.cards).filter(k => BY[k]);
    const n = ks.reduce((a, k) => a + l.cards[k], 0), val = ks.reduce((a, k) => a + l.cards[k] * unitPrice(k, false), 0);
    el.innerHTML = navBar('', `<button class="ib" data-del aria-label="Elimina raccoglitore">${ICON.trash}</button>`) + `<h1 class="ptitle" style="color:${esc(l.color)}">${esc(l.name)}</h1><p class="psub">${int(n)} carte · ${money(val)}</p><div id="lGrid"></div>`;
    const list = ks.map(k => BY[k]).sort((a, b) => a.ix - b.ix);
    mountGrid($('#lGrid', el), list, { plain: true, empty: 'Apri una carta e tocca “Raccoglitore” per aggiungerla.' });
    $$('.tile', el).forEach(t => { const q = l.cards[t.dataset.k]; const b = t.querySelector('.q'); if (b) b.textContent = q; else t.querySelector('.im').insertAdjacentHTML('beforeend', `<span class="q">${q}</span>`); });
    el.onclick = async e => { if (e.target.closest('[data-del]') && await ask('Eliminare il raccoglitore?', 'Le carte restano nella collezione.', 'Elimina', true)) { S.lists = S.lists.filter(x => x !== l); save(); nav.pop(); } };
  });
}
function pickList(k, cb) {
  const draw = sh => { sh.body.innerHTML = `<div class="list">${S.lists.map(l => `<div class="li"><span class="ic" style="background:${esc(l.color)}"></span><span class="tx"><b>${esc(l.name)}</b></span><span class="step"><button data-l="${esc(l.id)}" data-d="-1">−</button><output>${l.cards[k] || 0}</output><button data-l="${esc(l.id)}" data-d="1">+</button></span></div>`).join('')}<button class="li" data-new><span class="ic">${ICON.plus}</span><span class="tx"><b>Nuovo raccoglitore</b></span></button></div>`; };
  const sh = sheets.open('', { title: 'Raccoglitori', onClose: cb });
  draw(sh);
  sh.body.onclick = e => {
    const b = e.target.closest('[data-l]'); if (b) { const l = S.lists.find(x => x.id === b.dataset.l); l.cards[k] = Math.max(0, (l.cards[k] || 0) + +b.dataset.d); if (!l.cards[k]) delete l.cards[k]; save(); draw(sh); return; }
    if (e.target.closest('[data-new]')) newList(id => { const l = S.lists.find(x => x.id === id); l.cards[k] = 1; save(); draw(sh); });
  };
}

/* ---------- avvisi di prezzo ---------- */
function checkAlerts() {
  if (!hasPrices()) return 0;
  let n = 0;
  S.alerts.forEach(a => {
    const p = autoPrice(a.k, a.foil); if (!p) return;
    const hit = a.dir === 'below' ? p.eur <= a.price : p.eur >= a.price;
    if (hit && !a.hit) { a.hit = true; a.seen = false; a.at = todayStr(); n++; }
    if (!hit) { a.hit = false; a.seen = false; }
  });
  save();
  $('#moreDot').hidden = !S.alerts.some(a => a.hit && !a.seen);
  return n;
}
function editAlert(k, cb) {
  const c = BY[k], ex = S.alerts.find(a => a.k === k);
  const cur = autoPrice(k, ex ? ex.foil : false);
  let dir = ex ? ex.dir : 'below', foil = ex ? ex.foil : false;
  const sh = sheets.open(`<p class="mut" style="margin:0 0 12px">${esc(c.bn)} · ora ${cur ? money(cur.eur) : 'senza prezzo'}</p>
   <div class="seg" style="margin-bottom:10px"><button data-dir="below" aria-pressed="${dir === 'below'}">Scende sotto</button><button data-dir="above" aria-pressed="${dir === 'above'}">Sale sopra</button></div>
   <div class="seg" style="margin-bottom:10px"><button data-fo="0" aria-pressed="${!foil}">Normale</button><button data-fo="1" aria-pressed="${foil}">Foil</button></div>
   <label class="l">Prezzo in euro<input class="f" id="alP" type="number" min="0" step="0.01" inputmode="decimal" value="${ex ? ex.price : cur ? (cur.eur * 0.9).toFixed(2) : ''}"></label>
   <p class="mut" style="font-size:13px">L'avviso compare in Collezione quando i prezzi si aggiornano, una volta al giorno.</p>
   <div class="row2">${ex ? '<button class="btn bad" data-rm>Togli avviso</button>' : '<span></span>'}<button class="btn pri" data-ok>Salva</button></div>`, { title: 'Avviso di prezzo', onClose: cb });
  sh.body.onclick = e => {
    const d = e.target.closest('[data-dir]'); if (d) { dir = d.dataset.dir; $$('[data-dir]', sh.body).forEach(x => x.setAttribute('aria-pressed', x === d)); return; }
    const f = e.target.closest('[data-fo]'); if (f) { foil = f.dataset.fo === '1'; $$('[data-fo]', sh.body).forEach(x => x.setAttribute('aria-pressed', x === f)); return; }
    if (e.target.closest('[data-rm]')) { S.alerts = S.alerts.filter(a => a !== ex); save(); sheets.close(); toast('Avviso tolto'); return; }
    if (e.target.closest('[data-ok]')) { const p = parseFloat($('#alP', sh.body).value); if (!(p > 0)) { toast('Scrivi un prezzo'); return; } if (ex) Object.assign(ex, { dir, foil, price: p, hit: false, seen: false }); else S.alerts.push({ id: uid(), k, dir, foil, price: p, hit: false, seen: false }); checkAlerts(); save(); sheets.close(); toast('Avviso salvato'); }
  };
}
function openAlerts() {
  S.alerts.forEach(a => { if (a.hit) a.seen = true; }); save(); $('#moreDot').hidden = true;
  nav.push((el, pg) => {
    const l = S.alerts.filter(a => BY[a.k]).sort((a, b) => (b.hit - a.hit));
    el.innerHTML = navBar('Avvisi di prezzo') + `<p class="psub">${l.length} avvisi · controllati a ogni aggiornamento dei prezzi</p>` +
      (l.length ? `<div class="list">${l.map(a => { const c = BY[a.k], p = autoPrice(a.k, a.foil); return `<button class="li" data-k="${esc(a.k)}"><span class="th">${imgTag(c, 120)}</span><span class="tx"><b>${esc(c.bn)}${a.foil ? ' · foil' : ''}</b><small>${a.dir === 'below' ? 'Sotto' : 'Sopra'} ${money(a.price)}${a.hit ? ` · scattato ${fmtDate(a.at)}` : ''}</small></span><span class="rt"><b class="${a.hit ? 'up' : ''}">${p ? money(p.eur) : '–'}</b></span></button>`; }).join('')}</div>` : `<div class="empty"><b>Nessun avviso</b>Apri una carta e tocca la campanella.</div>`);
    el.onclick = e => { const b = e.target.closest('[data-k]'); if (b) editAlert(b.dataset.k, () => pg.render()); };
  });
}

/* ---------- sigillati ---------- */
function openSealed() {
  nav.push((el, pg) => {
    if (!PR.sealed.length) { el.innerHTML = navBar('Prodotti sigillati') + `<div class="empty"><b>Elenco non disponibile</b>I prodotti sigillati arrivano con l'aggiornamento automatico dei prezzi (vedi Dati e aggiornamenti).</div>`; return; }
    const tot = PR.sealed.reduce((a, s) => a + (S.sealed[s.id] || 0) * sealedPrice(s), 0);
    const groups = {}; PR.sealed.forEach(s => { (groups[s.g || 'Altro'] = groups[s.g || 'Altro'] || []).push(s); });
    el.innerHTML = navBar('Prodotti sigillati') + `<p class="psub">${money(tot)} nella collezione · prezzi TCGplayer convertiti</p>` +
      Object.entries(groups).map(([g, l]) => `<div class="sec"><h2 style="font-size:17px">${esc(g)}</h2></div><div class="list">${l.map(s => `<div class="li"><span class="th" style="aspect-ratio:1">${/^https:\/\//.test(s.img || '') ? `<img src="${esc(s.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" style="object-fit:contain">` : ''}</span><span class="tx"><b style="white-space:normal">${esc(s.n)}</b><small>${money(sealedPrice(s))}</small></span><span class="step"><button data-s="${esc(s.id)}" data-d="-1">−</button><output>${S.sealed[s.id] || 0}</output><button data-s="${esc(s.id)}" data-d="1">+</button></span></div>`).join('')}</div>`).join('');
    el.onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; const id = b.dataset.s; S.sealed[id] = Math.max(0, (S.sealed[id] || 0) + +b.dataset.d); if (!S.sealed[id]) delete S.sealed[id]; save(); pg.render(); };
  });
}

/* ---------- artisti ---------- */
function openArtists() {
  nav.push(el => {
    const m = {}; CARDS.forEach(c => { if (c.a) { m[c.a] = m[c.a] || { n: 0, o: 0 }; m[c.a].n++; if (owned(c.k)) m[c.a].o++; } });
    const l = Object.entries(m).sort((a, b) => b[1].n - a[1].n);
    el.innerHTML = navBar('Artisti') + `<label class="search">${ICON.search}<input id="arQ" type="search" placeholder="Cerca artista"></label><div class="list" id="arL"></div>`;
    const draw = q => { $('#arL', el).innerHTML = l.filter(([a]) => !q || norm(a).includes(norm(q))).map(([a, x]) => `<button class="li" data-a="${esc(a)}"><span class="tx"><b>${esc(a)}</b><small>${x.n} carte · ne hai ${x.o}</small></span>${ICON.chev}</button>`).join(''); };
    draw('');
    $('#arQ', el).oninput = e => draw(e.target.value);
    $('#arL', el).onclick = e => { const b = e.target.closest('[data-a]'); if (b) openArtist(b.dataset.a); };
  });
}

/* ---------- storico scansioni ---------- */
function openScans() {
  nav.push((el, pg) => {
    el.innerHTML = navBar('Storico scansioni') + (S.scans.length ? `<div class="list">${S.scans.map((s, i) => `<button class="li" data-i="${i}"><span class="ic">${ICON.cam}</span><span class="tx"><b>${fmtDate(s.date)}</b><small>${s.items.length} carte · ${money(s.items.reduce((a, x) => a + unitPriceAuto(x.k, x.f), 0))} oggi</small></span>${ICON.chev}</button>`).join('')}</div>` : `<div class="empty"><b>Nessuna sessione</b>Le sessioni compaiono qui dopo averle aggiunte alla collezione.</div>`);
    el.onclick = e => {
      const b = e.target.closest('[data-i]'); if (!b) return;
      const s = S.scans[+b.dataset.i];
      const sh = sheets.open(`<div class="list">${s.items.map(x => BY[x.k] ? `<button class="li" data-k="${esc(x.k)}"><span class="th">${imgTag(BY[x.k], 120)}</span><span class="tx"><b>${esc(BY[x.k].bn)}${x.f ? ' · foil' : ''}</b><small>${esc(BY[x.k].s)} ${BY[x.k].no}</small></span><span class="rt">${money(unitPriceAuto(x.k, x.f))}</span></button>` : '').join('')}</div><button class="btn w" style="margin-top:12px" data-again>Riprendi nella sessione di scansione</button>`, { title: fmtDate(s.date), full: true });
      sh.body.onclick = ev => { const c = ev.target.closest('[data-k]'); if (c) { openCard(c.dataset.k); return; } if (ev.target.closest('[data-again]')) { SESSION.items.push(...s.items.map(x => ({ ...x }))); saveSession(); sheets.close(); toast('Carte copiate nella sessione: aprila con Scansiona → Rivedi'); } };
    };
  });
}

/* ---------- contapunti ---------- */
function openMatch() {
  const M = LS.get('riftbinder.match', { a: 0, b: 0, ga: 0, gb: 0, len: 50 * 60, left: 50 * 60, run: false, t0: 0, win: 8 });
  const el = document.createElement('div'); el.className = 'match';
  const undo = [];
  let tick;
  const left = () => M.run ? Math.max(0, M.left - (Date.now() - M.t0) / 1000) : M.left;
  const fmt = s => `${Math.floor(s / 60)}:${pad2(Math.floor(s % 60))}`;
  const draw = () => {
    el.innerHTML = `<div class="ply top${M.b >= M.win ? ' win' : ''}" style="--pc:#3a1830"><button data-p="b" data-d="-1" aria-label="Meno">−</button><button data-p="b" data-d="1" aria-label="Più">+</button><div class="sc"><b>${M.b}</b><span>Avversario · ${M.b >= M.win ? 'Vittoria' : `${M.win - M.b} alla vittoria`}</span></div></div>
     <div class="mbar"><button class="ib" data-x aria-label="Chiudi">${ICON.x}</button><span class="gw" title="Giochi vinti avversario">${[0, 1].map(i => `<i style="${i < M.gb ? 'background:#e05a8a' : ''}"></i>`).join('')}</span><span class="tm" id="mT">${fmt(left())}</span><span class="gw" title="Giochi vinti tu">${[0, 1].map(i => `<i style="${i < M.ga ? 'background:var(--gold)' : ''}"></i>`).join('')}</span><button class="ib" data-run aria-label="${M.run ? 'Pausa' : 'Avvia timer'}"><b>${M.run ? 'II' : '▶'}</b></button><button class="ib" data-undo aria-label="Annulla">↶</button><button class="ib" data-reset aria-label="Nuova partita">↻</button></div>
     <div class="ply${M.a >= M.win ? ' win' : ''}" style="--pc:#1c2f58"><button data-p="a" data-d="-1" aria-label="Meno">−</button><button data-p="a" data-d="1" aria-label="Più">+</button><div class="sc"><b>${M.a}</b><span>Tu · ${M.a >= M.win ? 'Vittoria' : `${M.win - M.a} alla vittoria`}</span></div></div>`;
  };
  const persist = () => LS.set('riftbinder.match', M);
  const close = (fromHistory) => { clearInterval(tick); persist(); el.remove(); const i = overlays.indexOf(close); if (i >= 0) overlays.splice(i, 1); /* nessuna voce di cronologia: l'app installata non ha il tasto indietro del browser */ };
  el.onclick = async e => {
    const p = e.target.closest('[data-p]');
    if (p) { undo.push({ a: M.a, b: M.b }); const k = p.dataset.p, was = M[k]; M[k] = clamp(M[k] + +p.dataset.d, 0, 99); if (was < M.win && M[k] >= M.win) { M['g' + k] = Math.min(2, M['g' + k] + 1); try { navigator.vibrate && navigator.vibrate([40, 60, 40]); } catch (err) {} } persist(); draw(); return; }
    if (e.target.closest('[data-x]')) { close(); return; }
    if (e.target.closest('[data-run]')) { if (M.run) { M.left = left(); M.run = false; } else { M.t0 = Date.now(); M.run = true; } persist(); draw(); return; }
    if (e.target.closest('[data-undo]')) { const u = undo.pop(); if (u) { M.a = u.a; M.b = u.b; persist(); draw(); } return; }
    if (e.target.closest('[data-reset]')) {
      const full = M.ga >= 2 || M.gb >= 2;
      M.a = 0; M.b = 0; if (full) { M.ga = 0; M.gb = 0; M.left = M.len; M.run = false; }
      persist(); draw(); toast(full ? 'Nuovo incontro: timer azzerato' : 'Nuova partita: i giochi vinti restano');
    }
  };
  document.body.appendChild(el); draw();
  overlays.push(close);
  tick = setInterval(() => { const t = $('#mT', el); if (t) t.textContent = fmt(left()); if (M.run && left() <= 0) { M.run = false; M.left = 0; persist(); draw(); toast('Tempo del round finito'); } }, 500);
  try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => {}); } catch (e) {}
}

/* ---------- proxy ---------- */
function openProxyPick() {
  const sh = sheets.open(`<div class="list">${S.decks.map(d => `<button class="li" data-d="${esc(d.id)}"><span class="th">${legendOf(d) ? imgTag(legendOf(d), 120) : ''}</span><span class="tx"><b>${esc(d.name)}</b><small>${deckEntries(fixDeck(d)).reduce((a, x) => a + x[1], 0)} carte</small></span>${ICON.chev}</button>`).join('')}<button class="li" data-w><span class="ic">${ICON.heart}</span><span class="tx"><b>Carte mancanti della wishlist</b></span>${ICON.chev}</button></div>`, { title: 'Cosa vuoi stampare?' });
  sh.body.onclick = e => {
    const d = e.target.closest('[data-d]'); if (d) { sheets.close(); const dk = deckById(d.dataset.d); printProxies(deckEntries(dk).flatMap(([k, q]) => Array(q).fill(k))); return; }
    if (e.target.closest('[data-w]')) { sheets.close(); printProxies(wishKeys().flatMap(k => Array(wishMissing(k)).fill(k))); }
  };
}

/* ---------- profilo pubblico (link con la collezione dentro) ---------- */
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const ub64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function packProfile() {
  const c = Object.keys(S.col).filter(k => BY[k] && owned(k)).map(k => [k, S.col[k].n || 0, S.col[k].f || 0]);
  const json = JSON.stringify({ v: 1, n: S.settings.name || '', c });
  if (window.CompressionStream) {
    const s = new Blob([json]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    return 'z' + b64u(await new Response(s).arrayBuffer());
  }
  return 'j' + b64u(new TextEncoder().encode(json));
}
async function unpackProfile(p) {
  const bytes = ub64u(p.slice(1));
  if (p[0] === 'z') { const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')); return JSON.parse(await new Response(s).text()); }
  return JSON.parse(new TextDecoder().decode(bytes));
}
function openProfile() {
  const sh = sheets.open(`<p class="mut" style="margin:0 0 12px">Crea un link con la tua collezione dentro: chi lo apre vede carte, set e valore, ma non può modificare nulla. Il link non si aggiorna da solo: rigeneralo quando vuoi.</p>
   <label class="l">Nome da mostrare<input class="f" id="prN" value="${esc(S.settings.name)}" placeholder="es. Marco · Riftbound Milano" maxlength="40"></label>
   <button class="btn pri w" style="margin-top:12px" data-mk>Crea il link</button><p id="prOut" class="mut" style="word-break:break-all;font-size:13px"></p>`, { title: 'Profilo pubblico' });
  sh.body.onclick = async e => {
    if (!e.target.closest('[data-mk]')) return;
    S.settings.name = $('#prN', sh.body).value.trim(); save();
    const url = location.origin + location.pathname + '#p=' + await packProfile();
    $('#prOut', sh.body).textContent = `${Math.round(url.length / 1024 * 10) / 10} KB · ${url.slice(0, 80)}…`;
    if (navigator.share) navigator.share({ title: 'La mia collezione Riftbound', url }).catch(() => copyText(url)); else copyText(url);
  };
}
async function showPublic(p) {
  let d;
  try { d = await unpackProfile(p); } catch (e) { toast('Link del profilo non valido'); return; }
  const own = {}; (d.c || []).forEach(([k, n, f]) => { if (BY[k]) own[k] = (n || 0) + (f || 0); });
  const ks = Object.keys(own);
  const val = ks.reduce((a, k) => a + own[k] * marketOf(k), 0);
  nav.push(el => {
    el.innerHTML = navBar('') + `<div class="pub">Stai guardando la collezione di un altro collezionista. Non cambia nulla nella tua.</div><h1 class="ptitle serif" style="color:var(--gold2)">${esc(d.n || 'Collezione Riftbound')}</h1>
      <p class="psub">${int(ks.reduce((a, k) => a + own[k], 0))} copie · ${int(ks.length)} carte diverse · ${money(val)}</p>
      <div class="setrows">${SETS.slice().reverse().map(s => { const base = CARDS.filter(c => c.s === s.id && c.v === 'base'), h = base.filter(c => own[c.k]).length, pc = base.length ? h / base.length * 100 : 0; return `<div class="setrow" style="--sc:${s.c}"><span class="sbadge">${esc(s.id)}</span><span><h3>${esc(s.name)}</h3><span class="sm">${h}/${base.length}</span><span class="meter"><i style="width:${pc}%"></i></span></span><span class="pc">${Math.floor(pc)}%</span></div>`; }).join('')}</div>
      <div class="sec"><h2>Carte</h2></div><div id="pbG"></div>`;
    mountGrid($('#pbG', el), ks.map(k => BY[k]).sort((a, b) => marketOf(b.k) - marketOf(a.k)), { plain: true, noDbl: true, onTap: k => openCard(k) });
    $$('.tile', el).forEach(t => { const b = t.querySelector('.q'); const q = own[t.dataset.k]; if (b) b.textContent = q; else t.querySelector('.im').insertAdjacentHTML('beforeend', `<span class="q">${q}</span>`); });
  });
}

/* ---------- backup e CSV ---------- */
function openBackup() {
  const sh = sheets.open(`<p class="mut" style="margin:0 0 12px">La collezione è salvata solo su questo dispositivo. Esporta un backup per spostarla su un altro telefono o sul PC, oppure per tenerla al sicuro.</p>
   <div class="list">
    <button class="li" data-b="json"><span class="ic">${ICON.share}</span><span class="tx"><b>Esporta backup completo</b><small>File .json con collezione, mazzi, raccoglitori, avvisi</small></span></button>
    <label class="li"><span class="ic">${ICON.folder}</span><span class="tx"><b>Importa backup</b><small>Anche quello della versione precedente di Riftbinder</small></span><input type="file" accept=".json,application/json" data-in="json" hidden></label>
    <button class="li" data-b="csv"><span class="ic">${ICON.grid}</span><span class="tx"><b>Esporta CSV</b><small>Colonne compatibili con TCGplayer e fogli di calcolo</small></span></button>
    <label class="li"><span class="ic">${ICON.plus}</span><span class="tx"><b>Importa CSV</b><small>Da TCGplayer, Cardmarket o un foglio: aggiunge le copie</small></span><input type="file" accept=".csv,text/csv,text/plain" data-in="csv" hidden></label>
    <button class="li" data-b="paste"><span class="ic">${ICON.edit}</span><span class="tx"><b>Incolla backup come testo</b><small>Se il file non si apre</small></span></button>
    <button class="li" data-b="reset"><span class="ic">${ICON.trash}</span><span class="tx"><b style="color:var(--down)">Svuota collezione</b></span></button>
   </div><p id="bkM" style="font-weight:600"></p>`, { title: 'Backup e CSV' });
  const msg = t => { $('#bkM', sh.body).textContent = t; };
  sh.body.onclick = async e => {
    const b = e.target.closest('[data-b]'); if (!b) return;
    const a = b.dataset.b;
    if (a === 'json') shareOrDownload(`riftbinder-backup-${todayStr()}.json`, JSON.stringify({ app: 'riftbinder', version: 2, saved: new Date().toISOString(), ...S }), 'application/json');
    if (a === 'csv') shareOrDownload(`riftbinder-collezione-${todayStr()}.csv`, toCSV(), 'text/csv');
    if (a === 'paste') { const s2 = sheets.open(`<textarea class="f" id="pT" rows="10" placeholder="Incolla qui il backup"></textarea><button class="btn pri w" style="margin-top:10px" data-ok>Importa</button>`, { title: 'Incolla backup' }); s2.body.querySelector('[data-ok]').onclick = () => { const r = loadBackup($('#pT', s2.body).value); sheets.close(); msg(r); }; }
    if (a === 'reset' && await ask('Svuotare la collezione?', 'Tutte le copie verranno tolte da questo dispositivo. Mazzi e raccoglitori restano.', 'Svuota', true)) { S.col = {}; save(); bus.emit('col'); msg('Collezione svuotata.'); }
  };
  sh.body.onchange = e => {
    const inp = e.target.closest('[data-in]'); if (!inp) return; const f = inp.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => { msg(inp.dataset.in === 'csv' ? fromCSV(String(r.result)) : loadBackup(String(r.result))); inp.value = ''; };
    r.readAsText(f);
  };
}
function loadBackup(txt) {
  try {
    const d = JSON.parse(txt);
    if (!d || typeof d.col !== 'object') throw 0;
    S = { col: d.col, decks: d.decks || [], lists: d.lists || [], alerts: d.alerts || [], sealed: d.sealed || {}, vhist: d.vhist || S.vhist, scans: d.scans || [], settings: d.settings || S.settings };
    normState(); S.decks.forEach(fixDeck); saveNow(); bus.emit('col'); nav.refresh();
    const miss = Object.keys(S.col).filter(k => !BY[k]).length;
    return `Importate ${int(Object.keys(S.col).length)} carte e ${S.decks.length} mazzi.${miss ? ` ${miss} codici non trovati nel catalogo attuale.` : ''}`;
  } catch (e) { return 'File non valido: serve un backup di Riftbinder.'; }
}
const csvCell = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
function toCSV() {
  const rows = [['Quantity', 'Name', 'Set', 'Set Code', 'Card Number', 'Printing', 'Condition', 'Language', 'Rarity', 'Product ID', 'Price EUR']];
  Object.keys(S.col).forEach(k => {
    const c = BY[k], r = S.col[k]; if (!c) return;
    [['n', 'Normal', false], ['f', 'Foil', true]].forEach(([f, lab, fo]) => { if (r[f]) rows.push([r[f], c.bn, SETBY[c.s].name, c.s, c.no, lab, r.c || 'NM', r.l || 'EN', c.r, c.tp, unitPrice(k, fo).toFixed(2)]); });
  });
  return rows.map(r => r.map(csvCell).join(',')).join('\n');
}
function parseCSV(t) {
  const rows = []; let row = [], cell = '', q = false;
  const sep = (t.split('\n')[0].match(/;/g) || []).length > (t.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true; else if (ch === sep) { row.push(cell); cell = ''; } else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (ch !== '\r') cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim()));
}
function fromCSV(t) {
  const rows = parseCSV(t); if (rows.length < 2) return 'CSV vuoto.';
  const h = rows[0].map(x => x.trim().toLowerCase());
  const col = re => h.findIndex(x => re.test(x));
  const iQ = col(/^(quantity|qty|count|quantit|add to quantity|amount)/), iP = col(/product ?id|tcgplayer/), iN = col(/^(name|product name|card name|nome)/), iS = col(/set code|^set$|expansion code/), iNo = col(/number|numero|collector/), iF = col(/printing|foil|finish/);
  if (iN < 0 && iP < 0) return 'Non trovo le colonne Nome o Product ID.';
  let ok = 0, ko = 0;
  rows.slice(1).forEach(r => {
    const q = iQ >= 0 ? parseInt(r[iQ], 10) || 0 : 1; if (!q) return;
    let c = iP >= 0 && BYTP[String(r[iP]).trim()];
    if (!c && iS >= 0 && iNo >= 0) { const s = closestSet(String(r[iS]).trim().slice(0, 3)), n = parseInt(r[iNo], 10); c = s && CARDS.find(x => x.s === s && x.no === n && (x.v === 'base' || x.v === 'rune')); }
    if (!c && iN >= 0) c = findByName(String(r[iN]));
    if (!c) { ko++; return; }
    const foil = iF >= 0 && /foil|holo|yes|true|1/i.test(r[iF]);
    addCopies(c.k, q, foil); ok += q;
  });
  return `Aggiunte ${int(ok)} copie${ko ? `, ${ko} righe non riconosciute` : ''}.`;
}

/* ---------- impostazioni ---------- */
function openSettings() {
  const st = S.settings;
  const seg = (key, opts) => `<div class="seg" data-key="${key}">${opts.map(([v, l]) => `<button data-v="${v}" aria-pressed="${String(st[key]) === String(v)}">${l}</button>`).join('')}</div>`;
  const sh = sheets.open(`
   <div class="fgroup"><h3>Valuta</h3>${seg('cur', [['EUR', 'Euro €'], ['USD', 'Dollaro $']])}</div>
   <div class="fgroup"><h3>Mercato di riferimento</h3>${seg('src', [['cm', 'Cardmarket'], ['tcg', 'TCGplayer']])}</div>
   <div class="fgroup"><h3>Prezzo da mostrare</h3>${seg('kind', [['market', 'Mercato / trend'], ['low', 'Minimo in vendita']])}</div>
   <div class="fgroup"><h3>Carte per riga</h3>${seg('cols', [[2, '2'], [3, '3'], [4, '4'], [5, '5']])}</div>
   <div class="fgroup"><h3>Collezionatore: copie da tenere per nome</h3><div class="own">${Object.keys(KEEP_DEF).map(t => `<div class="orow"><div><b>${KEEP_IT[t]}</b></div><span class="step"><button data-keep="${t}" data-d="-1" aria-label="Meno">−</button><output>${keepLimits()[t]}</output><button data-keep="${t}" data-d="1" aria-label="Più">+</button></span></div>`).join('')}</div><p class="mut" style="font-size:13px">Le copie oltre il limite vanno nel raccoglitore “Da vendere”.</p></div>
   <p class="mut" style="font-size:13px">Se una carta non ha il prezzo sul mercato scelto, Riftbinder usa l'altro, convertito al cambio del giorno (1 $ = ${(PR.usdEur || 0.92).toLocaleString('it-IT', { maximumFractionDigits: 3 })} €).</p>`, { title: 'Impostazioni', onClose: () => nav.refresh() });
  sh.body.onclick = e => {
    const kp = e.target.closest('[data-keep]');
    if (kp) { const t = kp.dataset.keep, v = Math.min(99, Math.max(0, keepLimits()[t] + +kp.dataset.d)); st.keep = { ...(st.keep || {}), [t]: v }; SELL = null; save(); kp.parentNode.querySelector('output').textContent = v; return; }
    const b = e.target.closest('[data-key] [data-v]'); if (!b) return;
    const key = b.closest('[data-key]').dataset.key; st[key] = key === 'cols' ? +b.dataset.v : b.dataset.v; save();
    $$('[data-v]', b.parentNode).forEach(x => x.setAttribute('aria-pressed', x === b));
    checkAlerts();
  };
}
function openData() {
  const from = { repo: 'il tuo sito (aggiornati ogni notte)', riftcodex: 'galleria Riot e Riftcodex, scaricati da questo telefono', cache: 'copia salvata sul telefono' }[CAT.from] || '–';
  const sh = sheets.open(`<dl class="kv"><dt>Carte</dt><dd>${int(CARDS.length)} in ${SETS.length} set</dd><dt>Fonte carte</dt><dd>${esc(from)}</dd><dt>Catalogo del</dt><dd>${fmtDate(CAT.updated) || '–'}</dd><dt>Prezzi</dt><dd>${hasPrices() ? `${int(Object.keys(PR.cards).length)} carte, del ${fmtDate(PR.updated)}` : 'non attivi'}</dd><dt>Cardmarket</dt><dd>${PR.cmOk ? 'collegato' : 'non disponibile'}</dd><dt>Cambio USD→EUR</dt><dd class="num">${(PR.usdEur || 0.92).toLocaleString('it-IT', { maximumFractionDigits: 4 })}</dd></dl>
   ${hasPrices() ? '' : `<div class="pub">I prezzi automatici, il loro storico e i sigillati arrivano da un piccolo aggiornamento notturno che gira su GitHub insieme all'app. Le istruzioni sono nel file LEGGIMI.txt, passo per passo. Intanto puoi scrivere i prezzi a mano nella scheda di ogni carta.</div>`}
   <button class="btn pri w" data-up>Aggiorna adesso</button><p id="upM" class="mut"></p>`, { title: 'Dati e aggiornamenti' });
  sh.body.querySelector('[data-up]').onclick = async () => {
    const m = $('#upM', sh.body); m.textContent = 'Aggiorno…';
    try {
      if (CAT.from !== 'repo') { const j = await fetchRiftcodex((d, n) => { m.textContent = `Scarico le carte: passo ${d} di ${n}…`; }); LS.set('riftbinder.cards', j); applyCatalog(j, 'riftcodex'); }
      else await loadCatalog();
      await loadPrices(); HIST = {}; checkAlerts(); snapshotValue();
      m.textContent = `Fatto: ${int(CARDS.length)} carte${hasPrices() ? ', prezzi del ' + fmtDate(PR.updated) : ''}.`;
      nav.refresh();
    } catch (e) { m.textContent = 'Aggiornamento non riuscito: controlla la connessione.'; }
  };
}

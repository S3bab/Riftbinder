'use strict';
/* Riftbinder — carte: catalogo, filtri, griglia, pagina set, scheda carta */

const DEF_F = () => ({ q: '', set: '', sort: 'num', dir: 1, show: 'all', dom: [], type: [], rar: [], ver: [], cost: [], artist: '', tag: '' });
let F = DEF_F();

function filterCards(f, base = CARDS) {
  const q = norm(f.q), qs = q ? q.split(' ') : [], tag = norm(f.tag);
  let l = base.filter(c => {
    if (f.set && c.s !== f.set) return false;
    if (f.dom.length) { const d = c.d && c.d.length ? c.d : ['Colorless']; if (!f.dom.some(x => d.includes(x))) return false; }
    if (f.type.length && !f.type.includes(c.ty)) return false;
    if (f.rar.length && !f.rar.includes(c.r)) return false;
    if (f.ver.length && !f.ver.includes(c.v)) return false;
    if (f.cost.length) { const e = c.e == null ? -1 : Math.min(c.e, 7); if (!f.cost.includes(e)) return false; }
    if (f.artist && c.a !== f.artist) return false;
    if (tag && !(c.tg || []).some(t => norm(t) === tag) && !norm(c.tx).includes(tag)) return false;
    if (f.show !== 'all') {
      const o = owned(c.k), r = S.col[c.k];
      if (f.show === 'own' && !o) return false;
      if (f.show === 'miss' && o) return false;
      if (f.show === 'foil' && !(r && r.f)) return false;
      if (f.show === 'wish' && !(r && r.w)) return false;
    }
    if (qs.length) { const hay = c.nn + ' ' + c.k.toLowerCase().replace('-', ' ') + ' ' + c.s.toLowerCase() + ' ' + c.no; if (!qs.every(w => hay.includes(w))) return false; }
    return true;
  });
  const d = f.dir || 1, byIx = (a, b) => a.ix - b.ix;
  const cmp = {
    num: (a, b) => (f.set ? 0 : (SETBY[b.s].i - SETBY[a.s].i)) || byIx(a, b),
    name: (a, b) => a.bn.localeCompare(b.bn) || byIx(a, b),
    price: (a, b) => (marketOf(a.k) - marketOf(b.k)) || byIx(a, b),
    cost: (a, b) => ((a.e ?? 99) - (b.e ?? 99)) || byIx(a, b),
    qty: (a, b) => (owned(a.k) - owned(b.k)) || byIx(a, b),
    rar: (a, b) => ((RAR_ORD.indexOf(a.r) + 99) % 99 - (RAR_ORD.indexOf(b.r) + 99) % 99) || byIx(a, b)
  }[f.sort] || byIx;
  l.sort((a, b) => cmp(a, b) * d);
  return l;
}
const activeFilters = f => f.dom.length + f.type.length + f.rar.length + f.ver.length + f.cost.length + (f.artist ? 1 : 0) + (f.tag ? 1 : 0) + (f.show !== 'all' ? 1 : 0);

/* ---------- tessera carta ---------- */
function tileHTML(c, o = {}) {
  const r = S.col[c.k], n = r ? r.n || 0 : 0, fo = r ? r.f || 0 : 0, tot = n + fo;
  let badge = '';
  if (o.deck) { const q = deckQty(o.deck, c.k); if (q) badge = `<span class="q">${q}</span>`; }
  else if (tot && !o.plain) badge = `<span class="q${fo && !n ? ' fo' : ''}">${tot}</span>`;
  const vb = VAR_SH[c.v] ? `<span class="vb">${VAR_SH[c.v]}</span>` : '';
  const wm = r && r.w && !o.deck && !o.plain ? '<span class="wm">WISH</span>' : '';
  const pr = marketOf(c.k);
  const meta = o.noMeta ? '' : `<div class="meta"><span class="num">${esc(codeOf(c))}</span><b class="num">${pr ? money(pr) : ''}</b></div>`;
  const step = o.collect ? `<div class="st"><button data-dec="${esc(c.k)}" aria-label="Togli una copia">−</button><output>${o.deck ? deckQty(o.deck, c.k) : tot}</output><button data-inc="${esc(c.k)}" aria-label="Aggiungi una copia">+</button></div>` : '';
  const miss = o.dimMissing && !tot ? ' miss' : '';
  return `<div class="tile${miss}" data-k="${esc(c.k)}"><button class="im" data-open="${esc(c.k)}" style="--sc:${SETBY[c.s].c}" aria-label="${esc(c.bn)}"><span class="ph">${esc(c.bn)}<small>${esc(c.k)}</small></span>${imgTag(c, 300)}${badge}${vb}${wm}</button>${meta}${step}</div>`;
}

/* griglia a blocchi: disegna 60 carte e poi le successive mentre si scorre */
function mountGrid(box, list, o = {}) {
  const per = 60; let shown = 0, io, gk;
  box.innerHTML = '';
  const mk = () => { const g = document.createElement('div'); g.className = 'grid'; g.style.setProperty('--cols', o.cols || S.settings.cols || 3); g._o = o; return g; };
  let grid = mk();
  box.appendChild(grid);
  const sent = document.createElement('div'); sent.className = 'sentinel'; box.appendChild(sent);
  /* con o.group (carta → chiave del gruppo) e o.head (chiave → HTML del titolo) la griglia è divisa in gruppi;
     la lista arriva già ordinata per gruppo, con .gk se una carta compare in più gruppi */
  const more = () => {
    const nx = list.slice(shown, shown + per);
    if (!o.group) grid.insertAdjacentHTML('beforeend', nx.map(c => tileHTML(c, o)).join(''));
    else {
      let buf = '';
      const flush = () => { if (buf) grid.insertAdjacentHTML('beforeend', buf); buf = ''; };
      for (const c of nx) {
        const g = c.gk != null ? c.gk : o.group(c);
        if (g !== gk) {
          flush(); gk = g;
          if (grid.children.length || shown) { grid = mk(); box.insertBefore(grid, sent); }
          grid.insertAdjacentHTML('beforebegin', o.head(g));
        }
        buf += tileHTML(c.c || c, o);
      }
      flush();
    }
    shown += nx.length; if (shown >= list.length) { sent.remove(); io && io.disconnect(); }
  };
  more();
  if (shown < list.length) { io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) more(); }, { rootMargin: '900px' }); io.observe(sent); }
  if (!list.length) grid.outerHTML = `<div class="empty"><b>Nessuna carta</b>${o.empty || 'Cambia la ricerca o i filtri.'}</div>`;
  /* + e − sotto la tessera, e doppio tocco = +1: restituisce di quanto è cambiata la quantità */
  const step = (k, d) => {
    const qty = () => o.deck ? deckQty(o.deck, k) : owned(k), was = qty();
    if (o.onStep) o.onStep(k, d); else if (o.deck) deckAdd(o.deck, k, d); else addCopies(k, d, false);
    if (BY[k]) box.querySelectorAll(`.tile[data-k="${CSS.escape(k)}"]`).forEach(t => { t.outerHTML = tileHTML(BY[k], o); });
    if (o.after) o.after(k);
    return qty() - was;
  };
  const plusOne = (k, ix) => {
    if (step(k, 1) <= 0) return;
    const im = box.querySelectorAll(`.tile[data-k="${CSS.escape(k)}"] .im`)[ix || 0];
    if (im) { const b = document.createElement('span'); b.className = 'plus1'; b.textContent = '+1'; b.onanimationend = () => b.remove(); im.appendChild(b); }
    try { navigator.vibrate && navigator.vibrate(15); } catch (err) {}
  };
  /* tocco singolo apre la scheda dopo 250 ms; un secondo tocco sulla stessa carta entro quel tempo aggiunge una copia */
  let tapK = null, tapT = 0;
  box.onclick = e => {
    const inc = e.target.closest('[data-inc]'), dec = e.target.closest('[data-dec]');
    if (inc || dec) { step((inc || dec).dataset.inc || (inc || dec).dataset.dec, inc ? 1 : -1); return; }
    const op = e.target.closest('[data-open]'); if (!op) return;
    const k = op.dataset.open;
    const open = () => { if (o.onTap) o.onTap(k); else openCard(k, { list: [...new Set(list.map(c => (c.c || c).k))], deck: o.deck }); };
    if (o.noDbl) { open(); return; }
    clearTimeout(tapT);
    if (tapK === k) { tapK = null; plusOne(k, [...box.querySelectorAll(`.tile[data-k="${CSS.escape(k)}"] .im`)].indexOf(op)); return; }
    tapK = k; tapT = setTimeout(() => { tapK = null; open(); }, 250);
  };
  return { update(k) { if (BY[k]) box.querySelectorAll(`.tile[data-k="${CSS.escape(k)}"]`).forEach(t => { t.outerHTML = tileHTML(BY[k], o); }); } };
}

/* ---------- vista Carte ---------- */
VIEWS.cards = () => {
  const v = $('#v-cards');
  const fc = activeFilters(F);
  v.innerHTML = `<div class="top"><h1>Carte</h1><div class="acts">
    <button class="ib" id="cCollect" aria-pressed="${!!S.settings.collect}" aria-label="Modalità raccolta">${ICON.plus}</button>
    <button class="ib" id="cFilt" aria-label="Filtri">${ICON.filter}${fc ? `<span class="badge">${fc}</span>` : ''}</button></div></div>
   <label class="search">${ICON.search}<input id="cQ" type="search" placeholder="Nome, codice (OGN 030), set" value="${esc(F.q)}" autocomplete="off" aria-label="Cerca carte"></label>
   <div class="chips" id="cSets"><button class="chip" data-set="" aria-pressed="${!F.set}">Tutti</button>${SETS.slice().reverse().map(s => `<button class="chip" data-set="${esc(s.id)}" aria-pressed="${F.set === s.id}"><i class="dd" style="background:${s.c}"></i>${esc(s.name)}</button>`).join('')}</div>
   <p class="count" id="cCnt"></p><div id="cGrid"></div>`;
  const draw = () => {
    const l = filterCards(F);
    $('#cCnt').textContent = `${pl(l.length, 'carta', 'carte')} · ${int(l.filter(c => owned(c.k)).length)} possedute`;
    mountGrid($('#cGrid'), l, { collect: S.settings.collect, dimMissing: F.show === 'all' && !!F.set });
  };
  draw();
  $('#cQ').addEventListener('input', debounce(e => { F.q = e.target.value; draw(); }, 180));
  $('#cSets').onclick = e => { const b = e.target.closest('[data-set]'); if (!b) return; F.set = b.dataset.set; $$('#cSets .chip').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); };
  $('#cFilt').onclick = () => openFilters(F, () => VIEWS.cards());
  $('#cCollect').onclick = () => { S.settings.collect = !S.settings.collect; save(); VIEWS.cards(); toast(S.settings.collect ? 'Modalità raccolta: usa + e − sotto le carte' : 'Modalità raccolta spenta'); };
};

/* ---------- filtri ---------- */
function openFilters(f, done, o = {}) {
  const uniq = (fn) => [...new Set(CARDS.map(fn).filter(Boolean))];
  const types = TYPE_ORDER.filter(t => CARDS.some(c => c.ty === t));
  const rars = uniq(c => c.r).sort((a, b) => ((RAR_ORD.indexOf(a) + 99) % 99) - ((RAR_ORD.indexOf(b) + 99) % 99));
  const vers = Object.keys(VAR_IT).filter(v => CARDS.some(c => c.v === v));
  const artists = uniq(c => c.a).sort((a, b) => a.localeCompare(b));
  const chip = (g, val, label, on, dot) => `<button class="chip" data-g="${g}" data-v="${esc(val)}" aria-pressed="${on}">${dot ? `<i class="dd" style="background:${dot}"></i>` : ''}${esc(label)}</button>`;
  const html = `
   <div class="fgroup"><h3>Ordina per</h3><div class="wrap">${[['num', 'Numero'], ['name', 'Nome'], ['price', 'Prezzo'], ['cost', 'Costo'], ['qty', 'Copie'], ['rar', 'Rarità']].map(([v, l]) => chip('sort', v, l, f.sort === v)).join('')}</div></div>
   <div class="fgroup"><h3>Direzione</h3><div class="seg" data-seg="dir"><button data-v="1" aria-pressed="${f.dir === 1}">Crescente</button><button data-v="-1" aria-pressed="${f.dir === -1}">Decrescente</button></div></div>
   ${o.noShow ? '' : `<div class="fgroup"><h3>Mostra</h3><div class="wrap">${[['all', 'Tutte'], ['own', 'Possedute'], ['miss', 'Mancanti'], ['foil', 'Foil'], ['wish', 'Wishlist']].map(([v, l]) => chip('show', v, l, f.show === v)).join('')}</div></div>`}
   <div class="fgroup"><h3>Dominio</h3><div class="wrap">${[...DOMS, 'Colorless'].map(d => chip('dom', d, d, f.dom.includes(d), DCOL[d])).join('')}</div></div>
   <div class="fgroup"><h3>Tipo</h3><div class="wrap">${types.map(t => chip('type', t, TYPE_IT[t] || t, f.type.includes(t))).join('')}</div></div>
   <div class="fgroup"><h3>Costo energia</h3><div class="wrap">${[0, 1, 2, 3, 4, 5, 6, 7].map(e => chip('cost', e, e === 7 ? '7+' : String(e), f.cost.includes(e))).join('')}</div></div>
   <div class="fgroup"><h3>Rarità</h3><div class="wrap">${rars.map(r => chip('rar', r, r, f.rar.includes(r))).join('')}</div></div>
   <div class="fgroup"><h3>Versione</h3><div class="wrap">${vers.map(v => chip('ver', v, VAR_IT[v], f.ver.includes(v))).join('')}</div></div>
   <div class="fgroup"><h3>Tag o parola chiave</h3><input class="f" id="fTag" placeholder="es. Noxus, Yordle, Deflect" value="${esc(f.tag)}"></div>
   <div class="fgroup"><h3>Artista</h3><select class="f" id="fArt"><option value="">Tutti gli artisti</option>${artists.map(a => `<option ${a === f.artist ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select></div>
   <div class="row2"><button class="btn ghost" id="fReset">Azzera</button><button class="btn pri" id="fOk">Mostra risultati</button></div>`;
  const sh = sheets.open(html, { title: 'Filtri', onClose: done });
  const b = sh.body;
  b.addEventListener('click', e => {
    const c = e.target.closest('[data-g]'); if (c) {
      const g = c.dataset.g, raw = c.dataset.v, val = g === 'cost' ? +raw : raw;
      if (g === 'sort' || g === 'show') { f[g] = val; $$(`[data-g="${g}"]`, b).forEach(x => x.setAttribute('aria-pressed', x === c)); }
      else { const i = f[g].indexOf(val); if (i >= 0) f[g].splice(i, 1); else f[g].push(val); c.setAttribute('aria-pressed', i < 0); }
      return;
    }
    const s = e.target.closest('[data-seg] button'); if (s) { f.dir = +s.dataset.v; $$('[data-seg] button', b).forEach(x => x.setAttribute('aria-pressed', x === s)); }
  });
  $('#fTag', b).oninput = e => { f.tag = e.target.value.trim(); };
  $('#fArt', b).onchange = e => { f.artist = e.target.value; };
  $('#fReset', b).onclick = () => { const keep = { q: f.q, set: f.set }; Object.assign(f, DEF_F(), keep); sheets.close(); };
  $('#fOk', b).onclick = () => sheets.close();
}

/* ---------- pagina di un set ---------- */
function openSet(id) {
  const s = SETBY[id]; if (!s) return;
  const f = { ...DEF_F(), set: id };
  let master = false;
  nav.push((el, pg) => {
    const all = CARDS.filter(c => c.s === id), base = all.filter(c => c.v === 'base');
    const pool = master ? all : base, have = pool.filter(c => owned(c.k)).length;
    const val = all.reduce((a, c) => a + valOf(c.k), 0), full = all.reduce((a, c) => a + marketOf(c.k), 0);
    const l = filterCards(f, master ? all : (f.ver.length ? all : base));
    el.innerHTML = navBar('', `<button class="ib" data-f aria-label="Filtri">${ICON.filter}${activeFilters(f) ? `<span class="badge">${activeFilters(f)}</span>` : ''}</button>`) +
      `<h1 class="ptitle serif" style="color:var(--gold2)">${esc(s.name)}</h1>
      <p class="psub"><b class="num" style="color:var(--ink)">${have}/${pool.length}</b> · ${int(pool.length - have)} mancanti · ${money(val)} posseduti · set completo ${money(full, { round: 1 })}</p>
      <div class="meter" style="--sc:${s.c};margin:-6px 0 14px"><i style="width:${pool.length ? have / pool.length * 100 : 0}%"></i></div>
      <div class="seg" style="margin-bottom:12px"><button data-m="0" aria-pressed="${!master}">Set base (${base.length})</button><button data-m="1" aria-pressed="${master}">Master set (${all.length})</button></div>
      <div class="chips"><button class="chip" data-sh="all" aria-pressed="${f.show === 'all'}">Tutte</button><button class="chip" data-sh="miss" aria-pressed="${f.show === 'miss'}">Mancanti</button><button class="chip" data-sh="own" aria-pressed="${f.show === 'own'}">Possedute</button></div>
      <div id="sGrid"></div>`;
    mountGrid($('#sGrid', el), l, { collect: S.settings.collect, dimMissing: true });
    el.onclick = e => {
      const m = e.target.closest('[data-m]'); if (m) { master = m.dataset.m === '1'; pg.render(); return; }
      const sh = e.target.closest('[data-sh]'); if (sh) { f.show = sh.dataset.sh; pg.render(); return; }
      if (e.target.closest('[data-f]')) openFilters(f, () => pg.render(), {});
    };
  });
}

/* ---------- tutte le carte di tutti i set, divise per colore o per numero ---------- */
/* parte numerica del codice senza lettere finali: OGN-030a → 030, VEN-R01a → R01, UNL-229* → 229 */
const numKey = c => (c.k.slice(c.s.length + 1).split('-')[0] || String(c.no).padStart(3, '0')).replace(/~\d+$/, '').replace(/[a-z*]+$/, '');
const NUM_PRE = { '': 0, R: 1, SP: 2, T: 3 }, NUM_IT = { R: 'Rune', SP: 'Speciali', T: 'Token' };
const numOrd = g => { const m = /^([A-Z]*)(\d+)$/.exec(g) || ['', 'Z', '0']; return (NUM_PRE[m[1]] ?? 4) * 10000 + +m[2]; };
function openAllCards() {
  const f = DEF_F();
  nav.push((el, pg) => {
    const by = S.settings.allBy === 'num' ? 'num' : 'dom';
    const all = CARDS;
    /* una voce per gruppo: le bicolori compaiono in entrambi i colori */
    const doms = c => c.d && c.d.length ? c.d : ['Colorless'];
    const ord = [...DOMS, 'Colorless'];
    const gOrd = g => by === 'dom' ? ord.indexOf(g) : numOrd(g);
    const items = [];
    filterCards(f, all).forEach(c => { if (by === 'dom') doms(c).forEach(d => items.push({ c, gk: d })); else items.push({ c, gk: numKey(c) }); });
    items.sort((a, b) => gOrd(a.gk) - gOrd(b.gk));
    /* conteggi di ogni gruppo su tutte le carte, non solo su quelle filtrate */
    const groups = {};
    all.forEach(c => (by === 'dom' ? doms(c) : [numKey(c)]).forEach(g => { (groups[g] = groups[g] || []).push(c.k); }));
    const gStat = g => { const l = groups[g] || []; return `${l.filter(k => owned(k)).length}/${l.length}`; };
    const label = g => {
      if (by === 'dom') return `<i class="dd" style="background:${DCOL[g] || '#888'}"></i>${esc(g === 'Colorless' ? 'Incolore' : g)}`;
      const m = /^([A-Z]+)(\d+)$/.exec(g);
      return m ? `${esc(NUM_IT[m[1]] || m[1])} · ${esc(m[1] + m[2])}` : `N. ${esc(g)}`;
    };
    const head = g => `<div class="gsec" data-gk="${esc(g)}"><h3>${label(g)}</h3><span class="num">${gStat(g)}</span></div>`;
    el.innerHTML = navBar('', `<button class="ib" data-f aria-label="Filtri">${ICON.filter}${activeFilters(f) ? `<span class="badge">${activeFilters(f)}</span>` : ''}</button>`) +
      `<h1 class="ptitle serif" style="color:var(--gold2)">Tutte le carte</h1>
      <p class="psub" id="aSub"></p>
      <div class="meter" style="--sc:var(--gold);margin:-6px 0 14px"><i id="aBar"></i></div>
      <div class="seg" style="margin-bottom:12px"><button data-by="dom" aria-pressed="${by === 'dom'}">Per colore</button><button data-by="num" aria-pressed="${by === 'num'}">Per numero</button></div>
      <div class="chips"><button class="chip" data-sh="all" aria-pressed="${f.show === 'all'}">Tutte</button><button class="chip" data-sh="miss" aria-pressed="${f.show === 'miss'}">Mancanti</button><button class="chip" data-sh="own" aria-pressed="${f.show === 'own'}">Possedute</button></div>
      <p class="count">${pl(new Set(items.map(x => x.c.k)).size, 'carta', 'carte')} in ${pl(new Set(items.map(x => x.gk)).size, 'gruppo', 'gruppi')}${by === 'dom' ? ' · le bicolori sono in entrambi i colori' : ''}</p>
      <div id="aGrid"></div>`;
    /* conteggi aggiornati sul posto, senza ridisegnare la griglia */
    const counts = () => {
      const h = all.filter(c => owned(c.k)).length, v = all.reduce((a, c) => a + valOf(c.k), 0);
      $('#aSub', el).innerHTML = `<b class="num" style="color:var(--ink)">${h}/${all.length}</b> · ${int(all.length - h)} mancanti · ${money(v)} posseduti · ${SETS.length} set`;
      $('#aBar', el).style.width = (all.length ? h / all.length * 100 : 0) + '%';
    };
    counts();
    mountGrid($('#aGrid', el), items, { collect: S.settings.collect, dimMissing: true, group: x => x.gk, head });
    pg.counts = () => {
      counts();
      $$('.gsec', el).forEach(h => { $('.num', h).textContent = gStat(h.dataset.gk); });
    };
    if (!pg.sub) { pg.sub = true; pg.off.push(bus.on('col', () => { if (pg.el.isConnected && pg.counts) pg.counts(); })); }
    el.onclick = e => {
      const b = e.target.closest('[data-by]'); if (b) { S.settings.allBy = b.dataset.by; save(); pg.render(); el.scrollTop = 0; return; }
      const sh = e.target.closest('[data-sh]'); if (sh) { f.show = sh.dataset.sh; pg.render(); return; }
      if (e.target.closest('[data-f]')) openFilters(f, () => pg.render(), {});
    };
  });
}

/* ---------- scheda carta ---------- */
/* righe "Da vendere" nella scheda: quante copie di questa versione vanno vendute, modificabili a mano */
function sellRows(k, r) {
  if (!owned(k)) return '';
  const s = sellOf(k), kp = keepOf(k), man = isManualSell(k), c = BY[k];
  const head = `<div class="orow"><div><b>Da vendere</b><small>${man ? 'scelto a mano' : `automatico · ne tieni ${keepLimits()[keepKind(c)]} per nome`} · nel Collezionatore ${kp.n + kp.f}</small></div>${man ? '<button class="mini" data-sauto>Automatico</button>' : ''}</div>`;
  return head + [['n', 'Normale', r.n || 0, s.n], ['f', 'Foil', r.f || 0, s.f]].filter(x => x[2]).map(([q, lab, have, v]) =>
    `<div class="orow"><div><b>${lab} da vendere</b><small>${v} su ${have}</small></div><span class="step"><button data-sq="${q}" data-d="-1" aria-label="Una ${lab.toLowerCase()} in meno da vendere"${v ? '' : ' disabled'}>−</button><output>${v}</output><button data-sq="${q}" data-d="1" aria-label="Una ${lab.toLowerCase()} in più da vendere"${v < have ? '' : ' disabled'}>+</button></span></div>`).join('');
}
let HIST = {};
async function loadHist(set) {
  if (HIST[set]) return HIST[set];
  try { HIST[set] = await fetchJSON('data/h/' + set + '.json', { cache: 'no-cache' }); } catch (e) { HIST[set] = { dates: [], s: {} }; }
  return HIST[set];
}

function openCard(k, ctx = {}) {
  let c = BY[k]; if (!c) return;
  let foilView = false, range = 30;
  const sh = sheets.open('', { full: true });
  const draw = () => {
    c = BY[k];
    const r = rec(k), a = autoPrice(k, foilView), lo = lowPrice(k, foilView), ch = chg7(k);
    const vers = CARDS.filter(x => x.nn === c.nn && x.ty === c.ty).sort((x, y) => (SETBY[x.s].i - SETBY[y.s].i) || x.ix - y.ix);
    const deck = ctx.deck;
    const inLists = S.lists.filter(l => l.cards[k]).length;
    const alert = S.alerts.find(x => x.k === k);
    const type = TYPE_IT[c.ty] || c.ty;
    const stats = [c.e != null ? `Costo ${c.e}` : '', c.m != null ? `Potenza ${c.m}` : '', c.p != null ? `Forza ${c.p}` : ''].filter(Boolean).join(' · ');
    sh.body.innerHTML = `
     <div class="sh-h" style="margin-bottom:0"><span class="mut num" style="font-size:14px">${esc(c.k)}</span><button class="x" data-close aria-label="Chiudi">${ICON.x}</button></div>
     <div class="cd-qty">${[['n', 'Normale', r.n || 0], ['f', 'Foil', r.f || 0]].map(([q, lab, v]) => `<div class="${v ? 'on' : ''}"><span>${lab}</span><span class="step"><button data-q="${q}" data-d="-1" aria-label="Togli ${lab.toLowerCase()}"${v ? '' : ' disabled'}>−</button><output>${v}</output><button data-q="${q}" data-d="1" aria-label="Aggiungi ${lab.toLowerCase()}">+</button></span></div>`).join('')}</div>
     <button class="cd-img${c.o === 'landscape' ? ' land' : ''}${foilView ? ' foil' : ''}" data-zoom aria-label="Ingrandisci">${imgUrl(c) ? `<img src="${esc(imgUrl(c, 744))}" alt="${esc(c.bn)}" referrerpolicy="no-referrer">` : `<span class="ph" style="position:absolute;inset:0;display:grid;place-items:center;background:linear-gradient(160deg,${SETBY[c.s].c},#0c1222);color:#fff;font-weight:700;padding:16px;text-align:center">${esc(c.bn)}</span>`}</button>
     <h2 class="cd-name">${esc(c.bn)}</h2>
     <p class="cd-sub">${domDots(c.d)} ${esc(type)}${c.r ? ' · ' + esc(c.r) : ''} · ${esc(SETBY[c.s].name)} · ${esc(codeOf(c))}${VAR_IT[c.v] && c.v !== 'base' && VAR_IT[c.v] !== c.r ? ' · ' + VAR_IT[c.v] : ''}</p>
     ${stats ? `<p class="cd-sub num">${stats}</p>` : ''}
     <div class="pricebox">
      <div class="seg" style="margin-bottom:12px"><button data-fin="0" aria-pressed="${!foilView}">Normale</button><button data-fin="1" aria-pressed="${foilView}">Foil</button></div>
      <div class="lab">${a ? `${srcName(a.src)} · ${kindName()}` : 'Prezzo'}</div>
      <div><span class="big">${a ? money(a.eur) : (r.p ? money(+r.p) : '–')}</span>${ch != null && a ? `<span class="chg ${ch >= 0 ? 'up' : 'down'}">${ch >= 0 ? '▲' : '▼'} ${pct(ch)} 7g</span>` : ''}</div>
      <div class="lo">${lo && a && S.settings.kind !== 'low' ? `Minimo ${money(lo.eur)}` : ''}${a && a.usd ? ` · ${a.usd.toLocaleString('it-IT', { style: 'currency', currency: 'USD' })} su TCGplayer` : ''}${!a ? (hasPrices() ? 'Nessun prezzo per questa versione' : 'Prezzi automatici non configurati: vedi Altro → Aggiorna dati') : ''}</div>
      <div class="fig" id="cdFig"></div>
      <div class="seg" style="margin-top:8px">${[7, 30, 90, 180].map(d => `<button data-rg="${d}" aria-pressed="${range === d}">${d}g</button>`).join('')}</div>
     </div>
     ${vers.length > 1 ? `<div class="sec" style="margin-top:6px"><h2 style="font-size:17px">Versioni (${vers.length})</h2></div><div class="vers">${vers.map(x => `<button data-ver="${esc(x.k)}" aria-current="${x.k === k}"><div class="im">${imgTag(x, 200)}</div>${esc(VAR_IT[x.v] || 'Base')}<br><span class="num">${esc(codeOf(x))}</span>${marketOf(x.k) ? `<br><b class="num" style="color:var(--ink)">${money(marketOf(x.k))}</b>` : ''}</button>`).join('')}</div>` : ''}
     ${deck ? `<div class="own" style="margin-top:12px"><div class="orow"><div><b>Nel mazzo</b><small>${esc(deck.name)}</small></div><span class="step"><button data-dq="-1">−</button><output>${deckQty(deck, k)}</output><button data-dq="1">+</button></span></div></div>` : ''}
     <div class="sec" style="margin-top:14px"><h2 style="font-size:17px">Nella collezione</h2><span class="mut num">${owned(k) ? `${pl(owned(k), 'copia', 'copie')} · ${money(valOf(k))}` : 'nessuna copia'}</span></div>
     <div class="own">
      ${sellRows(k, r)}
      <div class="orow"><div class="row2" style="width:100%;padding:8px 0">
       <label class="l">Condizione<select class="f" data-sel="c">${CONDS.map(x => `<option ${x === (r.c || 'NM') ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
       <label class="l">Lingua<select class="f" data-sel="l">${LANGS.map(x => `<option ${x === (r.l || 'EN') ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div></div>
     </div>
     <div class="qa">
      <button data-act="wish" aria-pressed="${!!r.w}">${ICON.heart}Wishlist</button>
      <button data-act="list" aria-pressed="${inLists > 0}">${ICON.folder}${inLists ? `Raccoglitori ${inLists}` : 'Raccoglitore'}</button>
      <button data-act="alert" aria-pressed="${!!alert}">${ICON.bell}Avviso</button>
      <button data-act="deck">${ICON.deck}Mazzo</button>
     </div>
     ${r.w ? `<div class="own" style="margin-bottom:12px"><div class="orow"><div><b>Copie volute</b><small>Ne hai ${owned(k)}</small></div><span class="step"><button data-wq="-1">−</button><output>${r.wq || 1}</output><button data-wq="1">+</button></span></div></div>` : ''}
     ${c.tx || c.fl ? `<div class="rules">${c.tx ? `<p>${esc(c.tx)}</p>` : ''}${c.fl ? `<p class="fl">${esc(c.fl)}</p>` : ''}</div>` : ''}
     ${(c.tg || []).length ? `<div class="wrap" style="margin:0 0 12px">${c.tg.map(t => `<button class="chip" data-tag="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}
     <dl class="kv">${c.a ? `<dt>Artista</dt><dd><a href="#" data-artist="${esc(c.a)}">${esc(c.a)}</a></dd>` : ''}<dt>Set</dt><dd>${esc(SETBY[c.s].name)} (${esc(c.s)})</dd><dt>Numero</dt><dd class="num">${esc(codeOf(c))}</dd>${r.note ? '' : ''}</dl>
     <label class="l" style="margin:6px 0 10px">Note<input class="f" data-note value="${esc(r.note || '')}" placeholder="es. presa al torneo, firmata"></label>
     <details style="margin:0 0 12px"><summary class="mut" style="padding:8px 0">Prezzo manuale (se non c'è quello automatico)</summary><div class="row2" style="margin-top:6px"><label class="l">Normale €<input class="f" data-mp="p" type="number" min="0" step="0.01" inputmode="decimal" value="${r.p || ''}"></label><label class="l">Foil €<input class="f" data-mp="pf" type="number" min="0" step="0.01" inputmode="decimal" value="${r.pf || ''}"></label></div></details>
     <div class="links"><a class="btn" href="https://www.cardmarket.com/it/Riftbound/Products/Search?searchString=${encodeURIComponent(c.bn)}" target="_blank" rel="noopener">Cardmarket</a><a class="btn" href="${c.tp ? 'https://www.tcgplayer.com/product/' + encodeURIComponent(c.tp) : 'https://www.tcgplayer.com/search/riftbound-league-of-legends-trading-card-game/product?q=' + encodeURIComponent(c.bn)}" target="_blank" rel="noopener">TCGplayer</a></div>`;
    drawHist();
  };
  const drawHist = async () => {
    const box = $('#cdFig', sh.body); if (!box) return;
    const h = await loadHist(c.s);
    const s = (h.s || {})[k] || {};
    const useCm = S.settings.src === 'cm' && (s.cm || s.cmf);
    const series = useCm ? (foilView ? s.cmf : s.cm) : (foilView ? s.tmf : s.tm);
    const rate = useCm ? 1 : (PR.usdEur || 0.92), cur = S.settings.cur === 'USD' ? 1 / (PR.usdEur || 0.92) : 1;
    const dates = h.dates || [], n = Math.min(range, dates.length);
    const vals = (series || []).slice(-n).map(v => v == null ? null : v / 100 * rate * cur);
    const d0 = dates[dates.length - n], d1 = dates[dates.length - 1];
    if ($('#cdFig', sh.body) === box) lineChart(box, vals, { labels: [d0 ? fmtDate(d0) : '', d1 ? fmtDate(d1) : ''], empty: 'Lo storico si riempie un giorno alla volta' });
  };
  draw();
  const off = bus.on('col', kk => { if (kk === k && sheets.top() === sh) draw(); });
  sh.opts.onClose = () => off();
  sh.body.addEventListener('click', async e => {
    const t = e.target;
    const q = t.closest('[data-q]'); if (q) { const r = rec(k); r[q.dataset.q] = Math.max(0, (r[q.dataset.q] || 0) + +q.dataset.d); setRec(k, r); return; }
    const sq = t.closest('[data-sq]'); if (sq) { const r = rec(k), f = sq.dataset.sq, cur = sellOf(k)[f]; r[f === 'n' ? 'sn' : 'sf'] = Math.min(r[f] || 0, Math.max(0, cur + +sq.dataset.d)); setRec(k, r); return; }
    if (t.closest('[data-sauto]')) { const r = rec(k); delete r.sn; delete r.sf; setRec(k, r); toast('Da vendere: di nuovo automatico'); return; }
    const fin = t.closest('[data-fin]'); if (fin) { foilView = fin.dataset.fin === '1'; draw(); return; }
    const rg = t.closest('[data-rg]'); if (rg) { range = +rg.dataset.rg; $$('[data-rg]', sh.body).forEach(x => x.setAttribute('aria-pressed', x === rg)); drawHist(); return; }
    const ver = t.closest('[data-ver]'); if (ver) { k = ver.dataset.ver; draw(); sh.el.scrollTop = 0; return; }
    if (t.closest('[data-zoom]') && imgUrl(c)) { const z = document.createElement('div'); z.className = 'zoom'; z.innerHTML = `<img src="${esc(imgUrl(c, 744))}" alt="" referrerpolicy="no-referrer">`; z.onclick = () => z.remove(); document.body.appendChild(z); return; }
    const dq = t.closest('[data-dq]'); if (dq && ctx.deck) { deckAdd(ctx.deck, k, +dq.dataset.dq); draw(); return; }
    const wq = t.closest('[data-wq]'); if (wq) { const r = rec(k); r.wq = Math.max(1, (r.wq || 1) + +wq.dataset.wq); setRec(k, r); return; }
    const tag = t.closest('[data-tag]'); if (tag) { sheets.close(); F = { ...DEF_F(), tag: tag.dataset.tag }; nav.show('cards'); return; }
    const art = t.closest('[data-artist]'); if (art) { e.preventDefault(); sheets.close(); openArtist(art.dataset.artist); return; }
    const act = t.closest('[data-act]'); if (!act) return;
    const a = act.dataset.act;
    if (a === 'wish') { const r = rec(k); r.w = !r.w; if (r.w && !r.wq) r.wq = Math.max(1, owned(k) + 1); setRec(k, r); toast(r.w ? 'Aggiunta alla wishlist' : 'Tolta dalla wishlist'); }
    if (a === 'list') pickList(k, draw);
    if (a === 'alert') editAlert(k, draw);
    if (a === 'deck') pickDeck(k);
  });
  sh.body.addEventListener('change', e => {
    const s = e.target.closest('[data-sel]'); if (s) { const r = rec(k); r[s.dataset.sel] = s.value; if (owned(k) || r.w) setRec(k, r); else { S.col[k] = r; save(); } return; }
    const mp = e.target.closest('[data-mp]'); if (mp) { const r = rec(k); r[mp.dataset.mp] = Math.max(0, parseFloat(mp.value) || 0); setRec(k, r); return; }
    const nt = e.target.closest('[data-note]'); if (nt) { const r = rec(k); r.note = nt.value.trim(); setRec(k, r); }
  });
}

/* ---------- artisti ---------- */
function openArtist(name) {
  nav.push(el => {
    const l = CARDS.filter(c => c.a === name);
    el.innerHTML = navBar(esc(name)) + `<p class="psub">${int(l.length)} carte illustrate · ${int(l.filter(c => owned(c.k)).length)} possedute</p><div id="aGrid"></div>`;
    mountGrid($('#aGrid', el), l, { dimMissing: true });
  });
}

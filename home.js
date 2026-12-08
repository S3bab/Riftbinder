'use strict';
/* Riftbinder — Collezione (home): valore, andamento, set, carte migliori, movimenti, raccoglitori */

VIEWS.home = () => {
  const v = $('#v-home');
  const cv = collectionValue();
  const d7 = cv.prev7 > 0 ? (cv.v - cv.prev7) / cv.prev7 * 100 : null;
  const hits = S.alerts.filter(a => a.hit && !a.seen);
  const hist = Object.keys(S.vhist).sort().slice(-90);
  const setsDone = SETS.filter(s => s.base && CARDS.some(c => c.s === s.id && c.v === 'base' && owned(c.k)));
  const ownedTop = Object.keys(S.col).filter(k => BY[k] && owned(k)).sort((a, b) => valOf(b) - valOf(a)).slice(0, 12);
  const featured = hasPrices() ? CARDS.filter(c => marketOf(c.k) > 0).sort((a, b) => marketOf(b.k) - marketOf(a.k)).slice(0, 12) : [];
  const movers = hasPrices() ? CARDS.filter(c => chg7(c.k) != null && marketOf(c.k) >= 1) : [];
  const up = movers.slice().sort((a, b) => chg7(b.k) - chg7(a.k)).slice(0, 5).filter(c => chg7(c.k) > 0);
  const dn = movers.slice().sort((a, b) => chg7(a.k) - chg7(b.k)).slice(0, 5).filter(c => chg7(c.k) < 0);
  const moverRow = c => `<button class="li" data-open="${esc(c.k)}"><span class="th">${imgTag(c, 120)}</span><span class="tx"><b>${esc(c.bn)}</b><small>${esc(codeOf(c))}${VAR_SH[c.v] ? ' · ' + VAR_SH[c.v] : ''}</small></span><span class="rt"><b>${money(marketOf(c.k))}</b><small class="${chg7(c.k) >= 0 ? 'up' : 'down'}">${pct(chg7(c.k))}</small></span></button>`;
  const totalBase = SETS.reduce((a, s) => a + s.base, 0);
  const ownBase = CARDS.filter(c => c.v === 'base' && owned(c.k)).length;

  v.innerHTML = `<div class="top"><h1 class="serif">Riftbinder</h1><div class="acts"><button class="ib" data-go="settings" aria-label="Impostazioni">${ICON.gear}</button></div></div>
   ${hits.length ? `<button class="alertbar" data-go="alerts">${ICON.bell}<span>${hits.length === 1 ? `${esc(BY[hits[0].k] ? BY[hits[0].k].bn : 'Una carta')} ha raggiunto il tuo prezzo` : `${hits.length} avvisi di prezzo scattati`}</span></button>` : ''}
   <div class="hero">
    <div class="lab">Valore della collezione${hasPrices() ? ` · ${srcName(S.settings.src)}` : ''}</div>
    <div class="big">${money(cv.v)}</div>
    <div class="chg ${d7 == null ? 'mut' : d7 >= 0 ? 'up' : 'down'}">${d7 == null || !hasPrices() ? (hasPrices() ? 'Nessuna variazione' : 'Prezzi automatici non ancora attivi') : `${d7 >= 0 ? '▲' : '▼'} ${money(Math.abs(cv.v - cv.prev7))} (${pct(d7)}) negli ultimi 7 giorni`}</div>
    <div class="fig" id="hFig"></div>
    <div class="stats3"><div><b>${int(cv.cp)}</b><span>copie</span></div><div><b>${int(cv.un)}</b><span>carte diverse</span></div><div><b>${totalBase ? Math.round(ownBase / totalBase * 100) : 0}%</b><span>dei set base</span></div></div>
   </div>

   <div class="sec"><h2>Set</h2><span class="mut">${setsDone.length} iniziati su ${SETS.length}</span></div>
   <div class="setrows">${(() => {
     const have = CARDS.filter(c => owned(c.k)).length, p = CARDS.length ? have / CARDS.length * 100 : 0;
     return `<button class="setrow all" data-all style="--sc:var(--gold)"><span class="sbadge">TUTTE</span><span><h3>Tutte le carte</h3><span class="sm"><span class="num">${have}/${CARDS.length} · per colore o per numero</span></span><span class="meter"><i style="width:${p}%"></i></span></span><span class="pc">${Math.floor(p)}%</span></button>`;
   })()}${SETS.slice().reverse().map(s => {
     const base = CARDS.filter(c => c.s === s.id && c.v === 'base'), have = base.filter(c => owned(c.k)).length;
     const val = CARDS.reduce((a, c) => a + (c.s === s.id ? valOf(c.k) : 0), 0), p = base.length ? have / base.length * 100 : 0;
     return `<button class="setrow" data-set="${esc(s.id)}" style="--sc:${s.c}"><span class="sbadge">${esc(s.id)}</span><span><h3>${esc(s.name)}</h3><span class="sm"><span class="num">${have}/${base.length} · ${money(val)}</span></span><span class="meter"><i style="width:${p}%"></i></span></span><span class="pc">${Math.floor(p)}%</span></button>`;
   }).join('')}</div>

   <div class="sec"><h2>Le tue carte migliori</h2>${ownedTop.length ? '<button data-go="owned">Tutte</button>' : ''}</div>
   ${ownedTop.length ? `<div class="hscroll">${ownedTop.map(k => tileHTML(BY[k], {})).join('')}</div>` : `<div class="empty"><b>La collezione è vuota</b>Tocca il pulsante oro per scansionare, oppure aggiungi carte dalla scheda Carte.</div>`}

   ${featured.length ? `<div class="sec"><h2>In evidenza</h2><span class="mut">le più costose</span></div><div class="hscroll">${featured.map(c => tileHTML(c, {})).join('')}</div>` : ''}

   ${up.length || dn.length ? `<div class="sec"><h2>Movimenti 7 giorni</h2></div><div class="seg" id="mvSeg" style="margin-bottom:10px"><button data-mv="up" aria-pressed="true">In salita</button><button data-mv="dn" aria-pressed="false">In discesa</button></div><div class="list" id="mvList">${up.map(moverRow).join('') || '<div class="li mut">Nessuna carta in salita</div>'}</div>` : ''}

   <div class="sec"><h2>Raccoglitori</h2><button data-go="lists">Gestisci</button></div>
   <div class="binders">${autoBinderHTML()}${S.lists.slice(0, 5).map(l => { const n = Object.values(l.cards).reduce((a, b) => a + b, 0); return `<button class="binder" data-list="${esc(l.id)}" style="--bc:${esc(l.color)}"><b>${esc(l.name)}</b><span class="num">${int(n)} carte · ${money(Object.keys(l.cards).reduce((a, k) => a + l.cards[k] * unitPrice(k, false), 0))}</span></button>`; }).join('')}<button class="binder add" data-go="newlist">+ Nuovo raccoglitore</button></div>
   <p class="dim" style="font-size:13px;margin-top:22px">${CAT.updated ? `Catalogo ${int(CARDS.length)} carte, aggiornato ${fmtDate(CAT.updated)}` : ''}${PR.updated ? ` · prezzi del ${fmtDate(PR.updated)}` : ''}</p>`;

  const fig = $('#hFig', v);
  const vals = hist.map(d => S.vhist[d]);
  lineChart(fig, vals, { labels: hist.length > 1 ? [fmtDate(hist[0]), fmtDate(hist[hist.length - 1])] : null, empty: 'Il grafico si riempie un giorno alla volta', color: 'var(--gold2)' });

  v.onclick = e => {
    const t = e.target;
    if (t.closest('[data-all]')) { openAllCards(); return; }
    const s = t.closest('[data-set]'); if (s) { openSet(s.dataset.set); return; }
    const op = t.closest('[data-open]'); if (op) { openCard(op.dataset.open, { list: [] }); return; }
    const mv = t.closest('[data-mv]'); if (mv) { $$('#mvSeg button', v).forEach(x => x.setAttribute('aria-pressed', x === mv)); $('#mvList', v).innerHTML = (mv.dataset.mv === 'up' ? up : dn).map(moverRow).join('') || '<div class="li mut">Nessuna carta</div>'; return; }
    const ab = t.closest('[data-auto]'); if (ab) { openAuto(ab.dataset.auto); return; }
    const l = t.closest('[data-list]'); if (l) { openList(l.dataset.list); return; }
    const go = t.closest('[data-go]'); if (!go) return;
    const g = go.dataset.go;
    if (g === 'settings') openSettings();
    if (g === 'alerts') openAlerts();
    if (g === 'lists') openLists();
    if (g === 'newlist') newList(id => openList(id));
    if (g === 'owned') { F = { ...DEF_F(), show: 'own', sort: 'price', dir: -1 }; nav.show('cards'); }
  };
};

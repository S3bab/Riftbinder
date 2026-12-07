'use strict';
/* Riftbinder — avvio: catalogo, prezzi, istantanea del valore, schede, service worker */

function snapshotValue() {
  if (!Object.keys(S.col).length) return;
  const v = collectionValue().v;
  S.vhist[todayStr()] = Math.round(v * 100) / 100;
  const ks = Object.keys(S.vhist).sort(); while (ks.length > 400) delete S.vhist[ks.shift()];
  save();
}

async function boot() {
  const msg = t => { $('#splashMsg').textContent = t; }, bar = p => { $('#splashBar').style.width = p + '%'; };
  try {
    msg('Carico il catalogo…'); bar(15);
    await loadCatalog((d, n) => { msg(`Scarico le carte la prima volta: ${d} di ${n} pagine…`); bar(15 + d / n * 70); });
  } catch (e) {
    msg('Serve internet la prima volta per scaricare le carte.');
    const b = document.createElement('button'); b.className = 'btn pri'; b.style.marginTop = '14px'; b.textContent = 'Riprova';
    b.onclick = () => location.reload(); $('.splash-in').appendChild(b);
    return;
  }
  bar(88); msg('Carico i prezzi…');
  await loadPrices();
  S.decks.forEach(fixDeck);
  checkAlerts(); snapshotValue(); bar(100);
  $('#splash').remove(); $('#app').hidden = false; $('#tabbar').hidden = false;
  $('#tabbar').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) nav.show(b.dataset.tab); };
  nav.show('home');
  if (location.hash.startsWith('#p=')) showPublic(location.hash.slice(3));

  /* tessere aggiornate dovunque compaiano quando cambia una carta */
  bus.on('col', k => {
    if (!k || !BY[k]) return;
    $$(`.tile[data-k="${CSS.escape(k)}"]`).forEach(t => { if (t.closest('.sheet')) return; const g = t.closest('.grid'); t.outerHTML = tileHTML(BY[k], (g && g._o) || {}); });
  });
  bus.on('sheetclose', () => {
    if (sheets.list.length) return;
    const top = nav.stack[nav.stack.length - 1];
    if (top) { if (top.opts.refresh) top.render(); }
    else if (nav.tab === 'home' || nav.tab === 'more' || nav.tab === 'decks') VIEWS[nav.tab]();
  });
  bus.on('catalog', () => nav.refresh());
  addEventListener('hashchange', () => { if (location.hash.startsWith('#p=')) showPublic(location.hash.slice(3)); });

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
}
boot();

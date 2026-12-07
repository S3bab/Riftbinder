// Riftbinder — aggiornamento notturno dei dati (gira su GitHub Actions con Node 20 o più recente).
// Scrive data/cards.json (catalogo da Riftcodex), data/prices.json (TCGplayer via TCGCSV + Cardmarket),
// data/h/<SET>.json (storico prezzi, 180 giorni) e data/meta.json.
import { mkdir, writeFile, readFile } from 'node:fs/promises';

const UA = 'Riftbinder/1.0 (personal collection app; github pages)';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const today = new Date().toISOString().slice(0, 10);
const readJSON = async (p, d) => { try { return JSON.parse(await readFile(p, 'utf8')); } catch { return d; } };
async function get(url, { tries = 4, quiet = false } = {}) {
  for (let a = 0; a < tries; a++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
      if (r.ok) return await r.json();
      if (r.status === 404 || r.status === 403) return null;
    } catch (e) { if (!quiet) console.warn('retry', url, e.message); }
    await sleep(1000 * 2 ** a);
  }
  if (quiet) return null;
  throw new Error('GET failed ' + url);
}
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/* ---------- stessa forma di core.js (trimCard) ---------- */
const keyOf = rid => {
  const p = String(rid || '').split('-');
  const set = (p[0] || '').toUpperCase();
  let mid = (p[1] || '').toUpperCase();
  mid = mid.replace(/^(\D*)(\d+)/, (m, a, b) => a + (a ? b : b.padStart(3, '0')));
  mid = mid.replace(/(\d)A$/, '$1a');
  return set + '-' + mid;
};
const baseName = n => String(n || '').replace(/\s*\((alternate art|alt art|signature|overnumbered|showcase|foil|promo|[^)]*art[^)]*)\)\s*$/i, '').trim();
function trimCard(c) {
  const m = c.metadata || {}, cl = c.classification || {}, at = c.attributes || {}, md = c.media || {}, tx = c.text || {};
  const t = cl.type || '', st = cl.supertype || '';
  let v = 'base';
  if (m.signature) v = 'sig'; else if (m.overnumbered) v = 'over'; else if (m.alternate_art) v = 'alt';
  else if (t === 'Token' || st === 'Token') v = 'token'; else if (t === 'Rune') v = 'rune'; else if (/showcase/i.test(c.name)) v = 'show';
  return {
    k: keyOf(c.riftbound_id), rid: c.riftbound_id, n: c.name, bn: baseName(c.name), s: String((c.set || {}).set_id || '').toUpperCase(), sl: (c.set || {}).label || '',
    no: c.collector_number, t, st, r: cl.rarity || '', d: cl.domain || [], e: at.energy, m: at.might, p: at.power,
    tx: tx.plain || '', fl: tx.flavour || '', a: md.artist || '', tg: c.tags || [], img: md.image_url || '', o: c.orientation || 'portrait', v, tp: c.tcgplayer_id || ''
  };
}

await mkdir('data/h', { recursive: true });
const meta = await readJSON('data/meta.json', {});

/* ---------- 1. catalogo da Riftcodex ---------- */
const RC = 'https://api.riftcodex.com';
async function allPages(path) {
  const out = []; let page = 1, pages = 1;
  do { const j = await get(`${RC}${path}${path.includes('?') ? '&' : '?'}page=${page}&size=100`); out.push(...j.items); pages = j.pages || 1; page++; await sleep(120); } while (page <= pages);
  return out;
}
const rcSets = await allPages('/sets');
const rcCards = await allPages('/cards?sort=collector_number');
const cards = rcCards.map(trimCard).filter(c => c.k && c.s);
const seen = {};
cards.forEach(c => { if (seen[c.k]) { let i = 2; while (seen[c.k + '~' + i]) i++; c.k += '~' + i; } seen[c.k] = 1; });
const sets = rcSets.map(s => ({ id: String(s.set_id).toUpperCase(), name: s.name, date: String(s.published_on || '').slice(0, 10), count: s.card_count, tcg: s.tcgplayer_id || null, cm: [].concat(s.cardmarket_id || []).map(String) }));
await writeFile('data/cards.json', JSON.stringify({ updated: today, sets, cards }));
console.log(`carte: ${cards.length}, set: ${sets.length}`);

/* ---------- 2. TCGplayer via TCGCSV (aggiornato ogni giorno verso le 20 UTC) ---------- */
const prices = {}; // key -> { tm:[n,f], tl:[n,f], cm:[n,f], cl:[n,f] }
const P = k => (prices[k] = prices[k] || {});
const sealed = [];
try {
  const cats = await get('https://tcgcsv.com/tcgplayer/categories');
  const cat = (cats.results || []).find(c => /riftbound/i.test(`${c.name} ${c.displayName}`));
  if (!cat) throw new Error('categoria Riftbound non trovata');
  const byTp = {}; cards.forEach(c => { if (c.tp) byTp[String(c.tp)] = c; });
  const groups = (await get(`https://tcgcsv.com/tcgplayer/${cat.categoryId}/groups`)).results || [];
  for (const g of groups) {
    await sleep(150);
    const pr = (await get(`https://tcgcsv.com/tcgplayer/${cat.categoryId}/${g.groupId}/prices`, { quiet: true }) || {}).results || [];
    await sleep(150);
    const prods = (await get(`https://tcgcsv.com/tcgplayer/${cat.categoryId}/${g.groupId}/products`, { quiet: true }) || {}).results || [];
    const pmap = {}; pr.forEach(x => { (pmap[x.productId] = pmap[x.productId] || {})[/foil/i.test(x.subTypeName || '') ? 'f' : 'n'] = x; });
    for (const id in pmap) {
      const c = byTp[id], e = pmap[id];
      const mk = x => x ? (x.marketPrice ?? x.midPrice ?? null) : null, lo = x => x ? (x.lowPrice ?? x.directLowPrice ?? null) : null;
      if (c) { const p = P(c.k); p.tm = [mk(e.n), mk(e.f)]; p.tl = [lo(e.n), lo(e.f)]; }
    }
    prods.forEach(p => {
      const isCard = (p.extendedData || []).some(x => /number/i.test(x.name));
      if (isCard || byTp[String(p.productId)]) return;
      const e = pmap[p.productId] && (pmap[p.productId].n || pmap[p.productId].f);
      sealed.push({ id: p.productId, n: p.name, img: p.imageUrl || '', g: g.name, tm: e ? (e.marketPrice ?? e.midPrice ?? null) : null, tl: e ? (e.lowPrice ?? null) : null });
    });
  }
  console.log(`TCGplayer: ${Object.keys(prices).length} carte con prezzo, ${sealed.length} sigillati`);
} catch (e) { console.warn('TCGplayer non disponibile:', e.message); }

/* ---------- 3. cambio USD -> EUR (BCE via Frankfurter) ---------- */
let usdEur = meta.usdEur || 0.92;
try { const fx = await get('https://api.frankfurter.app/latest?from=USD&to=EUR', { quiet: true }); if (fx && fx.rates && fx.rates.EUR) usdEur = fx.rates.EUR; } catch { /* resta il cambio precedente */ }

/* ---------- 4. Cardmarket: listino pubblico (product catalog + price guide) ---------- */
let cmGame = meta.cmGame || null;
try {
  const CMB = 'https://downloads.s3.cardmarket.com/productCatalog';
  const cmExp = new Set(sets.flatMap(s => s.cm));
  const tryGame = async id => {
    const j = await get(`${CMB}/productList/products_singles_${id}.json`, { tries: 2, quiet: true });
    if (!j || !Array.isArray(j.products)) return null;
    const hits = j.products.filter(p => cmExp.has(String(p.idExpansion))).length;
    return hits > 20 ? j : null;
  };
  let list = cmGame ? await tryGame(cmGame) : null;
  if (!list && cmExp.size) {
    for (const id of [22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 21, 20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 5, 4, 2]) {
      list = await tryGame(id); if (list) { cmGame = id; break; } await sleep(300);
    }
  }
  if (!list) throw new Error('listino Riftbound non trovato');
  const guide = await get(`${CMB}/priceGuide/price_guide_${cmGame}.json`);
  const pg = {}; (guide.priceGuides || []).forEach(x => { pg[x.idProduct] = x; });
  /* abbinamento: stessa espansione + stesso nome base; le versioni si accoppiano in ordine */
  const expToSet = {}; sets.forEach(s => s.cm.forEach(id => { expToSet[id] = s.id; }));
  const cmBy = {};
  list.products.forEach(p => {
    const set = expToSet[String(p.idExpansion)]; if (!set) return;
    const key = set + '|' + norm(baseName(String(p.name).replace(/\s*\(V\.\s*\d+[^)]*\)\s*$/i, '')));
    (cmBy[key] = cmBy[key] || []).push(p);
  });
  const rank = { base: 0, rune: 0, alt: 1, over: 2, show: 3, sig: 4, promo: 5, token: 6 };
  const groupsRc = {};
  cards.forEach(c => { const key = c.s + '|' + norm(c.bn); (groupsRc[key] = groupsRc[key] || []).push(c); });
  let matched = 0;
  for (const key in groupsRc) {
    const cm = (cmBy[key] || []).slice().sort((a, b) => a.idProduct - b.idProduct);
    if (!cm.length) continue;
    const rc = groupsRc[key].slice().sort((a, b) => (rank[a.v] ?? 9) - (rank[b.v] ?? 9) || a.no - b.no);
    if (cm.length !== rc.length && cm.length !== 1) continue;
    rc.forEach((c, i) => {
      if (cm.length === 1 && i > 0) return;
      const g = pg[cm[i].idProduct]; if (!g) return;
      const f = (a, b) => g[a] ?? g[b] ?? null;
      const p = P(c.k);
      p.cm = [g.trend ?? g.avg ?? null, f('trend-foil', 'trend-holo')];
      p.cl = [g.low ?? null, f('low-foil', 'low-holo')];
      p.cmid = cm[i].idProduct; matched++;
    });
  }
  console.log(`Cardmarket: gioco ${cmGame}, ${matched} carte abbinate`);
} catch (e) { console.warn('Cardmarket non disponibile:', e.message); cmGame = null; }

/* ---------- 5. storico (centesimi) e variazioni 1g / 7g ---------- */
const cents = v => v == null ? null : Math.round(v * 100);
for (const s of sets) {
  const path = `data/h/${s.id}.json`;
  const h = await readJSON(path, { dates: [], s: {} });
  let i = h.dates.indexOf(today);
  if (i < 0) { h.dates.push(today); i = h.dates.length - 1; for (const k in h.s) for (const f in h.s[k]) h.s[k][f].push(null); }
  const L = h.dates.length;
  cards.filter(c => c.s === s.id).forEach(c => {
    const p = prices[c.k]; if (!p) return;
    const row = h.s[c.k] = h.s[c.k] || {};
    const put = (f, v) => { if (v == null && !row[f]) return; row[f] = row[f] || Array(L).fill(null); while (row[f].length < L) row[f].push(null); row[f][i] = cents(v); };
    put('cm', p.cm && p.cm[0]); put('cmf', p.cm && p.cm[1]); put('tm', p.tm && p.tm[0]); put('tmf', p.tm && p.tm[1]);
  });
  const cut = Math.max(0, h.dates.length - 180);
  if (cut) { h.dates = h.dates.slice(cut); for (const k in h.s) for (const f in h.s[k]) h.s[k][f] = h.s[k][f].slice(cut); }
  await writeFile(path, JSON.stringify(h));
  /* variazione sul prezzo principale (Cardmarket se c'è, altrimenti TCGplayer) */
  const n = h.dates.length;
  for (const k in h.s) {
    const p = prices[k]; if (!p) continue;
    const ser = h.s[k].cm && h.s[k].cm[n - 1] != null ? h.s[k].cm : h.s[k].tm; if (!ser) continue;
    const now = ser[n - 1];
    const back = d => { for (let j = n - 1 - d; j >= Math.max(0, n - 1 - d - 3); j--) if (ser[j] != null) return ser[j]; return null; };
    const b1 = back(1), b7 = back(7);
    if (now != null && b1) p.d1 = Math.round((now - b1) / b1 * 1000) / 10;
    if (now != null && b7) p.d7 = Math.round((now - b7) / b7 * 1000) / 10;
  }
}

await writeFile('data/prices.json', JSON.stringify({ updated: today, usdEur, cmGame, cards: prices, sealed }));
await writeFile('data/meta.json', JSON.stringify({ updated: today, usdEur, cmGame }));
console.log('fatto');

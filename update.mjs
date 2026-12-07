// Riftbinder — aggiornamento notturno dei dati (gira su GitHub Actions con Node 20 o più recente).
// Scrive data/cards.json (catalogo: galleria ufficiale Riot + Riftcodex per i promo), data/prices.json (TCGplayer via TCGCSV + Cardmarket),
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
/* catalogo: stesso codice dell'app (catalog.js) */
await import('./catalog.js');
const { build, fetchRiot, fetchRiftcodex, baseName } = globalThis.RBCAT;
const must = async url => { const j = await get(url); if (!j) throw new Error('risposta vuota (403/404) da ' + url); return j; };

await mkdir('data/h', { recursive: true });
const meta = await readJSON('data/meta.json', {});
const prev = await readJSON('data/cards.json', null);

/* ---------- 1. TCGplayer via TCGCSV: prodotti e prezzi (aggiornato ogni giorno verso le 20 UTC) ---------- */
const ed = (p, n) => ((p.extendedData || []).find(x => x.name === n) || {}).value;
let tcg = [];
try {
  const cats = await must('https://tcgcsv.com/tcgplayer/categories');
  const cat = (cats.results || []).find(c => /riftbound/i.test(`${c.name} ${c.displayName}`));
  if (!cat) throw new Error('categoria Riftbound non trovata');
  const groups = (await must(`https://tcgcsv.com/tcgplayer/${cat.categoryId}/groups`)).results || [];
  for (const g of groups) {
    await sleep(150);
    const prices = (await get(`https://tcgcsv.com/tcgplayer/${cat.categoryId}/${g.groupId}/prices`, { quiet: true }) || {}).results || [];
    await sleep(150);
    const prods = (await get(`https://tcgcsv.com/tcgplayer/${cat.categoryId}/${g.groupId}/products`, { quiet: true }) || {}).results || [];
    tcg.push({ g, prods, prices });
  }
} catch (e) { console.warn('TCGplayer non disponibile:', e.message); tcg = []; }
/* numero stampato -> prodotto: "RAD|061a/167", "UNL|T04", "VEN|SP1/006" */
const tcgIdx = {}, tcgDates = {};
tcg.forEach(({ g, prods }) => {
  tcgDates[String(g.abbreviation).toUpperCase()] = String(g.publishedOn || '').slice(0, 10);
  prods.forEach(p => { const nm = ed(p, 'Number'); if (nm) String(nm).split('//').forEach(x => { tcgIdx[String(g.abbreviation).toUpperCase() + '|' + x.trim()] = p; }); });
});
const tcgType = t => /legend/i.test(t) ? 'Legend' : /battlefield/i.test(t) ? 'Battlefield' : /rune/i.test(t) ? 'Rune' : /gear|equip/i.test(t) ? 'Gear' : /spell/i.test(t) ? 'Spell' : /unit/i.test(t) ? 'Unit' : '';
const hint = (set, c) => { const p = tcgIdx[set + '|' + String(c.publicCode || '').replace(/^[A-Z0-9]+-/, '')]; return p ? { tp: String(p.productId), type: tcgType(ed(p, 'Card Type') || '') } : {}; };

/* ---------- 2. catalogo: galleria ufficiale Riot + Riftcodex per i promo ---------- */
let riot = null, rc = null;
try { riot = await fetchRiot(must); console.log(`Galleria Riot: ${riot.cards.length} carte, ${riot.sets.length} set`); } catch (e) { console.warn('Galleria Riot non disponibile:', e.message); }
try { rc = await fetchRiftcodex(must); console.log(`Riftcodex: ${rc.cards.length} carte`); } catch (e) { console.warn('Riftcodex non disponibile:', e.message); }
let cards, sets;
if ((riot && riot.cards.length) || (rc && rc.cards.length)) {
  ({ cards, sets } = build(riot || { cards: [], sets: [] }, rc, { hint, dates: tcgDates }));
  if (prev && prev.cards) {
    /* fonte mancante: riprendo da ieri i set e i testi di colore che oggi non arrivano */
    const have = new Set(sets.map(s => s.id)), old = {};
    prev.cards.forEach(c => { old[c.k] = c; });
    if (!rc) { prev.cards.filter(c => !have.has(c.s)).forEach(c => cards.push(c)); (prev.sets || []).filter(s => !have.has(s.id)).forEach(s => sets.push(s)); }
    cards.forEach(c => { const o = old[c.k]; if (o) { if (!c.fl && o.fl) c.fl = o.fl; if (!c.tp && o.tp) c.tp = o.tp; } });
    const ps = {}; (prev.sets || []).forEach(s => { ps[s.id] = s; });
    sets.forEach(s => { const o = ps[s.id]; if (o) { if (!s.date) s.date = o.date; if (!s.cm.length && o.cm) s.cm = o.cm; if (!s.tcg) s.tcg = o.tcg; } });
  }
} else if (prev && prev.cards && prev.cards.length) {
  console.warn('Nessuna fonte del catalogo raggiungibile: tengo il catalogo precedente');
  ({ cards, sets } = prev);
} else throw new Error('catalogo non disponibile');
await writeFile('data/cards.json', JSON.stringify({ updated: today, sets, cards }));
console.log(`carte: ${cards.length}, set: ${sets.length} (${sets.map(s => s.id + ' ' + s.count).join(', ')})`);

/* ---------- prezzi TCGplayer ---------- */
const prices = {}; // key -> { tm:[n,f], tl:[n,f], cm:[n,f], cl:[n,f] }
const P = k => (prices[k] = prices[k] || {});
const sealed = [];
const byTp = {}; cards.forEach(c => { if (c.tp) byTp[String(c.tp)] = c; });
tcg.forEach(({ g, prods, prices: pr }) => {
  const pmap = {}; pr.forEach(x => { (pmap[x.productId] = pmap[x.productId] || {})[/foil/i.test(x.subTypeName || '') ? 'f' : 'n'] = x; });
  for (const id in pmap) {
    const c = byTp[id], e = pmap[id];
    const mk = x => x ? (x.marketPrice ?? x.midPrice ?? null) : null, lo = x => x ? (x.lowPrice ?? x.directLowPrice ?? null) : null;
    if (c) { const p = P(c.k); p.tm = [mk(e.n), mk(e.f)]; p.tl = [lo(e.n), lo(e.f)]; }
  }
  prods.forEach(p => {
    if (ed(p, 'Number') || byTp[String(p.productId)]) return;
    const e = pmap[p.productId] && (pmap[p.productId].n || pmap[p.productId].f);
    sealed.push({ id: p.productId, n: p.name, img: p.imageUrl || '', g: g.name, tm: e ? (e.marketPrice ?? e.midPrice ?? null) : null, tl: e ? (e.lowPrice ?? null) : null });
  });
});
if (tcg.length) console.log(`TCGplayer: ${Object.keys(prices).length} carte con prezzo, ${sealed.length} sigillati`);

/* ---------- 3. cambio USD -> EUR (BCE via Frankfurter) ---------- */
let usdEur = meta.usdEur || 0.92;
try { const fx = await get('https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR', { quiet: true }); if (fx && fx.rates && fx.rates.EUR) usdEur = fx.rates.EUR; } catch { /* resta il cambio precedente */ }

/* ---------- 4. Cardmarket: listino pubblico (product catalog + price guide) ---------- */
let cmGame = meta.cmGame || 22;
try {
  const CMB = 'https://downloads.s3.cardmarket.com/productCatalog';
  const cmExp = new Set(sets.flatMap(s => s.cm));
  const tryGame = async id => {
    const j = await get(`${CMB}/productList/products_singles_${id}.json`, { tries: 2, quiet: true });
    if (!j || !Array.isArray(j.products)) return null;
    const hits = j.products.filter(p => cmExp.size ? cmExp.has(String(p.idExpansion)) : /riftbound/i.test(p.categoryName || '')).length;
    return hits > 20 ? j : null;
  };
  let list = cmGame ? await tryGame(cmGame) : null;
  if (!list) {
    for (const id of [22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 21, 20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 5, 4, 2]) {
      list = await tryGame(id); if (list) { cmGame = id; break; } await sleep(300);
    }
  }
  if (!list) throw new Error('listino Riftbound non trovato');
  /* espansioni principali riconosciute dai prodotti sigillati: "Radiance Booster Box" -> RAD.
     Le espansioni promo (Nexus Night, Promo) restano quelle indicate da Riftcodex. */
  const ns = await get(`${CMB}/productList/products_nonsingles_${cmGame}.json`, { tries: 2, quiet: true });
  if (ns && Array.isArray(ns.products)) {
    const exp = {}; ns.products.forEach(p => { (exp[p.idExpansion] = exp[p.idExpansion] || []).push(String(p.name)); });
    const taken = new Set(sets.flatMap(s => s.cm));
    for (const id in exp) {
      if (taken.has(String(id)) || exp[id].some(n => /promo|nexus night/i.test(n))) continue;
      const s = sets.find(s => s.name && exp[id].some(n => norm(n).startsWith(norm(s.name)))) ;
      if (s && !s.cm.length) { s.cm = [String(id)]; taken.add(String(id)); }
    }
  }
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
  const rank = { base: 0, rune: 0, alt: 1, over: 2, show: 3, sig: 4, metal: 5, promo: 5, token: 6 };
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

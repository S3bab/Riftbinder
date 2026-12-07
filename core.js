'use strict';
/* Riftbinder — core: utilità, stato salvato, catalogo carte, prezzi, navigazione, fogli */

/* ---------- utilità ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { toast('Memoria piena: esporta un backup da Altro'); return false; } }
};
const int = n => Math.round(n || 0).toLocaleString('it-IT');
const pct = n => (n > 0 ? '+' : '') + (n || 0).toLocaleString('it-IT', { maximumFractionDigits: 1, minimumFractionDigits: Math.abs(n) < 10 ? 1 : 0 }) + '%';
const pl = (n, one, many) => `${int(n)} ${n === 1 ? one : many}`;
const pad2 = n => String(n).padStart(2, '0');
const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
const dayStr = d => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
const parseDay = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const fmtDate = s => s ? parseDay(s).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const debounce = (f, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const ICON = {
  back: '<svg viewBox="0 0 24 24"><path d="M15.4 4.6a1 1 0 0 1 0 1.4L9.4 12l6 6a1 1 0 1 1-1.4 1.4l-6.7-6.7a1 1 0 0 1 0-1.4l6.7-6.7a1 1 0 0 1 1.4 0z"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6.2 4.8 12 10.6l5.8-5.8a1 1 0 1 1 1.4 1.4L13.4 12l5.8 5.8a1 1 0 0 1-1.4 1.4L12 13.4l-5.8 5.8a1 1 0 0 1-1.4-1.4l5.8-5.8-5.8-5.8a1 1 0 0 1 1.4-1.4z"/></svg>',
  chev: '<svg class="chev" viewBox="0 0 24 24"><path d="M8.6 4.6a1 1 0 0 1 1.4 0l6.7 6.7a1 1 0 0 1 0 1.4L10 19.4a1 1 0 1 1-1.4-1.4l6-6-6-6a1 1 0 0 1 0-1.4z"/></svg>',
  search: '<svg viewBox="0 0 24 24"><path d="M10.5 4a6.5 6.5 0 0 1 5.2 10.4l4 4a1 1 0 0 1-1.4 1.4l-4-4A6.5 6.5 0 1 1 10.5 4zm0 2a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z"/></svg>',
  filter: '<svg viewBox="0 0 24 24"><path d="M4 6h16a1 1 0 1 1 0 2H4a1 1 0 0 1 0-2zm3 5h10a1 1 0 1 1 0 2H7a1 1 0 1 1 0-2zm3 5h4a1 1 0 1 1 0 2h-4a1 1 0 1 1 0-2z"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 4a1 1 0 0 1 1 1v6h6a1 1 0 1 1 0 2h-6v6a1 1 0 1 1-2 0v-6H5a1 1 0 1 1 0-2h6V5a1 1 0 0 1 1-1z"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 20.3 4.6 13a4.8 4.8 0 0 1 6.8-6.8l.6.6.6-.6a4.8 4.8 0 1 1 6.8 6.8z"/></svg>',
  bell: '<svg viewBox="0 0 24 24"><path d="M12 3a6 6 0 0 1 6 6v4l1.7 3.2A1 1 0 0 1 18.8 18H5.2a1 1 0 0 1-.9-1.8L6 13V9a6 6 0 0 1 6-6zm-2 16h4a2 2 0 0 1-4 0z"/></svg>',
  folder: '<svg viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h4.6l2 2H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  deck: '<svg viewBox="0 0 24 24"><path d="M8 3h9a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm-4 4a1 1 0 0 1 1 1v11a2 2 0 0 0 2 2h8a1 1 0 1 1 0 2H7a4 4 0 0 1-4-4V8a1 1 0 0 1 1-1z"/></svg>',
  grid: '<svg viewBox="0 0 24 24"><path d="M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4zm9 0h7v7h-7z"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><path d="M10.3 2.5h3.4l.5 2.6a7.6 7.6 0 0 1 1.8 1l2.5-.9 1.7 3-2 1.7a7.7 7.7 0 0 1 0 2.1l2 1.7-1.7 3-2.5-.9a7.6 7.6 0 0 1-1.8 1l-.5 2.6h-3.4l-.5-2.6a7.6 7.6 0 0 1-1.8-1l-2.5.9-1.7-3 2-1.7a7.7 7.7 0 0 1 0-2.1l-2-1.7 1.7-3 2.5.9a7.6 7.6 0 0 1 1.8-1zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/></svg>',
  share: '<svg viewBox="0 0 24 24"><path d="M12 3l4 4-1.4 1.4L13 6.8V15h-2V6.8L9.4 8.4 8 7zM5 11h3v2H6v6h12v-6h-2v-2h3a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1z"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M9 3h6l1 2h4v2H4V5h4zm-3 6h12l-1 11a2 2 0 0 1-2 1.8H9A2 2 0 0 1 7 20z"/></svg>',
  cart: '<svg viewBox="0 0 24 24"><path d="M3 4h2l2.4 10.2A2 2 0 0 0 9.3 16H18a2 2 0 0 0 1.9-1.4L22 8H7"/></svg>',
  cam: '<svg viewBox="0 0 24 24"><path d="M9 4h6l1.5 2H20a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3.5zm3 4a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/></svg>',
  bolt: '<svg viewBox="0 0 24 24"><path d="M13 2 4 14h6l-1 8 9-12h-6z"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M15.2 4.2a2.4 2.4 0 0 1 3.4 3.4L8 18.2 4 19l.8-4z"/></svg>'
};

/* ---------- costanti di gioco ---------- */
const DOMS = ['Fury', 'Calm', 'Mind', 'Body', 'Chaos', 'Order'];
const DCOL = { Fury: '#e0463f', Calm: '#3fae6a', Mind: '#3f86e0', Body: '#ec8f2b', Chaos: '#9a5ae0', Order: '#e3be3d', Colorless: '#8b95a8' };
const TYPE_ORDER = ['Legend', 'Champion', 'Unit', 'Spell', 'Gear', 'Signature', 'Battlefield', 'Rune', 'Token'];
const TYPE_IT = { Legend: 'Leggenda', Champion: 'Campione', Unit: 'Unità', Spell: 'Magia', Gear: 'Equipaggiamento', Signature: 'Firma', Battlefield: 'Campo di battaglia', Rune: 'Runa', Token: 'Token' };
const VAR_IT = { base: 'Base', alt: 'Arte alternativa', over: 'Overnumbered', sig: 'Firmata', show: 'Showcase', promo: 'Promo', metal: 'Metal', token: 'Token', rune: 'Runa' };
const VAR_SH = { base: '', alt: 'ALT', over: 'OVN', sig: 'FIRMA', show: 'SHOW', promo: 'PROMO', metal: 'METAL', token: '', rune: '' };
const RAR_ORD = ['Common', 'Uncommon', 'Rare', 'Epic', 'Showcase', 'Promo'];
const SET_COL = { OGS: '#b8893a', OGN: '#c9a033', SFD: '#4f8fb8', UNL: '#c41f63', VEN: '#8a68b0', RAD: '#4f63b8' };
const CONDS = ['MT', 'NM', 'EX', 'GD', 'LP', 'PL', 'PO'];
const LANGS = ['EN', 'ZH', 'FR', 'DE', 'IT', 'ES'];

/* ---------- stato salvato sul dispositivo ---------- */
const SKEY = 'riftbinder.v1';
const DEF_SET = { cur: 'EUR', src: 'cm', kind: 'market', cols: 3, collect: false, name: '' };
let S = LS.get(SKEY, {}) || {};
function normState() {
  S.col = S.col && typeof S.col === 'object' ? S.col : {};
  S.decks = Array.isArray(S.decks) ? S.decks : [];
  S.lists = Array.isArray(S.lists) ? S.lists : [];
  S.alerts = Array.isArray(S.alerts) ? S.alerts : [];
  S.sealed = S.sealed && typeof S.sealed === 'object' ? S.sealed : {};
  S.vhist = S.vhist && typeof S.vhist === 'object' ? S.vhist : {};
  S.scans = Array.isArray(S.scans) ? S.scans : [];
  S.settings = { ...DEF_SET, ...(S.settings || {}) };
}
normState();
let saveT;
const save = () => { clearTimeout(saveT); saveT = setTimeout(() => LS.set(SKEY, S), 250); };
const saveNow = () => { clearTimeout(saveT); LS.set(SKEY, S); };
addEventListener('pagehide', saveNow);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });

const rec = k => S.col[k] ? { ...S.col[k] } : { n: 0, f: 0, c: 'NM', l: 'EN' };
const setRec = (k, r) => {
  if (!(r.n || r.f || r.w || r.p || r.pf || r.note)) delete S.col[k]; else S.col[k] = r;
  save(); bus.emit('col', k);
};
const owned = k => { const r = S.col[k]; return r ? (r.n || 0) + (r.f || 0) : 0; };
const addCopies = (k, n, foil) => { const r = rec(k); if (foil) r.f = Math.max(0, (r.f || 0) + n); else r.n = Math.max(0, (r.n || 0) + n); setRec(k, r); };

/* bus di eventi minimo: le viste visibili si ridisegnano quando cambia la collezione */
const bus = {
  h: {},
  on(e, f) { (this.h[e] = this.h[e] || []).push(f); return () => { this.h[e] = this.h[e].filter(x => x !== f); }; },
  emit(e, a) { (this.h[e] || []).slice().forEach(f => { try { f(a); } catch (err) { console.error(err); } }); }
};

/* ---------- Collezionatore e Da vendere (automatici) ----------
   Per ogni nome (tutte le versioni e i set, normali + foil) si tengono le prime N copie; le altre vanno "da vendere":
   prima le foil, poi le più costose. col[k].sn / col[k].sf = copie normali / foil da vendere scelte a mano. */
const KEEP_DEF = { def: 4, Legend: 2, Battlefield: 2, Token: 10, Rune: 12 };
const KEEP_IT = { def: 'Carte', Legend: 'Leggende', Battlefield: 'Battlefield', Token: 'Token', Rune: 'Rune' };
const keepKind = c => c.t === 'Legend' ? 'Legend' : c.t === 'Battlefield' ? 'Battlefield' : (c.v === 'token' || c.st === 'Token') ? 'Token' : c.t === 'Rune' ? 'Rune' : 'def';
const keepLimits = () => ({ ...KEEP_DEF, ...((S.settings && S.settings.keep) || {}) });
let SELL = null;
bus.on('col', () => { SELL = null; });
function sellMap() {
  if (SELL) return SELL;
  const L = keepLimits(), groups = {}, out = {};
  for (const k in S.col) { const c = BY[k]; if (!c || !owned(k)) continue; const g = keepKind(c) + '|' + c.nn; (groups[g] = groups[g] || []).push(c); }
  for (const g in groups) {
    let total = 0, manual = 0; const free = [];
    groups[g].forEach(c => {
      const r = S.col[c.k]; out[c.k] = { n: 0, f: 0 };
      [['n', 'sn', false], ['f', 'sf', true]].forEach(([q, m, foil]) => {
        const have = r[q] || 0; total += have; if (!have) return;
        if (r[m] != null) { const v = Math.min(have, Math.max(0, r[m])); out[c.k][q] = v; manual += v; }
        else free.push({ k: c.k, q, have, foil, price: unitPrice(c.k, foil) });
      });
    });
    let need = Math.max(0, total - L[keepKind(groups[g][0])] - manual);
    free.sort((a, b) => (b.foil - a.foil) || (b.price - a.price));
    for (const x of free) { if (need <= 0) break; const t = Math.min(need, x.have); out[x.k][x.q] += t; need -= t; }
  }
  return (SELL = out);
}
const sellOf = k => sellMap()[k] || { n: 0, f: 0 };
const keepOf = k => { const r = S.col[k] || {}, s = sellOf(k); return { n: (r.n || 0) - s.n, f: (r.f || 0) - s.f }; };
const isManualSell = k => { const r = S.col[k]; return !!r && (r.sn != null || r.sf != null); };

/* ---------- catalogo ---------- */
let CARDS = [], BY = {}, SETS = [], SETBY = {}, BYTP = {}, CAT = { updated: '', from: '' };
/* keyOf, baseName e la conversione delle carte sono in catalog.js (RBCAT), condiviso con update.mjs */
const baseName = RBCAT.baseName;
/* codice stampato sulla carta: "OGN 030a", "RAD R01a", "VEN SP1", "OPP 017" */
const codeOf = c => c.s + ' ' + (c.k.slice(c.s.length + 1).split('-')[0] || String(c.no)).replace(/~\d+$/, '');
const ctype = c => (c.t === 'Unit' && c.st === 'Champion') ? 'Champion' : (c.st === 'Signature' ? 'Signature' : (c.t || 'Altro'));
const VORD = { base: 0, alt: 1, over: 2, sig: 3, show: 4, promo: 5, metal: 5, rune: 6, token: 7 };

function applyCatalog(j, from) {
  const cards = (j.cards || []).filter(c => c && c.k);
  const seen = {};
  cards.forEach(c => { if (seen[c.k]) { let i = 2; while (seen[c.k + '~' + i]) i++; c.k = c.k + '~' + i; } seen[c.k] = 1; c.bn = c.bn || baseName(c.n); c.nn = norm(c.bn); c.ty = ctype(c); });
  const setsIn = (j.sets || []).map(s => ({ id: String(s.id || s.set_id || '').toUpperCase(), name: s.name || s.label || s.id, date: (s.date || s.published_on || '').slice(0, 10), count: s.count || s.card_count || 0 }));
  const have = new Set(cards.map(c => c.s));
  const sm = {};
  setsIn.forEach(s => { if (have.has(s.id)) sm[s.id] = s; });
  cards.forEach(c => { if (!sm[c.s]) sm[c.s] = { id: c.s, name: c.sl || c.s, date: '', count: 0 }; });
  SETS = Object.values(sm).sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.id.localeCompare(b.id));
  const pal = ['#2f9e8f', '#b2563a', '#6a7fd1', '#9d6bb8', '#c0894a', '#4a9bc0', '#b84a6a'];
  SETS.forEach((s, i) => { s.i = i; s.c = SET_COL[s.id] || pal[i % pal.length]; });
  SETBY = {}; SETS.forEach(s => { SETBY[s.id] = s; });
  const grp = c => /^\d/.test(c.k.split('-')[1] || '') ? 0 : 1; /* prima i numeri, poi rune (R01), speciali (SP1) e token (T01) */
  cards.sort((a, b) => (SETBY[a.s].i - SETBY[b.s].i) || (grp(a) - grp(b)) || (a.no - b.no) || ((VORD[a.v] ?? 9) - (VORD[b.v] ?? 9)) || a.k.localeCompare(b.k));
  CARDS = cards; BY = {}; BYTP = {};
  cards.forEach((c, i) => { c.ix = i; BY[c.k] = c; if (c.tp) BYTP[c.tp] = c; });
  SETS.forEach(s => {
    const all = cards.filter(c => c.s === s.id);
    s.all = all.length;
    s.base = all.filter(c => c.v === 'base').length;
  });
  CAT = { updated: j.updated || '', from };
}

async function fetchJSON(url, opt) { const r = await fetch(url, opt); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }

/* catalogo scaricato dal telefono quando manca data/cards.json: galleria ufficiale Riot + Riftcodex per i promo */
async function fetchRiftcodex(progress) {
  const get = async url => { let err; for (let a = 0; a < 3; a++) { try { return await fetchJSON(url, { cache: 'no-store' }); } catch (e) { err = e; await sleep(600 * 2 ** a); } } throw err; };
  let riot = null, rc = null;
  try { riot = await RBCAT.fetchRiot(get); } catch (e) { /* galleria non raggiungibile */ }
  progress && progress(1, 2);
  try { rc = await RBCAT.fetchRiftcodex(get); } catch (e) { if (!riot) throw e; }
  progress && progress(2, 2);
  const { sets, cards } = RBCAT.build(riot || { cards: [], sets: [] }, rc);
  return { updated: todayStr(), sets, cards };
}

async function loadCatalog(progress) {
  try { const j = await fetchJSON('data/cards.json', { cache: 'no-cache' }); if (j.cards && j.cards.length) { applyCatalog(j, 'repo'); return true; } } catch (e) { /* nessun file di dati: uso Riftcodex */ }
  const cached = LS.get('riftbinder.cards', null);
  if (cached && cached.cards && cached.cards.length) {
    applyCatalog(cached, 'cache');
    const age = Date.now() - parseDay(cached.updated || '2000-01-01').getTime();
    if (age > 3 * 864e5 && navigator.onLine) fetchRiftcodex().then(j => { LS.set('riftbinder.cards', j); applyCatalog(j, 'riftcodex'); bus.emit('catalog'); }).catch(() => {});
    return true;
  }
  const j = await fetchRiftcodex(progress);
  LS.set('riftbinder.cards', j);
  applyCatalog(j, 'riftcodex');
  return true;
}

/* ---------- prezzi ---------- */
let PR = { cards: {}, sealed: [], usdEur: 0.92, updated: '' };
async function loadPrices() {
  try {
    const j = await fetchJSON('data/prices.json', { cache: 'no-cache' });
    PR = { cards: j.cards || {}, sealed: j.sealed || [], usdEur: +j.usdEur || 0.92, updated: j.updated || '', cmOk: !!j.cmGame };
    return true;
  } catch (e) { return false; }
}
const hasPrices = () => Object.keys(PR.cards).length > 0;
/* prezzo automatico di una copia in EUR, con la fonte usata */
function autoPrice(k, foil, kind = S.settings.kind, src = S.settings.src) {
  const p = PR.cards[k]; if (!p) return null;
  const rate = PR.usdEur || 0.92;
  const pick = (arr, i) => arr && arr[i] != null && arr[i] > 0 ? arr[i] : null;
  const fromSrc = (s, i) => {
    if (s === 'cm') { const v = kind === 'low' ? (pick(p.cl, i) ?? pick(p.cm, i)) : (pick(p.cm, i) ?? pick(p.cl, i)); return v != null ? { eur: v, src: 'cm' } : null; }
    const v = kind === 'low' ? (pick(p.tl, i) ?? pick(p.tm, i)) : (pick(p.tm, i) ?? pick(p.tl, i)); return v != null ? { eur: v * rate, usd: v, src: 'tcg' } : null;
  };
  const i = foil ? 1 : 0, other = src === 'cm' ? 'tcg' : 'cm';
  return fromSrc(src, i) || fromSrc(other, i) || (!foil ? (fromSrc(src, 1) || fromSrc(other, 1)) : null);
}
const lowPrice = (k, foil) => autoPrice(k, foil, 'low');
function unitPrice(k, foil) {
  const a = autoPrice(k, foil); if (a) return a.eur;
  const r = S.col[k]; if (!r) return 0;
  return +(foil ? (r.pf || r.p) : r.p) || 0;
}
const valOf = k => { const r = S.col[k]; return r ? (r.n || 0) * unitPrice(k, false) + (r.f || 0) * unitPrice(k, true) : 0; };
const marketOf = k => { const a = autoPrice(k, false); return a ? a.eur : 0; };
const chg7 = k => { const p = PR.cards[k]; return p && typeof p.d7 === 'number' ? p.d7 : null; };
const chg1 = k => { const p = PR.cards[k]; return p && typeof p.d1 === 'number' ? p.d1 : null; };
const sealedPrice = s => { const v = S.settings.kind === 'low' ? (s.tl || s.tm) : (s.tm || s.tl); return v ? v * (PR.usdEur || 0.92) : 0; };

function money(eur, opts = {}) {
  if (eur == null || isNaN(eur)) return '–';
  const usd = S.settings.cur === 'USD';
  const v = usd ? eur / (PR.usdEur || 0.92) : eur;
  return v.toLocaleString('it-IT', { style: 'currency', currency: usd ? 'USD' : 'EUR', minimumFractionDigits: opts.round || v >= 1000 ? 0 : 2, maximumFractionDigits: opts.round || v >= 1000 ? 0 : 2 });
}
const srcName = s => s === 'cm' ? 'Cardmarket' : 'TCGplayer';
const kindName = () => S.settings.src === 'cm' ? (S.settings.kind === 'low' ? 'prezzo minimo' : 'trend') : (S.settings.kind === 'low' ? 'prezzo minimo' : 'prezzo di mercato');

function collectionValue() {
  let v = 0, prev7 = 0, cp = 0, un = 0, foil = 0;
  for (const k in S.col) {
    if (!BY[k]) continue;
    const x = valOf(k), o = owned(k); v += x; cp += o; if (o) un++; foil += S.col[k].f || 0;
    const d = chg7(k); prev7 += d != null && d > -99 ? x / (1 + d / 100) : x;
  }
  for (const id in S.sealed) { const s = PR.sealed.find(z => String(z.id) === String(id)); if (s) { const x = sealedPrice(s) * S.sealed[id]; v += x; prev7 += x; } }
  return { v, prev7, cp, un, foil };
}

/* ---------- immagini ---------- */
const imgUrl = (c, w = 240) => {
  if (!c || !c.img || !/^https:\/\//.test(c.img)) return '';
  if (/rgpub\.io|sanity\.io/.test(c.img)) return c.img + (c.img.includes('?') ? '&' : '?') + 'w=' + w + '&fm=webp&q=78';
  return c.img;
};
const imgTag = (c, w, cls = '') => { const u = imgUrl(c, w); return u ? `<img loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="" class="${cls}${c.o === 'landscape' ? ' land' : ''}" src="${esc(u)}">` : ''; };
/* dissolvenza quando l'immagine è pronta; se non arriva resta il riquadro con il nome */
document.addEventListener('load', e => { const t = e.target; if (t instanceof HTMLImageElement) t.classList.add('ok'); }, true);
document.addEventListener('error', e => {
  const t = e.target; if (!(t instanceof HTMLImageElement)) return;
  if (t.closest('.im')) { t.remove(); return; }
  const cd = t.closest('.cd-img');
  if (cd) { cd.innerHTML = `<span style="position:absolute;inset:0;display:grid;place-items:center;padding:16px;text-align:center;font-weight:700;background:linear-gradient(160deg,#2a3a60,#0c1222)">${esc(t.alt || 'Immagine non disponibile')}</span>`; return; }
  t.style.visibility = 'hidden';
}, true);
const domDots = d => `<span class="doms">${(d && d.length ? d : ['Colorless']).map(x => `<i style="background:${DCOL[x] || DCOL.Colorless}" title="${esc(x)}"></i>`).join('')}</span>`;

/* ---------- toast ---------- */
let toastT;
function toast(msg) { const t = $('#toast'); if (!t) return; t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2400); }

/* ---------- navigazione a pagine (stile iOS) ---------- */
const nav = {
  tab: 'home', stack: [],
  show(tab) {
    if (tab === 'scan') { openScanner(); return; }
    this.clear();
    this.tab = tab;
    $$('#tabbar button').forEach(b => b.setAttribute('aria-current', b.dataset.tab === tab));
    $$('.view').forEach(v => { v.hidden = v.dataset.tab !== tab; });
    VIEWS[tab] && VIEWS[tab]();
    scrollTo(0, 0);
  },
  push(build, opts = {}) {
    const el = document.createElement('section');
    el.className = 'page';
    $('#stack').appendChild(el);
    const pg = { el, build, opts, off: [] };
    this.stack.push(pg);
    pg.render = () => { const y = el.scrollTop; build(el, pg); el.scrollTop = y; };
    build(el, pg);
    return pg;
  },
  pop(fromHistory) {
    const pg = this.stack.pop(); if (!pg) return;
    pg.off.forEach(f => f());
    pg.el.classList.add('out');
    setTimeout(() => pg.el.remove(), 180);
    /* nessuna voce di cronologia: l'app installata non ha il tasto indietro del browser */
    const top = this.stack[this.stack.length - 1];
    if (top) top.render(); else VIEWS[this.tab] && VIEWS[this.tab]();
  },
  clear() { while (this.stack.length) { const pg = this.stack.pop(); pg.off.forEach(f => f()); pg.el.remove(); } },
  refresh() { const top = this.stack[this.stack.length - 1]; if (top) top.render(); else VIEWS[this.tab] && VIEWS[this.tab](); }
};
const VIEWS = {};
let skipPop = 0;
addEventListener('popstate', () => {
  if (skipPop > 0) { skipPop--; return; }
  if (sheets.list.length) { sheets.close(true); return; }
  if (overlays.length) { overlays[overlays.length - 1](true); return; }
  if (nav.stack.length) nav.pop(true);
});
/* sovrapposizioni a schermo intero (scanner, contapunti): si chiudono con il gesto indietro */
const overlays = [];
const navBar = (title, actions = '') => `<div class="nav"><button class="back" data-back>${ICON.back}<span>Indietro</span></button><div class="acts">${actions}</div></div>${title ? `<h1 class="ptitle">${title}</h1>` : ''}`;
document.addEventListener('click', e => { if (e.target.closest('[data-back]')) nav.pop(); });

/* ---------- fogli dal basso ---------- */
const sheets = {
  list: [],
  open(html, opts = {}) {
    const bg = document.createElement('div');
    bg.className = 'sh-bg';
    bg.innerHTML = `<div class="sheet${opts.full ? ' full' : ''}" role="dialog" aria-modal="true"><div class="grab"></div>${opts.title ? `<div class="sh-h"><h2>${opts.title}</h2><button class="x" data-close aria-label="Chiudi">${ICON.x}</button></div>` : ''}<div class="sh-body"></div></div>`;
    const body = bg.querySelector('.sh-body');
    if (typeof html === 'string') body.innerHTML = html; else if (html) body.appendChild(html);
    $('#sheets').appendChild(bg);
    const sh = { bg, body, el: bg.querySelector('.sheet'), opts };
    this.list.push(sh);
    bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-close]')) this.close(); });
    let y0 = null;
    sh.el.addEventListener('touchstart', e => { y0 = sh.el.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
    sh.el.addEventListener('touchend', e => { if (y0 != null && e.changedTouches[0].clientY - y0 > 110) this.close(); y0 = null; }, { passive: true });
    return sh;
  },
  close(fromHistory) {
    const sh = this.list.pop(); if (!sh) return;
    sh.bg.classList.add('out');
    setTimeout(() => sh.bg.remove(), 170);
    sh.opts.onClose && sh.opts.onClose();
    bus.emit('sheetclose');
    /* nessuna voce di cronologia: l'app installata non ha il tasto indietro del browser */
  },
  top() { return this.list[this.list.length - 1]; }
};

/* finestra di conferma dentro l'app (niente confirm() di sistema) */
function ask(title, text, okLabel = 'Conferma', bad = false) {
  return new Promise(res => {
    let done = false;
    const sh = sheets.open(`<h2 style="font-size:20px;margin:4px 0 8px">${esc(title)}</h2><p class="mut" style="margin:0 0 16px">${esc(text)}</p><div class="row2"><button class="btn ghost" data-no>Annulla</button><button class="btn ${bad ? 'bad' : 'pri'}" data-ok>${esc(okLabel)}</button></div>`, { onClose: () => { if (!done) res(false); } });
    sh.body.querySelector('[data-ok]').onclick = () => { done = true; res(true); sheets.close(); };
    sh.body.querySelector('[data-no]').onclick = () => { done = true; res(false); sheets.close(); };
  });
}

/* ---------- grafici ---------- */
/* linea con area: valori, etichette; si ridisegna alla larghezza reale */
function lineChart(box, vals, opts = {}) {
  box.innerHTML = '<svg></svg>';
  const svg = box.firstChild;
  const pts = vals.map((v, i) => [i, v]).filter(p => p[1] != null);
  if (pts.length < 2) { box.innerHTML = `<div class="mut" style="display:grid;place-items:center;height:100%;font-size:14px;text-align:center">${opts.empty || 'Storico non ancora disponibile'}</div>`; return; }
  const draw = () => {
    const W = box.clientWidth || 300, H = box.clientHeight || 110, P = 4;
    const ys = pts.map(p => p[1]); let mn = Math.min(...ys), mx = Math.max(...ys);
    if (mx - mn < 1e-9) { mx += 1; mn -= 1; }
    const X = i => P + (i - pts[0][0]) / ((pts[pts.length - 1][0] - pts[0][0]) || 1) * (W - 2 * P);
    const Y = v => P + (1 - (v - mn) / (mx - mn)) * (H - 2 * P - 14) + 2;
    const col = opts.color || (ys[ys.length - 1] >= ys[0] ? 'var(--up)' : 'var(--down)');
    const d = pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('');
    const gid = 'g' + Math.random().toString(36).slice(2, 7);
    const lab = opts.labels ? `<text x="${P}" y="${H - 1}" font-size="11" fill="var(--dim)">${esc(opts.labels[0] || '')}</text><text x="${W - P}" y="${H - 1}" font-size="11" fill="var(--dim)" text-anchor="end">${esc(opts.labels[1] || '')}</text>` : '';
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".35"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>
      <path d="${d}L${X(pts[pts.length - 1][0]).toFixed(1)} ${H - 14}L${X(pts[0][0]).toFixed(1)} ${H - 14}Z" fill="url(#${gid})"/>
      <path d="${d}" fill="none" stroke="${col}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="${X(pts[pts.length - 1][0]).toFixed(1)}" cy="${Y(pts[pts.length - 1][1]).toFixed(1)}" r="3.5" fill="${col}"/>${lab}`;
  };
  draw();
  const ro = new ResizeObserver(draw); ro.observe(box);
}

/* ---------- download e condivisione ---------- */
async function shareOrDownload(name, data, type) {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  try {
    const file = new File([blob], name, { type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return true; }
  } catch (e) { if (e && e.name === 'AbortError') return false; }
  try {
    const u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000); return true;
  } catch (e) { toast('Download non disponibile'); return false; }
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); toast('Copiato'); return true; }
  catch (e) { toast('Copia non riuscita'); return false; }
}

/* Riftbinder — costruzione del catalogo carte, condivisa da app (script classico) e update.mjs (Node).
   Fonte principale: galleria ufficiale Riot (content.publishing.riotgames.com).
   Riftcodex serve per i set promo che la galleria non ha (OPP, PR, JDG…), per il testo di colore
   e per gli id TCGplayer. Tutto finisce in RBCAT sull'oggetto globale. */
(function (G) {
  'use strict';
  const RIOT = 'https://content.publishing.riotgames.com/publishing-content/v2.0/public/channel/riftbound_website/list/';
  const RC = 'https://api.riftcodex.com';
  /* ultimo pezzo del riftbound_id = numero di carte del set di origine */
  const ORIGIN = { '298': 'OGN', '024': 'OGS', '221': 'SFD', '219': 'UNL', '166': 'VEN', '167': 'RAD' };

  const normRid = rid => String(rid || '').toLowerCase().replace(/-star(?=-|$)/, '*');
  /* chiave stabile della carta: OGN-030, OGN-030a, UNL-229*, VEN-R01, RAD-R01a, UNL-T04;
     i promo con numero di un altro set portano il set d'origine: OPP-001-OGN; le versioni Metal finiscono con m */
  const keyOf = (rid, name) => {
    const p = normRid(rid).split('-');
    const set = (p[0] || '').toUpperCase();
    let mid = (p[1] || '').toUpperCase();
    mid = mid.replace(/^(\D*)(\d+)/, (m, a, b) => a + (a ? b : b.padStart(3, '0')));
    mid = mid.replace(/(\d)([A-Z])$/, (m, d, l) => d + l.toLowerCase());
    let k = set + '-' + mid;
    const o = ORIGIN[p[2]];
    if (o && o !== set) k += '-' + o;
    if (/\(metal\)/i.test(name || '')) k += 'm';
    return k;
  };
  /* nome senza le note tra parentesi in fondo: "Annie, Dark Child (Starter)" -> "Annie, Dark Child" */
  const baseName = n => { let s = String(n || '').trim(), t; while ((t = s.replace(/\s*\([^()]*\)\s*$/, '')) !== s && t) s = t; return s; };
  /* Riftcodex scrive "Annie - Fiery", la galleria ufficiale, TCGplayer e Cardmarket "Annie, Fiery" */
  const commaName = n => String(n || '').replace(/^([^,()]+?) - /, '$1, ');
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  /* testo HTML della carta -> testo semplice con gli a capo, simboli leggibili */
  const cardText = h => String(h || '')
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>\s*<p[^>]*>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#0?39;|&#x27;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    .replace(/:rb_energy_(\d+):/g, '[$1]').replace(/:rb_might:/g, '⚔').replace(/:rb_exhaust:/g, '⟳')
    .replace(/:rb_rune_rainbow:/g, '[runa]').replace(/:rb_rune_(\w+):/g, (m, d) => '[' + cap(d) + ']').replace(/:rb_(\w+):/g, '[$1]')
    .replace(/\[NO TEXT\]/gi, '').replace(/\n{3,}/g, '\n\n').trim();
  const lab = x => (x && x.value && x.value.label) || '';
  const num = x => (x && x.value && x.value.id != null && x.value.id !== '') ? +x.value.id : null;

  /* una carta della galleria ufficiale */
  function fromRiot(c, ctx) {
    const rid = normRid(c.id), set = lab(c.set).length ? c.set.value.id.toUpperCase() : rid.split('-')[0].toUpperCase();
    const mid = rid.split('-')[1] || '', rc = ctx.rc[rid];
    const types = ((c.cardType || {}).type || []).map(x => x.label), sups = ((c.cardType || {}).superType || []).map(x => x.label);
    const hint = ctx.hint ? ctx.hint(set, c) : {};
    const t = types[0] || (rc && rc.classification.type) || hint.type || (c.might ? 'Unit' : 'Spell');
    let st = sups[0] || '';
    if (!st && rc && ['Signature', 'Token'].includes(rc.classification.supertype)) st = rc.classification.supertype;
    if (!st && t === 'Rune') st = 'Basic';
    const tags = rc && rc.tags && rc.tags.length ? rc.tags : ((c.tags || {}).tags || []);
    let n = c.name; const sub = c.subtitle || '';
    if (t === 'Legend') { const ch = tags.find(x => ctx.champs.has(x)) || tags[0]; if (ch && ch !== c.name) n = ch + ', ' + c.name; if (sub) n += ' (' + sub + ')'; }
    else if (st === 'Champion' && sub) n = c.name + ', ' + sub;
    let v = 'base';
    if (mid.includes('*')) v = 'sig';
    else if (/^(r?\d+)[a-z]$/.test(mid)) v = 'alt';
    else if (/^sp\d/.test(mid)) v = 'show';
    else if (/^t\d/.test(mid) || st === 'Token') v = 'token';
    else if (/^\d+$/.test(mid) && ctx.max[set] && +mid > ctx.max[set]) v = 'over';
    else if (t === 'Rune') v = 'rune';
    const tx = [cardText(((c.text || {}).richText || {}).body), cardText(((c.effect || {}).richText || {}).body)].filter(Boolean).join('\n');
    return {
      k: keyOf(rid, n), rid, n, bn: baseName(n), s: set, sl: lab(c.set), no: c.collectorNumber,
      t, st, r: lab(c.rarity), d: ((c.domain || {}).values || []).map(x => x.label),
      e: num(c.energy), m: num(c.might), p: num(c.power),
      tx, fl: (rc && rc.text && rc.text.flavour) || '', a: ((c.illustrator || {}).values || []).map(x => x.label).join(' & '),
      tg: tags, img: (c.cardImage || {}).url || '', o: c.orientation || 'portrait', v,
      tp: (rc && rc.tcgplayer_id) || hint.tp || ''
    };
  }

  /* una carta di Riftcodex (solo per i set che la galleria non ha) */
  function fromRiftcodex(c) {
    const m = c.metadata || {}, cl = c.classification || {}, at = c.attributes || {}, md = c.media || {}, tx = c.text || {};
    const t = cl.type || '', st = cl.supertype || '', rid = normRid(c.riftbound_id);
    const n = commaName(c.name);
    let v = 'base';
    if (m.signature) v = 'sig'; else if (m.overnumbered) v = 'over'; else if (m.alternate_art) v = 'alt';
    else if (/\(metal\)/i.test(c.name)) v = 'metal';
    else if (t === 'Token' || st === 'Token') v = 'token'; else if (t === 'Rune') v = 'rune';
    return {
      k: keyOf(rid, c.name), rid, n, bn: baseName(n), s: String((c.set || {}).set_id || '').toUpperCase(), sl: (c.set || {}).label || '',
      no: c.collector_number, t, st, r: cl.rarity || '', d: cl.domain || [], e: at.energy, m: at.might, p: at.power,
      tx: cardText(tx.rich || tx.plain), fl: tx.flavour || '', a: md.artist || '', tg: c.tags || [], img: md.image_url || '', o: c.orientation || 'portrait', v, tp: c.tcgplayer_id || ''
    };
  }

  /* Riftcodex ha copie doppie (anteprima + definitiva): tengo la più recente per ogni carta */
  function dedupeRiftcodex(items) {
    const by = {};
    items.forEach(c => {
      const id = normRid(c.riftbound_id) + (/\(metal\)/i.test(c.name) ? '|m' : '');
      const old = by[id], u = (c.metadata || {}).updated_on || '';
      if (!old || u > ((old.metadata || {}).updated_on || '')) by[id] = c;
    });
    return Object.values(by);
  }

  /* riot: {cards, sets} della galleria; rc: {cards, sets} di Riftcodex (può mancare); hint(set, card) -> {type, tp} */
  function build(riot, rc, opt = {}) {
    const rcCards = dedupeRiftcodex((rc && rc.cards) || []);
    const rcBy = {}; rcCards.forEach(c => { if (!/\(metal\)/i.test(c.name)) rcBy[normRid(c.riftbound_id)] = c; });
    const riotSets = (riot.sets || []).map(s => ({ id: String(s.id).toUpperCase(), name: s.name, max: s.collectorNumberMax || 0 }));
    const inRiot = new Set(riotSets.map(s => s.id));
    const max = {}; riotSets.forEach(s => { max[s.id] = s.max; });
    const champs = new Set((riot.cards || []).filter(c => ((c.cardType || {}).superType || []).some(x => x.label === 'Champion')).map(c => c.name));
    const ctx = { rc: rcBy, max, champs, hint: opt.hint };
    const riotIds = new Set(), cards = [];
    (riot.cards || []).forEach(c => { const id = normRid(c.id); if (riotIds.has(id)) return; riotIds.add(id); cards.push(fromRiot(c, ctx)); });
    /* da Riftcodex: i set che la galleria non ha e le singole carte che le mancano */
    rcCards.forEach(c => { const s = String((c.set || {}).set_id || '').toUpperCase(); if (s && (!inRiot.has(s) || !riotIds.has(normRid(c.riftbound_id)))) cards.push(fromRiftcodex(c)); });
    const seen = {};
    const out = cards.filter(c => c.k && c.s).map(c => { if (seen[c.k]) { let i = 2; while (seen[c.k + '~' + i]) i++; c.k += '~' + i; } seen[c.k] = 1; return c; });
    const rcSets = {}; ((rc && rc.sets) || []).forEach(s => { rcSets[String(s.set_id).toUpperCase()] = s; });
    const have = new Set(out.map(c => c.s));
    const sets = [];
    const addSet = (id, name) => {
      const r = rcSets[id] || {};
      sets.push({ id, name: name || r.name || id, date: String(r.published_on || (opt.dates || {})[id] || '').slice(0, 10), count: out.filter(c => c.s === id).length, tcg: r.tcgplayer_id || null, cm: [].concat(r.cardmarket_id || []).filter(Boolean).map(String) });
    };
    riotSets.forEach(s => { if (have.has(s.id)) addSet(s.id, s.name); });
    Object.keys(rcSets).forEach(id => { if (have.has(id) && !inRiot.has(id)) addSet(id, rcSets[id].name); });
    return { sets, cards: out };
  }

  /* download: fetchJSON(url) -> json; usato dal browser e da update.mjs */
  async function fetchRiot(fetchJSON, progress) {
    const q = (list, from) => `${RIOT}${list}?locale=en_US&from=${from}&limit=200`;
    const sets = (await fetchJSON(q('riftbound_gallery_sets', 0))).data || [];
    /* blocchi grandi: con pagine da 200 la galleria ripete alcune carte e ne salta altre */
    const N = 2000, first = await fetchJSON(q('riftbound_gallery_cards', 0).replace('limit=200', 'limit=' + N));
    const cards = [...(first.data || [])];
    const total = (first.metadata || {}).totalItems || cards.length, pages = Math.ceil(total / N);
    progress && progress(1, pages);
    for (let p = 1; p < pages; p++) { const j = await fetchJSON(q('riftbound_gallery_cards', p * N).replace('limit=200', 'limit=' + N)); cards.push(...(j.data || [])); progress && progress(p + 1, pages); }
    return { sets, cards };
  }
  async function fetchRiftcodex(fetchJSON, progress) {
    const all = async path => {
      const out = []; let page = 1, pages = 1;
      do { const j = await fetchJSON(`${RC}${path}${path.includes('?') ? '&' : '?'}page=${page}&size=100`); out.push(...(j.items || [])); pages = Math.min(j.pages || 1, 60); progress && progress(page, pages); page++; } while (page <= pages);
      return out;
    };
    return { sets: await all('/sets'), cards: await all('/cards?sort=collector_number') };
  }

  G.RBCAT = { keyOf, baseName, normRid, cardText, build, fetchRiot, fetchRiftcodex, dedupeRiftcodex, ORIGIN };
})(typeof globalThis !== 'undefined' ? globalThis : this);

'use strict';
/* Longbox: Magic + Riftbound collection. Everything you enter is stored on this phone only. */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const dayOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayAdd = (s, n) => { const [y, m, d] = s.split('-').map(Number); return dayOf(new Date(y, m - 1, d + n)); };
const sum = (a, f) => a.reduce((t, x) => t + f(x), 0);
const DEMO = window.DEMO || null;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

const ICON = {
  box: '<path d="M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9"/>', chart: '<path d="M4 19h16M5 15l4-5 4 3 6-8"/>',
  ring: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5V12l6 6"/>', heart: '<path d="M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20z"/>',
  pen: '<path d="M4 20l1.2-4.5L16.5 4.2a1.8 1.8 0 0 1 2.6 0l.7.7a1.8 1.8 0 0 1 0 2.6L8.5 18.8z"/>', plus: '<path d="M12 5v14M5 12h14"/>', back: '<path d="M15 5l-7 7 7 7"/>',
  more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.4"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', minus: '<path d="M5 12h14"/>', flip: '<path d="M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5"/>'
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;

const GAMES = { mtg: 'Magic', rift: 'Riftbound' };
const FORMATS = { // name: main deck size
  mtg: { Commander: 100, Standard: 60, Pioneer: 60, Modern: 60, Legacy: 60, Vintage: 60, Pauper: 60, Premodern: 60, Brawl: 60, 'Pauper Commander': 100, Oathbreaker: 60, Limited: 40, Casual: 60 },
  rift: { 'Standard 1v1': 56, '2v2': 56, 'Free for all': 56, Limited: 41, Casual: 56 }
};
const LANGS = { en: 'English', ja: 'Japanese', zhs: 'Chinese (Simplified)', zht: 'Chinese (Traditional)', fr: 'French', de: 'German', it: 'Italian', es: 'Spanish', pt: 'Portuguese', ko: 'Korean', ru: 'Russian' };
const FINS = { normal: 'Non-foil', foil: 'Foil', etched: 'Etched foil' };
const CONDS = ['NM', 'LP', 'MP', 'HP', 'DMG'];
// background, second tone, text
const HUES = [['#2747b8', '#1b2f80', '#fff'], ['#e2c67e', '#c5a255', '#241c10'], ['#7c3046', '#54202f', '#fff'], ['#f0e4d2', '#d3c2a9', '#241c10'], ['#6a5b1f', '#483d12', '#fff'], ['#b75526', '#833814', '#fff'], ['#77a7d9', '#4f82b8', '#10202f'], ['#4d4450', '#322c36', '#fff']];

/* ---------- saving ---------- */
const FRESH = () => ({ v: 1, cur: 'CAD', rate: null, folders: [], cards: [], px: {}, hist: {}, tops: {}, events: [], last: 0, view: 'swipe', sort: 'type' });
let S = FRESH(), dbp, saveT;
const idb = () => dbp ??= new Promise((ok, no) => { const r = indexedDB.open('longbox', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const kv = async (mode, fn) => { const t = (await idb()).transaction('kv', mode), q = fn(t.objectStore('kv')); return new Promise((ok, no) => { t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };
let saveBad = false;
async function saveNow() {
  clearTimeout(saveT); saveT = 0;
  try { await kv('readwrite', s => s.put(S, 'state')); saveBad = false; }
  catch (e) { if (!saveBad && !DEMO) toast('Could not save on this phone. Free some storage, then try again.'); saveBad = true; }
}
const save = () => { clearTimeout(saveT); saveT = setTimeout(saveNow, 250); };
addEventListener('pagehide', () => saveT && saveNow());
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (saveT) saveNow(); } else refresh(); });

/* ---------- money + price history ---------- */
const pk = c => `${c.game}:${c.ppid}:${c.fin}`;
const px = c => S.px[pk(c)] ?? null;
const cad = () => S.cur === 'CAD' && S.rate;
const money = (usd, plain) => {
  if (usd == null) return 'No price';
  const n = cad() ? usd * S.rate.v : usd;
  return (n < 0 && !plain ? '-' : '') + '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};
function track(key, usd) {
  if (usd == null || !isFinite(usd)) return;
  S.px[key] = usd;
  const h = S.hist[key] ??= [], t = dayOf(), l = h[h.length - 1];
  if (l && l[0] === t) l[1] = usd; else if (!l || l[1] !== usd) h.push([t, usd]);
}
const mine = c => c.folder !== 'wish' && c.own;
const inScope = id => S.cards.filter(c => c.folder !== 'wish' && (id === 'all' || c.folder === id));
const worth = cs => sum(cs, c => c.own ? (px(c) ?? 0) * c.qty : 0);
// Value over time of the cards held now. Before a card's first known price its first price is used,
// so adding a card never looks like a market gain.
function series(cards, days) {
  const own = cards.filter(c => c.own && S.hist[pk(c)]?.length), today = dayOf();
  if (!own.length) return [];
  let start = own.reduce((m, c) => { const d = S.hist[pk(c)][0][0]; return d < m ? d : m; }, today);
  if (days) { const lim = dayAdd(today, -days); if (lim > start) start = lim; }
  const at = own.map(() => 0), out = [];
  for (let d = start; d <= today; d = dayAdd(d, 1)) {
    let v = 0;
    own.forEach((c, i) => { const h = S.hist[pk(c)]; while (at[i] + 1 < h.length && h[at[i] + 1][0] <= d) at[i]++; v += h[at[i]][1] * c.qty; });
    out.push([d, v]);
  }
  return out;
}
const delta = s => s.length < 2 ? null : { v: s[s.length - 1][1] - s[0][1], p: s[0][1] ? (s[s.length - 1][1] / s[0][1] - 1) * 100 : 0 };
const deltaHtml = d => !d ? '' : Math.abs(d.v) < .005 ? '<span class="dim">No change</span>' : `<span class="num ${d.v > 0 ? 'up' : 'down'}">${d.v > 0 ? '▲ Up' : '▼ Down'} ${money(Math.abs(d.v))} (${Math.abs(d.p).toFixed(1)}%)</span>`;

/* ---------- card data: Scryfall for Magic, the daily file for Riftbound ---------- */
let gate = Promise.resolve();
const scry = (path, body) => { // one request at a time, two a second, as Scryfall asks
  const run = async () => {
    for (let i = 0; ; i++) {
      const r = await fetch(path.startsWith('http') ? path : 'https://api.scryfall.com' + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
      await sleep(520);
      if (r.status === 429 && i < 2) { await sleep(31000); continue; }
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('Scryfall ' + r.status);
      return r.json();
    }
  };
  const p = gate.then(run, run); gate = p.catch(() => {}); return p;
};
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
function fromScry(c) {
  const f = c.card_faces || [], im = c.image_uris || f[0]?.image_uris || {}, t = [], fx = c.frame_effects || [], pt = c.promo_types || [], n = x => x == null ? null : +x;
  if (c.promo || c.set_type === 'promo') t.push('Promo');
  if (c.border_color === 'borderless') t.push('Borderless');
  if (fx.includes('extendedart')) t.push('Extended art');
  if (fx.includes('showcase')) t.push('Showcase');
  if (c.full_art && c.border_color !== 'borderless') t.push('Full art');
  if (pt.includes('serialized')) t.push('Serialized');
  if (c.frame === '1997' && c.released_at > '2010') t.push('Retro frame');
  const prices = { normal: n(c.prices?.usd), foil: n(c.prices?.usd_foil), etched: n(c.prices?.usd_etched) };
  const fins = (c.finishes || ['nonfoil']).map(x => x === 'nonfoil' ? 'normal' : x).filter(x => FINS[x]);
  return { game: 'mtg', pid: c.id, oid: c.oracle_id || f[0]?.oracle_id || c.name, name: c.name, set: c.set.toUpperCase(), setName: c.set_name, num: c.collector_number, rarity: cap(c.rarity), artist: c.artist || '', type: (c.type_line || '').split(' // ')[0], img: im.normal || '', th: im.small || '', back: c.image_uris ? '' : f[1]?.image_uris?.normal || '', tags: t, fins: fins.length ? fins : ['normal'], prices, lang: c.lang || 'en', date: c.released_at };
}
let rift = null, riftInfo = '';
async function loadRift(force) {
  if (rift && !force) return rift;
  if (DEMO) return rift = [];
  try {
    const r = await fetch('data/riftbound.json', { cache: 'no-cache' });
    if (!r.ok) throw 0;
    const d = await r.json();
    if (d.cad?.v > 0 && (!S.rate || d.cad.d > S.rate.d)) S.rate = d.cad;
    riftInfo = d.updated;
    rift = d.cards.map(c => ({ game: 'rift', pid: c.id, oid: c.n.toLowerCase(), name: c.n, set: c.s, setName: c.sn, num: c.num, rarity: c.r, artist: c.a, type: c.ty, img: c.img, th: c.th, back: '', tags: c.t, fins: ['normal', 'foil'].filter(f => f in c.p).length ? ['normal', 'foil'].filter(f => f in c.p) : ['normal'], prices: c.p, lang: 'en', date: c.d }));
  } catch { rift = null; throw new Error('rift'); }
  return rift;
}
const flat = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
// how far a Riftbound printing is from the ordinary version, so plain names default to the ordinary card
const fancy = p => p.tags.length + (/showcase|promo/i.test(p.rarity) ? 5 : 0) + (/promo|bundle/i.test(p.setName) ? 5 : 0);
async function find(game, q) { // one result per card name
  if (DEMO) { const seen = {}; return DEMO.prints.filter(p => p.game === game && flat(p.name).includes(flat(q)) && !seen[p.oid] && (seen[p.oid] = 1)); }
  if (game === 'mtg') { const r = await scry(`/cards/search?q=${encodeURIComponent(q + ' game:paper')}&unique=cards&order=name`); return (r?.data || []).slice(0, 40).map(fromScry); }
  const all = await loadRift(), w = flat(q).split(' '), seen = new Map();
  for (const p of all) { const hay = flat(p.name + ' ' + p.set + ' ' + p.num); if (w.every(x => hay.includes(x)) && (!seen.has(p.oid) || fancy(p) < fancy(seen.get(p.oid)))) seen.set(p.oid, p); }
  return [...seen.values()].slice(0, 40);
}
const printCache = {};
async function printsOf(c) {
  const k = c.game + c.oid;
  if (printCache[k]) return printCache[k];
  let l = [];
  if (DEMO) l = DEMO.prints.filter(p => p.game === c.game && p.oid === c.oid);
  else if (c.game === 'mtg') {
    let u = `/cards/search?q=${encodeURIComponent(`oracleid:${c.oid} game:paper`)}&unique=prints&order=released`;
    for (let i = 0; u && i < 4; i++) { const r = await scry(u); if (!r) break; l.push(...r.data.map(fromScry)); u = r.has_more ? r.next_page : ''; }
  } else l = (await loadRift()).filter(p => p.oid === c.oid).sort((a, b) => a.date < b.date ? 1 : -1);
  let top = null;
  for (const p of l) for (const f of p.fins) if (p.prices[f] != null && (!top || p.prices[f] > top.usd)) top = { k: `${p.game}:${p.pid}:${f}`, usd: p.prices[f], label: [p.setName, ...p.tags, FINS[f]].join(', ') };
  if (l.length) S.tops[c.game + ':' + c.oid] = { ...(top || { k: '' }), d: dayOf() };
  return printCache[k] = l;
}
const topOf = c => S.tops[c.game + ':' + c.oid];
const isMax = c => c.maxed ?? (!!topOf(c)?.k && topOf(c).k === pk(c));
function usePrint(c, p, fin) {
  for (const k of ['game', 'pid', 'oid', 'name', 'set', 'setName', 'num', 'rarity', 'artist', 'type', 'img', 'th', 'back', 'tags', 'fins', 'lang']) c[k] = p[k];
  c.ppid = p.pid; c.est = false; c.typed = false;
  c.fin = p.fins.includes(fin || c.fin) ? fin || c.fin : p.fins[0];
  for (const f of p.fins) if (p.prices[f] != null) S.px[`${p.game}:${p.pid}:${f}`] = p.prices[f];
  return c;
}
const blank = (p, folder) => usePrint({ id: uid(), folder, qty: 1, own: folder !== 'wish', signed: 0, side: false, cond: 'NM', added: Date.now() }, p);

let busy = false;
async function refresh(force) {
  if (DEMO || busy || (!force && Date.now() - S.last < 6 * 36e5)) return;
  busy = true; let bad = '';
  try {
    try { const r = await (await fetch('https://api.frankfurter.dev/v2/rate/usd/cad')).json(); if (r.rate > 0) S.rate = { v: r.rate, d: r.date }; } catch {}
    try {
      const m = new Map((await loadRift(true)).map(p => [p.pid, p]));
      for (const c of S.cards) if (c.game === 'rift') { const p = m.get(c.ppid); if (p) { track(pk(c), p.prices[c.fin]); if (p.artist && (!c.artist || c.typed)) { c.artist = p.artist; c.typed = false; } } }
    } catch { if (S.cards.some(c => c.game === 'rift')) bad = 'Riftbound'; }
    const want = {}; for (const c of S.cards) if (c.game === 'mtg') (want[c.ppid] ??= new Set()).add(c.fin);
    const ids = Object.keys(want);
    for (let i = 0; i < ids.length; i += 75) {
      try { for (const x of (await scry('/cards/collection', { identifiers: ids.slice(i, i + 75).map(id => ({ id })) }))?.data || []) { const p = fromScry(x); for (const f of want[p.pid] || []) track(`mtg:${p.pid}:${f}`, p.prices[f]); } }
      catch { bad = bad ? 'Some' : 'Magic'; break; }
    }
    if (!bad) S.last = Date.now();
    const live = new Set(S.cards.map(pk)); for (const o of [S.px, S.hist]) for (const k in o) if (!live.has(k)) delete o[k];
    save(); if (!sheetOpen()) draw();
    if (force) toast(bad ? `${bad} prices could not be updated. Check your signal and try again.` : 'Prices updated');
    fillTops();
  } finally { busy = false; }
}
let filling = false;
async function fillTops() { // finds the priciest version of each card, slowly, in the background
  if (filling || DEMO) return; filling = true;
  try {
    const old = dayAdd(dayOf(), -7), todo = {};
    for (const c of S.cards) if (c.folder !== 'wish' && !(topOf(c)?.d > old)) todo[c.game + c.oid] = c;
    let n = 0;
    for (const c of Object.values(todo)) { await printsOf(c); if (++n % 10 === 0) { save(); if (tab === 'done' && !sheetOpen()) draw(); } }
    if (n) { save(); if (tab === 'done' && !sheetOpen()) draw(); }
  } catch {} finally { filling = false; }
}

/* ---------- drawing cards ---------- */
const hue = i => HUES[i] || HUES[0];
const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
function pills(c, o = {}) {
  const p = [];
  if (c.signed) p.push(`<span class="pill sign">${ic('pen')}Signed${c.qty > 1 ? ` ${c.signed}/${c.qty}` : ''}</span>`);
  if (!c.own && c.folder !== 'wish') p.push('<span class="pill needp">Need it</span>');
  if (c.fin !== 'normal') p.push(`<span class="pill foil">${c.fin === 'foil' ? 'Foil' : 'Etched'}</span>`);
  if (c.tags?.length) p.push(`<span class="pill">${esc(c.tags[0])}</span>`);
  if (c.lang !== 'en') p.push(`<span class="pill">${esc(c.lang.toUpperCase())}</span>`);
  if (c.cond && c.cond !== 'NM' && c.own) p.push(`<span class="pill cond">${esc(c.cond)}</span>`);
  return p.join('');
}
function face(c, o = {}) {
  const h = hue(hash(c.oid) % HUES.length), src = o.small ? c.th || c.img : c.img || c.th;
  return `<span class="face"><span class="text" style="--h1:${h[0]};--h2:${h[1]};color:${h[2]}"><b>${esc(c.name)}</b><span class="art"></span><span>${esc(c.type || '')}</span><span>${esc(c.artist || 'Artist not listed')}</span><span>${esc(c.set)} ${esc(c.num)}</span></span>${src ? `<img ${o.now ? '' : 'loading="lazy"'} decoding="async" alt="${esc(c.name)}" src="${esc(src)}" data-alt="${esc(c.th || '')}">` : ''}</span>`;
}
const cardHtml = (c, o = {}) => `<span class="card ${!c.own && c.folder !== 'wish' && !o.plain ? 'need' : ''} ${o.mini ? 'mini' : ''}">${face(c, o)}${o.plain ? '' : `<span class="pills">${pills(c)}</span>`}</span>`;
document.addEventListener('error', e => { const i = e.target; if (i.tagName !== 'IMG') return; if (i.dataset.alt && i.src !== i.dataset.alt) { i.src = i.dataset.alt; i.dataset.alt = ''; } else i.remove(); }, true);
document.addEventListener('load', e => { const i = e.target; if (i.tagName === 'IMG' && i.naturalWidth > i.naturalHeight) i.classList.add('land'); }, true);

/* ---------- screens ---------- */
let tab = 'vault', folderId = null, eventId = null, scope = 'all', range = 30, ring = 'own', vf = 'all', filter = '', reelAt = 0, wheelAt = 0;
const folder = id => S.folders.find(f => f.id === id);
const TABS = [['vault', 'box', 'Vault'], ['chart', 'chart', 'Value'], ['done', 'ring', 'Progress'], ['wish', 'heart', 'Wishlist'], ['sign', 'pen', 'Signing']];
const curBtn = () => `<button class="cur" data-a="cur" aria-label="Currency, now ${S.cur}. Tap to switch"><b class="${S.cur === 'USD' ? 'on' : ''}">USD</b><b class="${S.cur === 'CAD' ? 'on' : ''}">CAD</b></button>`;
const chip = (a, v, t, on, x = '') => `<button class="chip ${on ? 'on' : ''}" data-a="${a}" data-v="${esc(v)}" aria-pressed="${!!on}">${x}${esc(t)}</button>`;
const dot = f => `<i class="dot" style="background:${hue(f.hue)[0]}"></i>`;
const scopes = a => `<div class="chips">${chip(a, 'all', 'Everything', scope === 'all')}${S.folders.map(f => chip(a, f.id, f.name, scope === f.id, dot(f))).join('')}</div>`;
const fan = (t, p, b = '') => `<div class="empty"><div class="fan" aria-hidden="true">${[1, 5, 2, 0, 3].map((h, i) => `<i style="background:linear-gradient(155deg,${HUES[h][0]},${HUES[h][1]});transform:rotate(${(i - 2) * 13}deg)"></i>`).join('')}</div><h2>${t}</h2><p>${p}</p>${b}</div>`;
const head = (title, right = '', back) => { $('#top').innerHTML = `${back ? `<button class="round" data-a="${back}" aria-label="Back">${ic('back')}</button>` : ''}<h1 class="grow cut">${esc(title)}</h1>${right}${curBtn()}`; };

function draw() {
  if (scope !== 'all' && !folder(scope)) scope = 'all';
  const keep = $('#main').scrollTop, m = $('#main'); m.className = '';
  $('#tabs').innerHTML = TABS.map(([k, i, t]) => `<button data-a="tab" data-v="${k}" class="${tab === k ? 'on' : ''}" ${tab === k ? 'aria-current="page"' : ''}>${ic(i)}${t}</button>`).join('');
  ({ vault: folderId && folder(folderId) ? drawFolder : drawVault, chart: drawChart, done: drawDone, wish: drawWish, sign: eventId && S.events.find(e => e.id === eventId) ? drawEvent : drawSign })[tab](m);
  if (!m.classList.contains('fix')) m.scrollTop = keep;
}
const go = fn => { const run = () => { fn(); draw(); }; document.startViewTransition && !calm ? document.startViewTransition(run) : run(); };

function drawVault(m) {
  folderId = null;
  head('Longbox', `<button class="round" data-a="settings" aria-label="Settings and backup">${ic('more')}</button>`);
  if (!S.folders.length) return m.innerHTML = fan('Start with one folder', 'Make a deck with its format, or a folder for loose cards. Then add cards by name or paste a whole list.', `<button class="btn main" data-a="newFolder">${ic('plus')}New folder</button><button class="btn" data-a="settings">Restore a backup</button>`);
  const show = S.folders.filter(f => vf === 'all' || f.kind === vf || f.game === vf);
  m.className = 'fix';
  m.innerHTML = `<div class="total"><span class="big num">${money(worth(inScope('all')))}</span><span class="sm">${deltaHtml(delta(series(inScope('all'), 30)))}</span></div>${DEMO ? '<p class="dim sm">Preview with sample cards and made-up prices</p>' : ''}
  <div class="chips">${[['all', 'All'], ['deck', 'Decks'], ['loose', 'Loose cards'], ['mtg', 'Magic'], ['rift', 'Riftbound']].map(([v, t]) => chip('vf', v, t, vf === v)).join('')}<button class="chip" data-a="newFolder">${ic('plus')}New</button></div>
  <div class="wheel" id="wheel"><ul>${show.map((f, i) => {
    const cs = inScope(f.id), h = hue(f.hue), n = sum(cs.filter(c => c.own), c => c.qty), cover = cs.find(c => c.id === f.cover) || [...cs].sort((a, b) => (px(b) ?? 0) - (px(a) ?? 0))[0];
    return `<li><button class="folder" data-a="open" data-v="${f.id}" data-i="${i}" style="background:linear-gradient(170deg,${h[0]},${h[1]});color:${h[2]}"><span class="t"><h2>${esc(f.name)}</h2><span>${f.kind === 'deck' ? esc(f.format) + ' deck' : 'Loose cards'}</span><span class="big num" style="font-size:21px;font-weight:600;margin-top:5px">${money(worth(cs))}</span><span class="foot"><span class="tag">${GAMES[f.game]}</span><span class="tag">${n} card${n === 1 ? '' : 's'}</span></span></span>${cover ? `<span class="pic">${cardHtml(cover, { plain: 1, small: 1 })}</span>` : ''}<span class="shade"></span></button></li>`;
  }).join('')}</ul>${show.length ? '' : '<p class="dim" style="text-align:center">No folders of that kind yet.</p>'}</div>`;
  const w = $('#wheel'), fit = () => { const p = Math.max(56, (w.clientHeight - 112) / 2); w.querySelector('ul').style.paddingBlock = p + 'px'; };
  fit(); w.scrollTop = wheelAt; spin();
  w.addEventListener('scroll', () => requestAnimationFrame(spin), { passive: true });
}
function spin() {
  const w = $('#wheel'); if (!w) return; wheelAt = w.scrollTop;
  w.querySelectorAll('.folder').forEach((el, i) => {
    const d = i - w.scrollTop / 112, a = Math.min(Math.abs(d), 4);
    el.style.zIndex = 50 - Math.round(a * 10); el.parentNode.style.zIndex = el.style.zIndex;
    el.style.transform = calm ? '' : `scale(${1 - a * .055}) rotate(${Math.max(-2, Math.min(2, d)) * -.9}deg)`;
    el.lastElementChild.style.opacity = Math.min(.62, a * .2);
  });
}

const SORTS = { type: 'Type', name: 'Name', price: 'Price', added: 'Newest' };
const kindOf = c => {
  const t = c.type || '';
  if (c.side) return 'Sideboard';
  if (c.game === 'rift') return (['Legend', 'Battlefield', 'Rune', 'Unit', 'Spell', 'Gear'].find(k => t.includes(k)) || 'Other') + (/Rune|Legend|Battlefield|Unit|Spell/.test(t) ? 's' : '');
  const k = ['Creature', 'Land', 'Planeswalker', 'Battle', 'Instant', 'Sorcery', 'Artifact', 'Enchantment'].find(k => t.includes(k));
  return k === 'Sorcery' ? 'Sorceries' : k ? k + 's' : 'Other';
};
const ORDER = ['Legends', 'Battlefields', 'Units', 'Creatures', 'Planeswalkers', 'Instants', 'Sorceries', 'Spells', 'Gear', 'Artifacts', 'Enchantments', 'Battles', 'Runes', 'Lands', 'Other', 'Sideboard'];
function sorted(cs) {
  const q = flat(filter); if (q) cs = cs.filter(c => flat(`${c.name} ${c.artist} ${c.setName}`).includes(q));
  const by = { name: (a, b) => a.name.localeCompare(b.name), price: (a, b) => (px(b) ?? -1) - (px(a) ?? -1), added: (a, b) => b.added - a.added, type: (a, b) => ORDER.indexOf(kindOf(a)) - ORDER.indexOf(kindOf(b)) || a.name.localeCompare(b.name) };
  return [...cs].sort(by[S.sort] || by.type);
}
function drawFolder(m) {
  const f = folder(folderId), cs = inScope(f.id);
  head(f.name, `<button class="round" data-a="editFolder" data-v="${f.id}" aria-label="Edit folder">${ic('more')}</button>`, 'vault');
  const n = sum(cs.filter(c => c.own), c => c.qty);
  const top = `<div class="total"><span class="big num" style="font-size:27px">${money(worth(cs))}</span><span class="dim sm">${f.kind === 'deck' ? esc(f.format) + ', ' : ''}${n} owned</span></div>`;
  browse(m, cs, top, f.id);
}
function drawWish(m) {
  head('Wishlist');
  const cs = S.cards.filter(c => c.folder === 'wish');
  browse(m, cs, `<div class="total"><span class="big num" style="font-size:27px">${money(sum(cs, c => (px(c) ?? 0) * c.qty))}</span><span class="dim sm">to buy all ${cs.length}</span></div>`, 'wish');
}
function browse(m, cs, top, where) {
  const add = `<button class="round" style="background:var(--cream);color:#201a1a" data-a="add" data-v="${where}" aria-label="Add cards">${ic('plus')}</button>`;
  if (!cs.length) return m.innerHTML = (where === 'wish' ? fan('Nothing wished for yet', 'Pick the exact printing, finish and language you are hunting for.', `<button class="btn main" data-a="add" data-v="wish">${ic('plus')}Add a card</button>`) : fan('This folder is empty', 'Search for a card, or paste a list from Moxfield or any deck site.', `<button class="btn main" data-a="add" data-v="${where}">${ic('plus')}Add cards</button>`));
  m.className = S.view === 'swipe' ? 'fix' : '';
  m.innerHTML = `${top}<div class="bar"><div class="seg">${[['swipe', 'Swipe'], ['stack', 'Stacked'], ['text', 'Text']].map(([v, t]) => `<button data-a="view" data-v="${v}" class="${S.view === v ? 'on' : ''}" aria-pressed="${S.view === v}">${t}</button>`).join('')}</div>${add}</div>
  <div class="bar"><input class="in" id="filter" type="search" placeholder="Find in here" value="${esc(filter)}" autocomplete="off" aria-label="Find in this folder"><select class="in" id="sort" style="width:128px;flex:none" aria-label="Sort by">${Object.entries(SORTS).map(([k, t]) => `<option value="${k}" ${S.sort === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div><div id="body" ${S.view === 'swipe' ? 'style="flex:1;display:flex;flex-direction:column;min-height:0"' : ''}></div>`;
  const body = () => {
    const l = sorted(cs), b = $('#body');
    if (!l.length) return b.innerHTML = '<p class="dim" style="padding:30px 0;text-align:center">No card matches that.</p>';
    ({ swipe: reel, stack: piles, text: list })[S.view](b, l);
  };
  $('#filter').oninput = e => { filter = e.target.value; reelAt = 0; body(); };
  $('#sort').onchange = e => { S.sort = e.target.value; reelAt = 0; save(); body(); };
  body();
}
const groups = l => { const g = new Map(); for (const c of l) { const k = S.sort === 'type' ? kindOf(c) : ''; g.has(k) ? g.get(k).push(c) : g.set(k, [c]); } return [...g]; };
function list(b, l) {
  b.className = 'list';
  b.innerHTML = groups(l).map(([k, cs]) => `${k ? `<h3>${k} <span class="num">${sum(cs, c => c.qty)}</span></h3>` : ''}${cs.map(c => `<button class="line" data-a="card" data-v="${c.id}"><span class="q num">${c.qty}</span><span class="grow"><span class="cut" style="display:block">${esc(c.name)}</span><span class="dim sm cut" style="display:block">${esc(c.set)} ${esc(c.num)}, ${esc(c.rarity)}</span><span class="marks">${pills(c)}</span></span><span class="v num">${money(px(c))}</span></button>`).join('')}`).join('');
}
function piles(b, l) {
  const cols = [[], []], size = [0, 0];
  for (const [k, cs] of groups(l)) for (let i = 0; i < cs.length; i += 12) { const part = cs.slice(i, i + 12), t = size[0] <= size[1] ? 0 : 1; size[t] += part.length + 8; cols[t].push([k + (cs.length > 12 ? ` ${i / 12 + 1}` : ''), part]); }
  b.className = 'piles';
  b.innerHTML = cols.map(col => `<div>${col.map(([k, cs]) => `<div class="pile">${k.trim() ? `<h3>${k}</h3>` : ''}${cs.map(c => `<button class="lay" style="display:block;width:100%" data-a="lift" data-v="${c.id}" aria-label="${esc(c.name)}">${cardHtml(c, { mini: 1 })}</button>`).join('')}</div>`).join('')}</div>`).join('');
}
function reel(b, l) {
  b.className = '';
  b.innerHTML = `<div class="reel" id="reel" tabindex="0" role="group" aria-label="Cards, swipe sideways"><span class="edge"></span>${l.map(c => `<button class="slot" data-a="reelTap" data-v="${c.id}" aria-label="${esc(c.name)}"></button>`).join('')}<span class="edge"></span></div><div class="under" id="under"></div>${l.length > 4 ? `<input type="range" id="scrub" min="0" max="${l.length - 1}" value="0" aria-label="Jump through the cards">` : ''}`;
  const r = $('#reel'), slots = [...r.querySelectorAll('.slot')], w = Math.round(Math.min(r.clientWidth * .66, (r.clientHeight - 24) * 63 / 88)); r.style.setProperty('--w', w + 'px');
  slots.forEach(s => s.style.height = w * 88 / 63 + 'px');
  let now = -1, tick = 0;
  const paint = () => {
    tick = 0; const x = r.scrollLeft / w, i = Math.max(0, Math.min(l.length - 1, Math.round(x)));
    for (let k = 0; k < slots.length; k++) {
      const s = slots[k], d = k - x, a = Math.abs(d);
      if (a > 5) { if (s.firstChild) s.textContent = ''; continue; }
      if (!s.firstChild) s.innerHTML = cardHtml(l[k], { now: a < 2 });
      const e = Math.max(-1, Math.min(1, d));
      s.style.zIndex = 20 - Math.round(a * 3);
      if (!calm) s.firstChild.style.transform = `translateX(${-e * 14 - (d - e) * w * .42}px) translateY(${Math.min(a, 3) * 7}px) rotateY(${-e * 26}deg) rotateZ(${e * 2.5}deg) scale(${1 - Math.min(a, 3) * .1})`;
    }
    if (i !== now) {
      now = reelAt = i; const c = l[i];
      $('#under').innerHTML = `<h2 class="cut">${esc(c.name)}</h2><p class="dim sm cut">${esc(c.setName)} ${esc(c.num)}, ${FINS[c.fin]}</p><p><span class="big num">${money(px(c))}</span> <span class="dim sm">${c.qty > 1 ? `each, ${c.qty} copies` : ''}</span></p>`;
      if ($('#scrub')) $('#scrub').value = i;
    }
  };
  r.addEventListener('scroll', () => { tick ||= requestAnimationFrame(paint); }, { passive: true });
  r.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); r.scrollTo({ left: (now + d) * w, behavior: calm ? 'auto' : 'smooth' }); } };
  if ($('#scrub')) $('#scrub').oninput = e => { r.scrollLeft = e.target.value * w; };
  r.scrollLeft = Math.min(reelAt, l.length - 1) * w; paint();
}

/* value chart */
const RANGES = [[7, '1W'], [30, '1M'], [90, '3M'], [365, '1Y'], [0, 'All']];
function drawChart(m) {
  head('Value');
  if (!S.cards.some(mine)) return m.innerHTML = fan('No values to chart yet', 'Add cards you own and the app starts recording their market price each day.');
  const cs = inScope(scope), s = series(cs, range), d = delta(s);
  const moves = cs.filter(mine).map(c => ({ c, d: delta(series([c], range)) })).filter(x => x.d && Math.abs(x.d.v) >= .01).sort((a, b) => Math.abs(b.d.v) - Math.abs(a.d.v)).slice(0, 6);
  const none = cs.filter(c => c.own && px(c) == null).length;
  m.innerHTML = `${scopes('scope')}<div id="read" aria-live="off"></div><svg id="plot" role="img" aria-label="Value over time"></svg>
  <div class="seg" style="margin:0">${RANGES.map(([v, t]) => `<button data-a="range" data-v="${v}" class="${range === v ? 'on' : ''}" aria-pressed="${range === v}">${t}</button>`).join('')}</div>
  <p class="dim sm" style="margin-top:12px">TCGplayer market price of the cards you hold now, so adding a card never counts as a gain.${none ? ` ${none} card${none > 1 ? 's have' : ' has'} no market price and ${none > 1 ? 'are' : 'is'} left out.` : ''}${DEMO ? ' Sample prices.' : ''}</p>
  ${moves.length ? `<div class="box"><h2>Biggest moves</h2>${moves.map(({ c, d }) => `<button class="line" data-a="card" data-v="${c.id}"><span class="th">${cardHtml(c, { plain: 1, small: 1 })}</span><span class="grow cut">${esc(c.name)}</span><span class="v sm">${deltaHtml(d)}</span></button>`).join('')}</div>` : ''}`;
  const read = p => { $('#read').innerHTML = `<div class="total" style="padding:0"><span class="big num">${money(p ? p[1] : worth(cs))}</span></div><p class="sm">${p ? `<span class="dim">${nice(p[0])}</span>` : deltaHtml(d) || '<span class="dim">Recording starts today. The line appears after the next daily price.</span>'}</p>`; };
  read(); plot(s, read);
}
const nice = d => { const [y, m, x] = d.split('-').map(Number); return new Date(y, m - 1, x).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); };
function plot(s, read) {
  const g = $('#plot'), W = g.clientWidth, H = 230, B = H - 24, T = 14;
  g.setAttribute('viewBox', `0 0 ${W} ${H}`);
  if (s.length < 2) { g.innerHTML = `<line x1="0" x2="${W}" y1="${B / 2}" y2="${B / 2}" stroke="var(--line)" stroke-width="2" stroke-dasharray="2 8" stroke-linecap="round"/>`; return; }
  const v = s.map(p => p[1]); let lo = Math.min(...v), hi = Math.max(...v); const pad = (hi - lo) * .12 || hi * .05 || 1; lo = Math.max(0, lo - pad); hi += pad;
  const X = i => 6 + i / (s.length - 1) * (W - 12), Y = n => T + (1 - (n - lo) / (hi - lo)) * (B - T), up = v[v.length - 1] >= v[0], col = up ? 'var(--up)' : 'var(--down)';
  const line = s.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('');
  const mark = [lo + (hi - lo) * .1, (lo + hi) / 2, hi - (hi - lo) * .1];
  g.innerHTML = `${mark.map(n => `<line x1="0" x2="${W}" y1="${Y(n)}" y2="${Y(n)}" stroke="#ffffff12"/><text x="0" y="${Y(n) - 4}">${money(n)}</text>`).join('')}<path d="${line}L${X(s.length - 1)} ${B}L6 ${B}Z" fill="${col}" opacity=".13"/><path d="${line}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round"/><g id="cur" visibility="hidden"><line y1="${T}" y2="${B}" stroke="var(--ink)" stroke-width="1"/><circle r="5" fill="var(--ink)"/></g><text x="0" y="${H - 5}">${nice(s[0][0])}</text><text x="${W}" y="${H - 5}" text-anchor="end">Today</text>`;
  const cur = $('#cur'), move = e => { const i = Math.max(0, Math.min(s.length - 1, Math.round((e.clientX - g.getBoundingClientRect().left - 6) / (W - 12) * (s.length - 1)))); cur.setAttribute('visibility', 'visible'); cur.firstChild.setAttribute('x1', X(i)); cur.firstChild.setAttribute('x2', X(i)); cur.lastChild.setAttribute('cx', X(i)); cur.lastChild.setAttribute('cy', Y(s[i][1])); read(s[i]); };
  g.onpointerdown = e => { g.setPointerCapture(e.pointerId); move(e); }; g.onpointermove = e => { if (e.buttons || e.pointerType === 'mouse') move(e); };
  g.onpointerup = g.onpointercancel = g.onpointerleave = () => { cur.setAttribute('visibility', 'hidden'); read(); };
}

/* progress rings */
const RING = { own: ['Complete', '#7db4ff', 'cards in hand'], max: ['Max version', '#f3d58a', 'top version'], sign: ['Signed', '#ffffff', 'signed'] };
function tally(cs, fs) {
  const main = cs.filter(c => !c.side), side = sum(cs.filter(c => c.side), c => c.qty); let all = side;
  for (const f of fs) { const n = sum(main.filter(c => c.folder === f.id), c => c.qty); all += f.kind === 'deck' ? Math.max(n, +f.size || 0) : n; }
  const own = cs.filter(c => c.own);
  return { all, own: sum(own, c => c.qty), max: sum(own.filter(isMax), c => c.qty), sign: sum(own, c => c.signed) };
}
const pct = (a, b) => b ? a === b ? 100 : Math.min(99, Math.floor(a / b * 100)) : 0;
const donut = (p, col, txt) => { const L = 2 * Math.PI * 40; return `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="40" fill="none" stroke="#ffffff1c" stroke-width="13"/>${p ? `<circle cx="50" cy="50" r="40" fill="none" stroke="${col}" stroke-width="13" stroke-dasharray="${p / 100 * L} ${L}" transform="rotate(-90 50 50)"/>` : ''}<text x="50" y="${txt ? 57 : 60}" text-anchor="middle" fill="currentColor" style="font:800 ${txt ? 22 : p === 100 ? 22 : 27}px var(--title)">${p}%</text></svg>`; };
function drawDone(m) {
  head('Progress');
  if (!S.folders.length) return m.innerHTML = fan('Nothing to measure yet', 'Once you have a folder, see how complete, upgraded and signed it is.');
  const fs = scope === 'all' ? S.folders : [folder(scope)], cs = inScope(scope), t = tally(cs, fs);
  const left = cs.filter(c => ring === 'own' ? !c.own : c.own && (ring === 'max' ? !isMax(c) : c.signed < c.qty)).sort((a, b) => (px(b) ?? 0) - (px(a) ?? 0)), gap = t.all - sum(cs, c => c.qty);
  const title = { own: 'Cards you still need', max: 'Not the top version yet', sign: 'Not signed yet' }[ring];
  m.innerHTML = `${scopes('scope')}<div class="rings">${Object.entries(RING).map(([k, [n, col, u]]) => `<button class="ring ${ring === k ? 'on' : ''}" data-a="ring" data-v="${k}" aria-pressed="${ring === k}">${donut(pct(t[k], t.all), col, 1)}<div style="font-weight:600">${n}</div><div class="dim sm num">${t[k]} of ${t.all}</div></button>`).join('')}</div>
  ${scope === 'all' && S.folders.length > 1 ? `<div class="box"><div class="rowr" style="padding:0 0 6px"><h2 style="margin:0">Each folder</h2><span class="sm dim" style="text-align:center">Have</span><span class="sm dim" style="text-align:center">Max</span><span class="sm dim" style="text-align:center">Signed</span></div>${S.folders.map(f => { const q = tally(inScope(f.id), [f]); return `<button class="rowr" data-a="scope" data-v="${f.id}"><span class="row">${dot(f)}<span class="cut">${esc(f.name)}</span></span>${Object.entries(RING).map(([k, r]) => donut(pct(q[k], q.all), r[1])).join('')}</button>`; }).join('')}</div>` : ''}
  <div class="box"><h2>${title}</h2>${ring === 'max' ? '<p class="dim sm">The top version is the printing and finish with the highest market price. You can overrule it on any card.</p>' : ''}${ring === 'own' && gap > 0 ? `<p class="dim sm">${gap} more slot${gap > 1 ? 's have' : ' has'} no card chosen yet.</p>` : ''}${left.length ? left.slice(0, 60).map(c => { const top = topOf(c); return `<button class="line" data-a="card" data-v="${c.id}"><span class="th">${cardHtml(c, { plain: 1, small: 1 })}</span><span class="grow"><span class="cut" style="display:block">${esc(c.name)}</span><span class="dim sm" style="display:block">${ring === 'max' ? (top?.k ? `Top: ${esc(top.label)}` : 'Still checking versions') : ring === 'sign' ? esc(c.artist || 'Artist not listed') : esc(c.setName)}</span></span><span class="v num sm">${ring === 'max' && top?.k ? money(top.usd) : money(px(c))}</span></button>`; }).join('') + (left.length > 60 ? `<p class="dim sm" style="padding-top:10px">And ${left.length - 60} more.</p>` : '') : `<p style="padding:8px 0">${cs.length && !(ring === 'own' && gap > 0) ? 'Nothing left. This one is done.' : 'No cards to list.'}</p>`}</div>`;
}

/* signing */
const evItems = e => e.items.map(i => ({ i, c: S.cards.find(c => c.id === i.card) })).filter(x => x.c);
function drawSign(m) {
  eventId = null; head('Signing');
  if (!S.events.length) return m.innerHTML = fan('Plan your next signing', 'Make a list for a convention, choose the cards to bring, and tick each one off as it gets signed.', `<button class="btn main" data-a="newEvent">${ic('plus')}New event</button>`);
  m.innerHTML = [...S.events].sort((a, b) => (a.date || '9') < (b.date || '9') ? -1 : 1).map(e => { const l = evItems(e), n = l.filter(x => x.i.done).length; return `<button class="ticket" data-a="event" data-v="${e.id}"><h2>${esc(e.name)}</h2><p>${e.date ? nice(e.date) : 'No date set'}</p><div class="track"><i style="width:${pct(n, l.length)}%"></i></div><p style="margin-top:7px" class="num">${n} of ${l.length} signed</p></button>`; }).join('') + `<button class="btn wide" style="margin-top:16px" data-a="newEvent">${ic('plus')}New event</button>`;
}
function drawEvent(m) {
  const e = S.events.find(x => x.id === eventId), l = evItems(e), n = l.filter(x => x.i.done).length, by = {};
  head(e.name, `<button class="round" data-a="editEvent" data-v="${e.id}" aria-label="Edit event">${ic('more')}</button>`, 'events');
  for (const x of l) (by[x.c.artist || 'Artist not listed'] ??= []).push(x);
  m.innerHTML = `<p class="dim">${e.date ? nice(e.date) + '. ' : ''}<span class="num">${n} of ${l.length} signed</span></p><div class="track" style="margin:10px 0 14px"><i style="width:${pct(n, l.length)}%"></i></div><button class="btn main wide" data-a="pick">${ic('plus')}Add cards to bring</button>
  ${Object.keys(by).sort().map(a => `<div class="list"><h3>${esc(a)}</h3>${by[a].map(({ i, c }) => `<div class="line"><button class="check ${i.done ? 'on' : ''}" role="checkbox" aria-checked="${!!i.done}" aria-label="${esc(c.name)} signed" data-a="tick" data-v="${c.id}">${ic('check')}</button><button class="row grow" style="text-align:left" data-a="card" data-v="${c.id}"><span class="th" style="width:44px;flex:none">${cardHtml(c, { plain: 1, small: 1 })}</span><span class="grow"><span class="cut" style="display:block">${c.qty > 1 ? c.qty + ' × ' : ''}${esc(c.name)}</span><span class="dim sm cut" style="display:block">${esc(folder(c.folder)?.name || '')}, ${esc(c.set)} ${esc(c.num)}</span><span class="marks">${pills(c)}</span></span></button><button class="round" style="background:none;color:var(--dim)" data-a="unpick" data-v="${c.id}" aria-label="Take ${esc(c.name)} off this list">${ic('minus')}</button></div>`).join('')}</div>`).join('') || '<p class="dim" style="text-align:center;padding:30px 0">No cards on this list yet.</p>'}`;
}

/* ---------- sheets ---------- */
let D = null, onClose = null, lastFocus = null;
const sheetOpen = () => !$('#sheet').hidden;
function sheet(html, close) { if (!sheetOpen()) { lastFocus = document.activeElement; $('#toast').hidden = true; } $('#sheetBody').innerHTML = html; $('#sheet').hidden = $('#shade').hidden = false; $('#sheetBody').scrollTop = 0; onClose = close || null; }
function shut() { if (!sheetOpen()) return; $('#sheet').hidden = $('#shade').hidden = true; $('#sheet').style.transform = ''; const f = onClose; onClose = null; $('#sheetBody').innerHTML = ''; D = null; if (f) f(); draw(); lastFocus?.isConnected && lastFocus.focus({ preventScroll: true }); }
{ let y0 = null, dy = 0; const g = $('#grab'), s = $('#sheet');
  g.onpointerdown = e => { y0 = e.clientY; dy = 0; g.setPointerCapture(e.pointerId); };
  g.onpointermove = e => { if (y0 != null) { dy = Math.max(0, e.clientY - y0); s.style.transform = `translateY(${dy}px)`; } };
  g.onpointerup = g.onpointercancel = () => { y0 = null; if (dy > 90) shut(); else s.style.transform = ''; }; }
addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });
let toastT;
function toast(t, undo) {
  const el = $('#toast'); clearTimeout(toastT); el.innerHTML = `<span class="grow">${esc(t)}</span>${undo ? '<button>Undo</button>' : ''}`; el.hidden = false;
  if (undo) el.querySelector('button').onclick = () => { el.hidden = true; undo(); save(); draw(); };
  toastT = setTimeout(() => el.hidden = true, undo ? 7000 : 3800);
}
const undoable = (t, fn) => { const was = structuredClone({ folders: S.folders, cards: S.cards, events: S.events }); fn(); save(); toast(t, () => Object.assign(S, was)); };
const sw = (a, t, on, note = '') => `<button class="sw ${on ? 'on' : ''}" role="switch" aria-checked="${!!on}" data-a="${a}"><span>${t}${note ? `<span class="dim sm" style="display:block">${note}</span>` : ''}</span><i></i></button>`;
const opts = (o, v) => Object.entries(o).map(([k, t]) => `<option value="${esc(k)}" ${k === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('');

function folderSheet(f) {
  D = { f: f ? { ...f } : { id: uid(), kind: 'deck', game: 'mtg', name: '', format: 'Commander', size: 100, hue: S.folders.length % HUES.length }, isNew: !f };
  const paint = () => {
    const x = D.f, name = $('#fName')?.value ?? x.name;
    sheet(`<h2>${D.isNew ? 'New folder' : 'Edit folder'}</h2><label class="f"><span>Name</span><input class="in" id="fName" value="${esc(name)}" maxlength="60" autocomplete="off" placeholder="${x.kind === 'deck' ? 'Deck name' : 'Trade binder, box 1'}"></label>
    <div class="f"><span>What goes in it</span><div class="seg">${[['deck', 'A deck'], ['loose', 'Loose cards']].map(([v, t]) => `<button data-a="fSet" data-k="kind" data-v="${v}" class="${x.kind === v ? 'on' : ''}">${t}</button>`).join('')}</div></div>
    <div class="f"><span>Game</span><div class="seg">${Object.entries(GAMES).map(([v, t]) => `<button data-a="fSet" data-k="game" data-v="${v}" class="${x.game === v ? 'on' : ''}" ${D.isNew ? '' : 'disabled'}>${t}</button>`).join('')}</div></div>
    ${x.kind === 'deck' ? `<div class="two"><label class="f"><span>Format</span><select class="in" id="fFormat">${opts(Object.fromEntries(Object.keys(FORMATS[x.game]).map(k => [k, k])), x.format)}</select></label><label class="f"><span>Cards when complete</span><input class="in" id="fSize" type="number" inputmode="numeric" min="0" max="999" value="${x.size}"></label></div>` : ''}
    <div class="f"><span>Colour</span><div class="hues">${HUES.map((h, i) => `<button data-a="fSet" data-k="hue" data-v="${i}" class="${+x.hue === i ? 'on' : ''}" style="background:${h[0]}" aria-label="Colour ${i + 1}"></button>`).join('')}</div></div>
    <button class="btn main wide" style="margin-top:22px" data-a="fSave">${D.isNew ? 'Make folder' : 'Save'}</button>${D.isNew ? '' : `<button class="btn wide" style="margin-top:10px" data-a="fDelete">Delete folder and its cards</button>`}`);
    if ($('#fFormat')) $('#fFormat').onchange = e => { x.format = e.target.value; $('#fSize').value = x.size = FORMATS[x.game][x.format]; };
  };
  D.paint = paint; paint();
}

let findT = 0, game = 'mtg';
function addSheet(where) {
  D = { where }; if (where !== 'wish') game = folder(where).game;
  sheet(`<h2>${where === 'wish' ? 'Add to wishlist' : 'Add cards'}</h2>${where === 'wish' ? `<div class="seg" style="margin-top:12px">${Object.entries(GAMES).map(([v, t]) => `<button data-a="gameSet" data-v="${v}" class="${game === v ? 'on' : ''}">${t}</button>`).join('')}</div>` : `<button class="btn wide" style="margin-top:12px" data-a="paste">Paste a deck list</button>`}
  <label class="f"><span>Search ${GAMES[game]} by card name</span><input class="in" id="find" type="search" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></label><div id="found" style="min-height:44vh"></div>`);
  $('#find').oninput = () => { clearTimeout(findT); findT = setTimeout(search, 450); };
}
async function search() {
  const q = $('#find')?.value.trim(), out = $('#found'), d = D; if (!out) return;
  if (!q || q.length < 2) return out.innerHTML = '';
  out.innerHTML = '<p class="dim" style="padding:14px 0">Searching…</p>';
  try {
    const l = await find(game, q); if (D !== d || $('#find')?.value.trim() !== q) return;
    d.found = l;
    out.innerHTML = l.length ? l.map((p, i) => `<button class="line" data-a="draft" data-v="${i}"><span class="th">${cardHtml({ ...p, own: 1, fin: 'normal' }, { plain: 1, small: 1 })}</span><span class="grow"><span style="display:block">${esc(p.name)}</span><span class="dim sm cut" style="display:block">${esc(p.type)}</span></span>${ic('plus')}</button>`).join('') : '<p class="dim" style="padding:14px 0">No card with that name. Check the spelling or try fewer letters.</p>';
  } catch (e) { if (D === d) out.innerHTML = `<p style="padding:14px 0">${e.message === 'rift' ? 'The Riftbound card list has not loaded yet. It is made by the first daily price run after setup.' : 'Could not reach the card database. Check your signal and try again.'}</p>`; }
}

/* one card: add or edit */
function cardSheet(c, isNew, backTo) {
  D = { c, isNew, backTo, prints: null };
  const d = D; paintCard();
  printsOf(c).then(l => { if (D === d) { d.prints = l; paintCard(1); } save(); }).catch(() => { if (D === d) { d.prints = []; paintCard(1); } });
}
function paintCard(keep) {
  const { c, isNew, prints } = D, y = $('#sheetBody').scrollTop, x = $('#prints')?.scrollLeft, wish = c.folder === 'wish', top = topOf(c), f = folder(c.folder);
  const s = isNew ? [] : series([{ ...c, own: 1 }], 30);
  const l = prints && [...prints].sort((a, b) => (b.pid === c.ppid) - (a.pid === c.ppid));
  sheet(`<div class="hero">${cardHtml(D.flip ? { ...c, img: c.back, th: '' } : c, { now: 1 })}<div class="grow"><h2>${esc(c.name)}</h2><p class="dim sm" style="margin:6px 0 10px">${esc(c.setName)} ${esc(c.num)}<br>${esc(c.rarity)}${c.artist ? `<br>Art by ${esc(c.artist)}` : ''}</p><p class="big num" style="font-size:25px;font-weight:800">${money(px(c))}</p><p class="sm">${deltaHtml(delta(s))}</p>${c.est ? '<p class="dim sm">English price, none is published for this language.</p>' : ''}${c.back ? `<button class="chip" style="margin-top:8px" data-a="cFlip">${ic('flip')}Turn over</button>` : ''}</div></div>
  <p class="lab" style="margin-top:12px">Printing and art${prints ? ` (${prints.length})` : ''}</p>${!prints ? '<p class="dim">Loading every printing…</p>' : prints.length ? `<div class="prints" id="prints">${l.map(p => { const v = p.prices[c.fin] ?? p.prices[p.fins[0]]; return `<button data-a="cPrint" data-v="${esc(p.pid)}" class="${p.pid === c.ppid ? 'on' : ''}">${cardHtml({ ...c, ...p }, { plain: 1, small: 1 })}<span style="display:block">${esc(p.setName)} ${esc(p.num)}</span>${p.tags.length ? `<b style="display:block">${esc(p.tags.join(', '))}</b>` : ''}<span class="num">${money(v)}</span></button>`; }).join('')}</div>` : '<p class="dim">Printings could not load. Check your signal and reopen this card.</p>'}
  <p class="lab" style="margin-top:8px">Finish</p><div class="wrap">${c.fins.map(k => chip('cFin', k, `${FINS[k]} ${money(S.px[`${c.game}:${c.ppid}:${k}`])}`, c.fin === k)).join('')}</div>
  <div class="two"><label class="f"><span>Language</span><select class="in" id="cLang">${opts(LANGS[c.lang] ? LANGS : { ...LANGS, [c.lang]: c.lang.toUpperCase() }, c.lang)}</select></label>${wish ? '' : `<label class="f"><span>Condition</span><select class="in" id="cCond">${opts(Object.fromEntries(CONDS.map(k => [k, k])), c.cond)}</select></label>`}</div>
  ${c.typed || !c.artist ? `<label class="f"><span>Artist is not listed for this printing. Know it? Type it in</span><input class="in" id="cArtist" value="${esc(c.artist)}" maxlength="60" autocomplete="off"></label>` : ''}
  <div class="sw"><span>Copies</span><span class="step"><button class="round" data-a="cQty" data-v="-1" aria-label="One fewer">${ic('minus')}</button><b class="num">${c.qty}</b><button class="round" data-a="cQty" data-v="1" aria-label="One more">${ic('plus')}</button></span></div>
  ${wish ? '' : `${sw('cOwn', 'I own this', c.own)}${c.own ? sw('cSign', 'Signed', c.signed > 0) : ''}${c.own && c.signed && c.qty > 1 ? `<div class="sw"><span>How many are signed</span><span class="step"><button class="round" data-a="cSigned" data-v="-1" aria-label="One fewer signed">${ic('minus')}</button><b class="num">${c.signed}</b><button class="round" data-a="cSigned" data-v="1" aria-label="One more signed">${ic('plus')}</button></span></div>` : ''}${sw('cMax', 'Counts as my max version', isMax(c), top?.k ? `Priciest: ${esc(top.label)}, ${money(top.usd)}` : '')}${f?.kind === 'deck' ? sw('cSide', 'Sideboard', c.side) : ''}`}
  ${isNew ? `<button class="btn main wide" style="margin-top:20px" data-a="cAdd">Add to ${wish ? 'wishlist' : esc(f.name)}</button>` : `${wish ? `<label class="f"><span>Got it? Move it to a folder</span><select class="in" id="cMove"><option value="">Choose a folder</option>${opts(Object.fromEntries(S.folders.filter(x => x.game === c.game).map(x => [x.id, x.name])))}</select></label>` : `<div class="two"><label class="f"><span>Folder</span><select class="in" id="cMove">${opts(Object.fromEntries(S.folders.filter(x => x.game === c.game).map(x => [x.id, x.name])), c.folder)}</select></label><div class="f"><span>&nbsp;</span><button class="btn wide" data-a="cCover">Use as cover</button></div></div>`}<button class="btn wide" style="margin-top:16px" data-a="cDelete">Remove card</button>`}`, isNew ? null : save);
  if (keep) { $('#sheetBody').scrollTop = y; if ($('#prints') && x) $('#prints').scrollLeft = x; }
  $('#cLang').onchange = e => setLang(e.target.value);
  if ($('#cArtist')) $('#cArtist').onchange = e => { const a = e.target.value.trim(); for (const x of [c, ...S.cards]) if (x.game === c.game && x.ppid === c.ppid && (x.typed || !x.artist)) { x.artist = a; x.typed = !!a; } save(); };
  if ($('#cCond')) $('#cCond').onchange = e => { c.cond = e.target.value; paintCard(1); };
  if ($('#cMove')) $('#cMove').onchange = e => { const to = e.target.value; if (!to) return; if (wish) { c.own = true; c.added = Date.now(); } c.folder = to; save(); shut(); toast(`Moved to ${folder(to).name}`); };
}
async function setLang(v) {
  const { c } = D, d = D, base = D.prints?.find(p => p.pid === c.ppid);
  if (base) { const keep = c.fin; usePrint(c, base, keep); }
  c.est = c.lang !== v; c.lang = v; paintCard(1);
  if (DEMO || c.game !== 'mtg' || !base || base.lang === v) return;
  try {
    const r = await scry(`/cards/${c.set.toLowerCase()}/${encodeURIComponent(c.num)}/${v}`); if (c.lang !== v || c.ppid !== base.pid) return;
    if (!r) { if (D === d) toast(`No ${LANGS[v]} scan is listed for this printing, so the English picture stays.`); return; }
    const p = fromScry(r); if (p.img) { c.img = p.img; c.th = p.th; c.back = p.back; c.pid = p.pid; }
    if (D === d) paintCard(1); save();
  } catch {}
}
const commit = () => { const { c, isNew } = D; if (!isNew) { track(pk(c), px(c)); save(); } paintCard(1); };

/* paste a list */
function parse(text) {
  const out = []; let side = false, skip = false;
  for (let s of text.split(/\r?\n/)) {
    s = s.trim(); if (!s) continue;
    const h = s.replace(/[:(].*$/, '').trim().toLowerCase();
    if (/^(sideboard|side)$/.test(h)) { side = true; skip = false; continue; }
    if (/^(maybeboard|considering|tokens)$/.test(h)) { skip = true; continue; }
    if (/^(deck|main ?deck|main|commander|legend|champion|battlefields?|runes?|units?|spells?|gear)$/.test(h) && !/^\d/.test(s)) { side = false; skip = false; continue; }
    if (skip || s.startsWith('//') || s.startsWith('#')) continue;
    const sb = /^SB:\s*/i.test(s), m = s.replace(/^SB:\s*/i, '').match(/^(?:(\d+)\s*x?\s+)?(.+?)(?:\s+[([]([A-Za-z0-9]{2,6})[)\]](?:\s+([A-Za-z0-9★†*/-]+?))?)?(?:\s+\*([FE])\*)?$/);
    if (!m) continue;
    out.push({ qty: Math.min(999, +(m[1] || 1)) || 1, name: m[2].trim(), set: m[3], num: m[4], fin: m[5] === 'F' ? 'foil' : m[5] === 'E' ? 'etched' : 'normal', side: side || sb, raw: s });
  }
  return out;
}
async function lookup(g, rows) { // fills row.p
  if (DEMO) { for (const r of rows) r.p = DEMO.prints.find(p => p.game === g && flat(p.name) === flat(r.name)); return; }
  if (g === 'rift') {
    const all = await loadRift(), names = new Map();
    for (const p of all) { const k = flat(p.name); if (!names.has(k) || fancy(p) < fancy(names.get(k))) names.set(k, p); }
    for (const r of rows) {
      const code = r.name.match(/^([A-Za-z]{2,4})-(\w+\*?)/), nm = flat(r.name.replace(/\([^)]*\)/g, ''));
      const bare = n => n.split(/[/-]/)[0].toLowerCase().replace(/^0+/, ''), same = (p, s, n) => p.set.toLowerCase() === s.toLowerCase() && bare(p.num) === bare(n);
      r.p = code ? all.find(p => same(p, code[1], code[2])) : (r.set && r.num && all.find(p => same(p, r.set, r.num) && flat(p.name) === nm)) || names.get(nm);
    }
    return;
  }
  const ask = async (list, id) => { for (let i = 0; i < list.length; i += 75) { const part = list.slice(i, i + 75), r = await scry('/cards/collection', { identifiers: part.map(id) }); for (const x of r?.data || []) { const p = fromScry(x); for (const row of part) if (!row.p && (id === byNum ? p.set === row.set.toUpperCase() && p.num.toLowerCase() === row.num.toLowerCase() : flat(p.name) === flat(row.name) || flat(p.name.split(' // ')[0]) === flat(row.name.split(/\s*\/+\s*/)[0]))) row.p = p; } } };
  const byNum = r => ({ set: r.set.toLowerCase(), collector_number: r.num }), byName = r => ({ name: r.name.split(/\s*\/+\s*/)[0] });
  await ask(rows.filter(r => r.set && r.num), byNum); await ask(rows.filter(r => !r.p), byName);
}
function pasteSheet() {
  const where = D.where; D = { where, own: true };
  sheet(`<h2>Paste a deck list</h2><p class="dim" style="margin-top:8px">One card per line. Moxfield's text export keeps your printings and foils.</p><textarea class="in" id="pasteT" style="margin-top:14px" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Deck list" placeholder="${game === 'mtg' ? '1 Sol Ring (CMM) 400 *F*\n4 Lightning Bolt' : '3 Ahri, Inquisitive\n1 OGN-066'}"></textarea>${sw('pOwn', 'I own these cards', true, 'Turn off to list them as still needed')}<button class="btn main wide" style="margin-top:18px" data-a="pGo">Add these cards</button><p id="pasteMsg" style="margin-top:14px" role="status"></p>`);
}

/* choose cards for an event */
function pickSheet() {
  const e = S.events.find(x => x.id === eventId); D = { e, q: '', on: new Set(e.items.map(i => i.card)) };
  sheet(`<h2>Cards to bring</h2><label class="f"><span>Search by artist, card or folder</span><input class="in" id="pickQ" type="search" autocomplete="off"></label><div id="pickL" style="min-height:48vh"></div>`);
  $('#pickQ').oninput = ev => { D.q = ev.target.value; paintPick(); }; paintPick();
}
function paintPick() {
  const q = flat(D.q), all = S.cards.filter(c => mine(c)), l = all.filter(c => !q || flat(`${c.name} ${c.artist} ${folder(c.folder)?.name}`).includes(q)).sort((a, b) => (a.signed >= a.qty) - (b.signed >= b.qty) || a.name.localeCompare(b.name));
  const cnt = {}; for (const c of all) if (c.artist && c.signed < c.qty) cnt[c.artist] = (cnt[c.artist] || 0) + 1;
  const arts = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 12), fresh = l.filter(c => !D.on.has(c.id) && c.signed < c.qty); D.fresh = fresh;
  $('#pickL').innerHTML = `${q ? '' : `<div class="chips" style="margin:6px -18px 0;padding-inline:18px">${arts.map(([a, n]) => chip('pickArt', a, `${a} (${n})`)).join('')}</div>`}${q && fresh.length > 1 ? `<button class="btn wide" style="margin-top:12px" data-a="pickAll">Add all ${fresh.length} unsigned</button>` : ''}${l.slice(0, 150).map(c => `<button class="line" data-a="pickOne" data-v="${c.id}" role="checkbox" aria-checked="${D.on.has(c.id)}"><span class="check ${D.on.has(c.id) ? 'on' : ''}">${ic('check')}</span><span class="grow"><span class="cut" style="display:block">${esc(c.name)}</span><span class="dim sm cut" style="display:block">${esc(c.artist || 'Artist not listed')}, ${esc(folder(c.folder)?.name)}</span>${c.signed ? `<span class="marks">${pills({ ...c, tags: [], fin: 'normal', lang: 'en', cond: 'NM' })}</span>` : ''}</span></button>`).join('') || '<p class="dim" style="padding:16px 0">No owned card matches.</p>'}${l.length > 150 ? '<p class="dim sm" style="padding-top:10px">Showing 150. Search to narrow it down.</p>' : ''}`;
}
function eventSheet(e) {
  D = { e, isNew: !e };
  sheet(`<h2>${e ? 'Edit event' : 'New event'}</h2><label class="f"><span>Event name</span><input class="in" id="eName" maxlength="70" value="${esc(e?.name || '')}" autocomplete="off"></label><label class="f"><span>Date</span><input class="in" id="eDate" type="date" value="${esc(e?.date || '')}"></label><button class="btn main wide" style="margin-top:22px" data-a="eSave">${e ? 'Save' : 'Make list'}</button>${e ? '<button class="btn wide" style="margin-top:10px" data-a="eDelete">Delete event</button>' : ''}`);
}
function settings() {
  D = {};
  sheet(`<h2>Settings</h2><div class="box" style="margin-top:14px"><h2>Prices</h2><p class="dim sm">TCGplayer market prices, published once a day. The app checks when you open it.<br>${S.last ? 'Last updated ' + new Date(S.last).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : 'Not updated yet'}.${S.rate ? `<br>1 USD = ${S.rate.v} CAD on ${nice(S.rate.d)}.` : ''}${riftInfo ? `<br>Riftbound list from ${nice(dayOf(new Date(riftInfo)))}.` : ''}</p><button class="btn wide" style="margin-top:12px" data-a="refresh">Update now</button></div>
  <div class="box"><h2>Backup</h2><p class="dim sm">Your collection lives only on this phone. Save a backup to iCloud Drive now and then, and before changing phones.</p><div class="two" style="margin-top:12px"><button class="btn" data-a="backup">Back up</button><button class="btn" data-a="restore">Restore</button></div></div>
  <p class="dim sm" style="margin-top:16px">Magic data and images from Scryfall. Riftbound prices from TCGplayer through TCGCSV, artists and images from Riftcodex. Longbox is a fan-made tool, not made or endorsed by Wizards of the Coast or Riot Games.</p>`);
}

/* ---------- actions ---------- */
const byId = id => S.cards.find(c => c.id === id);
const A = {
  tab: d => { filter = ''; reelAt = 0; if (tab === d.v) { folderId = eventId = null; } go(() => { tab = d.v; }); $('#main').scrollTop = 0; },
  cur: () => { if (S.cur === 'USD' && !S.rate) return toast('The exchange rate has not loaded yet. Check your signal.'); S.cur = S.cur === 'CAD' ? 'USD' : 'CAD'; save(); draw(); },
  close: shut, settings, refresh: () => { toast('Updating prices…'); S.last = 0; refresh(true); shut(); },
  vault: () => { filter = ''; reelAt = 0; go(() => { folderId = null; }); }, events: () => go(() => { eventId = null; }),
  vf: d => { vf = d.v; wheelAt = 0; draw(); },
  open: d => { const w = $('#wheel'), i = +d.i; if (Math.abs(i - w.scrollTop / 112) > .6 && !calm) return w.scrollTo({ top: i * 112, behavior: 'smooth' }); filter = ''; reelAt = 0; go(() => { folderId = d.v; }); },
  newFolder: () => folderSheet(), editFolder: d => folderSheet(folder(d.v)),
  fSet: d => { const x = D.f; if ($('#fSize')) x.size = +$('#fSize').value || 0; x[d.k] = d.k === 'hue' ? +d.v : d.v; if (d.k !== 'hue' && !(x.format in FORMATS[x.game])) { x.format = Object.keys(FORMATS[x.game])[0]; x.size = FORMATS[x.game][x.format]; } D.paint(); },
  fSave: () => { const x = D.f; x.name = $('#fName').value.trim(); if (!x.name) { toast('Give the folder a name first.'); return $('#fName').focus(); } if (x.kind === 'deck') x.size = Math.max(0, +$('#fSize').value || 0); const i = S.folders.findIndex(f => f.id === x.id), fresh = i < 0; fresh ? S.folders.push(x) : S.folders[i] = x; save(); if (fresh) { tab = 'vault'; folderId = x.id; vf = 'all'; } shut(); },
  fDelete: () => { const x = D.f; undoable(`Deleted ${x.name}`, () => { S.folders = S.folders.filter(f => f.id !== x.id); S.cards = S.cards.filter(c => c.folder !== x.id); }); folderId = null; shut(); },
  view: d => { S.view = d.v; save(); draw(); $('#main').scrollTop = 0; },
  card: d => cardSheet(byId(d.v)), reelTap: (d, el) => { const r = $('#reel'), i = [...r.querySelectorAll('.slot')].indexOf(el); i === reelAt ? cardSheet(byId(d.v)) : r.scrollTo({ left: i * el.offsetWidth, behavior: calm ? 'auto' : 'smooth' }); },
  lift: (d, el) => { if (el.classList.contains('upp') || !el.nextElementSibling) return cardSheet(byId(d.v)); $$('.lay.upp').forEach(x => x.classList.remove('upp')); el.classList.add('upp'); },
  scope: d => { scope = d.v; draw(); $('#main').scrollTop = 0; }, range: d => { range = +d.v; draw(); }, ring: d => { ring = d.v; draw(); },
  add: d => addSheet(d.v), gameSet: d => { const q = $('#find').value; game = d.v; addSheet(D.where); $('#find').value = q; search(); },
  draft: d => cardSheet(blank(D.found[+d.v], D.where), true, D.where),
  cPrint: d => { const { c } = D; D.flip = 0; usePrint(c, D.prints.find(p => p.pid === d.v)); commit(); }, cFin: d => { D.c.fin = d.v; commit(); }, cFlip: () => { D.flip = !D.flip; paintCard(1); },
  cQty: d => { const { c } = D, all = c.signed && c.signed === c.qty; c.qty = Math.max(1, Math.min(999, c.qty + +d.v)); if (c.signed) c.signed = all && +d.v < 0 ? c.qty : Math.min(c.signed, c.qty); commit(); },
  cOwn: () => { const { c } = D; c.own = !c.own; if (!c.own) c.signed = 0; commit(); }, cSign: () => { const { c } = D; c.signed = c.signed ? 0 : c.qty; commit(); },
  cSigned: d => { const { c } = D; c.signed = Math.max(0, Math.min(c.qty, c.signed + +d.v)); commit(); }, cMax: () => { D.c.maxed = !isMax(D.c); commit(); }, cSide: () => { D.c.side = !D.c.side; commit(); },
  cCover: () => { const { c } = D; folder(c.folder).cover = c.id; save(); toast('Set as the folder cover'); },
  cAdd: () => { const { c, backTo } = D, twin = S.cards.find(x => x.folder === c.folder && pk(x) === pk(c) && x.lang === c.lang && x.own === c.own && x.cond === c.cond && x.side === c.side && !x.signed && !c.signed); if (twin) twin.qty += c.qty; else S.cards.push(c); track(pk(c), px(c)); save(); addSheet(backTo); draw(); toast(`Added ${c.name}`, () => { if (twin) twin.qty -= c.qty; else S.cards = S.cards.filter(x => x !== c); }); $('#find').focus(); },
  cDelete: () => { const { c } = D; undoable(`Removed ${c.name}`, () => { S.cards = S.cards.filter(x => x.id !== c.id); }); shut(); },
  paste: pasteSheet, pOwn: (d, el) => { D.own = !D.own; el.classList.toggle('on', D.own); el.setAttribute('aria-checked', D.own); },
  pGo: async (d, el) => {
    const me = D, rows = parse($('#pasteT').value); if (!rows.length) return toast('Paste at least one card first.');
    el.disabled = true; $('#pasteMsg').textContent = `Looking up ${rows.length} cards…`;
    try { await lookup(folder(me.where).game, rows); } catch (e) { if (D === me) { el.disabled = false; $('#pasteMsg').textContent = e.message === 'rift' ? 'The Riftbound card list has not loaded yet.' : 'Could not reach the card database. Your list is still here, so try again.'; } return; }
    if (D !== me) return;
    const ok = rows.filter(r => r.p), miss = rows.filter(r => !r.p);
    undoable(`Added ${sum(ok, r => r.qty)} cards`, () => { for (const r of ok) { const c = blank(r.p, me.where); usePrint(c, r.p, r.fin); c.qty = r.qty; c.own = me.own; c.side = r.side; S.cards.push(c); track(pk(c), px(c)); } });
    fillTops();
    if (miss.length) { el.disabled = false; $('#pasteT').value = miss.map(r => r.raw).join('\n'); $('#pasteMsg').textContent = `${ok.length} found. The ${miss.length} left above had no match, so check their spelling.`; draw(); } else shut();
  },
  newEvent: () => eventSheet(), editEvent: d => eventSheet(S.events.find(e => e.id === d.v)), event: d => go(() => { eventId = d.v; }),
  eSave: () => { const n = $('#eName').value.trim(), date = $('#eDate').value; if (!n) return toast('Give the event a name first.'); if (D.isNew) { const e = { id: uid(), name: n, date, items: [] }; S.events.push(e); eventId = e.id; } else Object.assign(D.e, { name: n, date }); save(); shut(); },
  eDelete: () => { const id = D.e.id; undoable('Event deleted. Signed marks stay on your cards.', () => { S.events = S.events.filter(e => e.id !== id); }); eventId = null; shut(); },
  pick: pickSheet, pickArt: d => { D.q = d.v; $('#pickQ').value = d.v; paintPick(); },
  pickOne: d => { const { e, on } = D; if (on.has(d.v)) { on.delete(d.v); e.items = e.items.filter(i => i.card !== d.v); } else { on.add(d.v); e.items.push({ card: d.v }); } save(); paintPick(); },
  pickAll: () => { for (const c of D.fresh) { D.on.add(c.id); D.e.items.push({ card: c.id }); } save(); paintPick(); },
  unpick: d => { undoable('Taken off the list', () => { const e = S.events.find(x => x.id === eventId); e.items = e.items.filter(i => i.card !== d.v); }); draw(); },
  tick: d => { const i = S.events.find(x => x.id === eventId).items.find(x => x.card === d.v), c = byId(d.v); if (i.done) { i.done = false; c.signed = Math.min(i.was || 0, c.qty); } else { i.was = c.signed; i.done = Date.now(); c.signed = c.qty; toast(`${c.name} marked signed in ${folder(c.folder).name}`); } save(); draw(); },
  backup: async () => {
    if (DEMO) return toast('Backups work in the installed app, not in this preview.');
    const f = new File([JSON.stringify(S)], `longbox-backup-${dayOf()}.json`, { type: 'application/json' });
    try { if (navigator.canShare?.({ files: [f] })) return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9999);
  },
  restore: () => $('#restoreFile').click()
};
document.addEventListener('click', e => { const el = e.target.closest('[data-a]'); if (el && !el.disabled) A[el.dataset.a](el.dataset, el); });
$('#restoreFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const d = JSON.parse(await f.text()); if (d.v !== 1 || !Array.isArray(d.cards) || !Array.isArray(d.folders)) throw 0;
    const was = S; S = { ...FRESH(), ...d }; folderId = eventId = null; saveNow(); shut(); toast(`Restored ${d.cards.length} cards`, () => { S = was; });
  } catch { toast('That file is not a Longbox backup.'); }
};
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (!sheetOpen() && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) draw(); }, 160); });

(async () => {
  try { const d = await kv('readonly', s => s.get('state')); if (d) S = { ...FRESH(), ...d }; } catch {}
  if (DEMO && !S.folders.length) DEMO.fill(S, { blank, usePrint, dayOf, dayAdd, pk });
  draw();
  if (DEMO) return;
  navigator.storage?.persist?.().catch(() => {});
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  await loadRift().then(() => draw()).catch(() => {});
  refresh();
})();

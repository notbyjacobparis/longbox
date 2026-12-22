// Runs once a day on GitHub (see .github/workflows/update.yml).
// Collects every Riftbound card with its TCGplayer market price (via tcgcsv.com),
// adds the artist and card image (via riftcodex.com) and the USD to CAD rate,
// then saves it all as data/riftbound.json, which the app reads.
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const OUT = new URL('../data/riftbound.json', import.meta.url);
const UA = { 'User-Agent': 'LongboxCollector/1.0', Accept: 'application/json' };
const RIFTBOUND = 89;
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function get(url) {
  for (let i = 0; ; i++) {
    await sleep(150);
    try {
      const r = await fetch(url, { headers: UA });
      if (!r.ok) throw new Error(`${r.status} from ${url}`);
      return await r.json();
    } catch (e) {
      if (i === 2) throw e;
      await sleep(3000 * (i + 1));
    }
  }
}

// "Ahri, Inquisitive (Signature)" -> base name + the version words in brackets
export function splitName(name) {
  const tags = [...name.matchAll(/\(([^)]+)\)/g)].map(m => m[1]);
  const base = name.replace(/\s*\([^)]*\)/g, '').replace(/\s+-\s+/, ', ').trim();
  return { base, tags };
}

// "VEN" + "197/166" -> "ven-197-166", the id riftcodex uses
export const cardCode = (set, num) => `${set}-${num}`.toLowerCase().replace('/', '-');

export function toCard(product, group, prices, art) {
  const ext = Object.fromEntries((product.extendedData || []).map(x => [x.name, x.value]));
  if (!ext.Number) return null; // sealed boxes and packs have no card number
  const { base, tags: words } = splitName(product.name), tags = words.filter(t => t !== ext.Number);
  if (/promo|judge/i.test(group.name) && !tags.some(t => /promo/i.test(t))) tags.push('Promo');
  const p = {};
  for (const x of prices) p[x.subTypeName === 'Foil' ? 'foil' : 'normal'] = x.marketPrice;
  return {
    id: String(product.productId), n: base, t: tags, s: group.abbreviation || '', sn: group.name,
    d: (group.publishedOn || '').slice(0, 10), num: ext.Number, r: ext.Rarity || '', ty: ext['Card Type'] || '',
    a: art?.artist || '', p,
    img: art?.img || `https://tcgplayer-cdn.tcgplayer.com/product/${product.productId}_in_1000x1000.jpg`,
    th: product.imageUrl || '',
  };
}

async function main() {
  let old = {};
  try { old = JSON.parse(await readFile(OUT, 'utf8')); } catch {}

  const art = {}, byCode = {};
  for (const c of old.cards || []) if (c.a) art[c.id] = { artist: c.a, img: c.img };
  try {
    for (let page = 1, pages = 1; page <= pages; page++) {
      const r = await get(`https://api.riftcodex.com/cards?size=100&page=${page}`);
      pages = r.pages;
      for (const c of r.items) {
        const u = c.media?.image_url;
        const a = { artist: c.media?.artist || '', img: u ? u + (u.includes('?') ? '&' : '?') + 'w=560&auto=format' : '' };
        if (c.tcgplayer_id) art[c.tcgplayer_id] = a;
        if (c.riftbound_id) byCode[c.riftbound_id.toLowerCase()] = a;
      }
    }
  } catch (e) { console.warn('Artist list unavailable today, keeping earlier artists:', e.message); }

  const cards = [];
  const groups = (await get(`https://tcgcsv.com/tcgplayer/${RIFTBOUND}/groups`)).results;
  for (const g of groups) {
    const products = (await get(`https://tcgcsv.com/tcgplayer/${RIFTBOUND}/${g.groupId}/products`)).results;
    const by = {};
    for (const p of (await get(`https://tcgcsv.com/tcgplayer/${RIFTBOUND}/${g.groupId}/prices`)).results) (by[p.productId] ??= []).push(p);
    for (const p of products) { const num = p.extendedData?.find(x => x.name === 'Number')?.value || ''; const c = toCard(p, g, by[p.productId] || [], art[p.productId]?.artist ? art[p.productId] : byCode[cardCode(g.abbreviation, num)] || art[p.productId]); if (c) cards.push(c); }
  }
  if (cards.length < 300) throw new Error(`Only ${cards.length} cards came back, keeping yesterday's file`);

  let cad = old.cad || null;
  try { const r = await get('https://api.frankfurter.dev/v2/rate/usd/cad'); if (r.rate > 0) cad = { v: r.rate, d: r.date }; }
  catch (e) { console.warn('Exchange rate unavailable today:', e.message); }

  await mkdir(new URL('.', OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify({ updated: new Date().toISOString(), cad, cards }));
  console.log(`Saved ${cards.length} Riftbound printings, 1 USD = ${cad?.v} CAD`);
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) main().catch(e => { console.error(e); process.exit(1); });

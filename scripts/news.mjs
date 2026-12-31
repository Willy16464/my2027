// Collects headlines from public RSS feeds and writes news.json for the dashboard.
// Runs every hour on GitHub Actions (see .github/workflows/news.yml). No keys needed.
import fs from 'node:fs';

const FEEDS = [
  ['World', 'https://feeds.bbci.co.uk/news/world/rss.xml', 'BBC News', 10],
  ['Canada', 'https://www.cbc.ca/webfeed/rss/rss-topstories', 'CBC News', 6],
  ['Markets', 'https://www.cbc.ca/webfeed/rss/rss-business', 'CBC News', 8],
  ['Markets', 'https://feeds.bbci.co.uk/news/business/rss.xml', 'BBC News', 6],
  ['Tech', 'https://feeds.bbci.co.uk/news/technology/rss.xml', 'BBC News', 6],
  ['Sport', 'https://feeds.bbci.co.uk/sport/rss.xml', 'BBC Sport', 6],
  ['Science', 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml', 'BBC News', 5],
];

const decode = (s) => String(s || '')
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ').trim();
const tag = (block, name) => { const m = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i')); return m ? decode(m[1]) : ''; };

async function read([category, url, source, max]) {
  const res = await fetch(url, { headers: { 'user-agent': 'my2027-dashboard-news/1.0' } });
  if (!res.ok) throw new Error(`${url} ${res.status}`);
  const xml = await res.text();
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].slice(0, max).map(([b]) => ({
    title: tag(b, 'title'),
    summary: tag(b, 'description').slice(0, 280),
    url: tag(b, 'link').replace(/\?at_medium=RSS.*$/, ''),
    source, category,
    date: tag(b, 'pubDate'),
  })).filter((i) => i.title && /^https:\/\//.test(i.url));
}

const items = [];
const seen = new Set();
for (const f of FEEDS) {
  try {
    for (const i of await read(f)) if (!seen.has(i.title)) { seen.add(i.title); items.push(i); }
  } catch (e) { console.error('feed failed:', e.message); }
}
if (!items.length) { console.error('no items, keeping old news.json'); process.exit(0); }
fs.writeFileSync('news.json', JSON.stringify({ at: new Date().toISOString(), items }, null, 1));
console.log(`wrote ${items.length} items`);

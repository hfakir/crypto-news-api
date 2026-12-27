const { createHash } = require('crypto');
const cheerio = require('cheerio');
const { detectCoins } = require('./coins');

const SPAM_TAG = /sponsored|press[\s-]?release|partner(ed)?[\s-]content|advertorial|paid[\s-](post|content)/i;
const SPAM_PATH = /\/(sponsored|press-releases?|partner-content)(\/|-|$)/i;
const SPAM_TEXT = /\b(sponsored (post|content|article)|this is a paid (post|release)|press release)\b|^\s*\[?sponsored\]?\s*:/i;
const HYPE = /\b(pre-?sale|1000?x|next big (crypto|coin)|best (crypto|coin|altcoin)s? to buy|to the moon|don'?t miss|meme ?coins? to (buy|watch))\b/i;
const CRYPTO = /\b(crypto\w*|blockchain|web3|defi|nfts?|stablecoins?|tokens?|tokeni[sz]\w*|altcoins?|mining|miners?|wallets?|on-?chain|etfs?|coinbase|binance|usdc|usdt|tether)\b/i;
const TRACKING = /^(utm_|fbclid$|gclid$|mc_|ref$|ref_src$|source$)/i;

const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);

function normalizeUrl(raw) {
  try {
    const url = new URL(String(raw).trim());
    if (!/^https?:$/.test(url.protocol)) return null;
    url.protocol = 'https:';
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) {
      if (TRACKING.test(key)) url.searchParams.delete(key);
    }
    url.searchParams.sort();
    url.pathname = url.pathname.replace(/\/+$/, '') || '/';
    return url.toString();
  } catch {
    return null;
  }
}

function cleanSummary(html, max = 240) {
  if (!html) return null;
  const spaced = String(html).replace(/<\/(p|div|li|h\d)>|<br\s*\/?>/gi, '$& ');
  const text = cheerio.load(spaced).text()
    .replace(/The post .* (appeared first on|first appeared on).*$/s, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return null;
  if (text.length <= max) return text;
  return `${text.slice(0, max).replace(/\s+\S*$/, '')}…`;
}

function toIso(value) {
  const date = new Date(value || NaN);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

// Returns null for items that are unusable, promotional or off-topic.
function toArticle(item, source, receivedAt) {
  const url = normalizeUrl(item.link);
  const title = cheerio.load(item.title || '').text().replace(/\s+/g, ' ').trim();
  if (!url || !title) return null;

  const summary = cleanSummary(item.description);
  const text = `${title} ${summary || ''} ${item.categories.join(' ')}`;
  const coins = detectCoins(text);
  if (source.coin && !coins.includes(source.coin)) coins.push(source.coin);

  if (source.type === 'media') {
    if (item.categories.some((c) => SPAM_TAG.test(c))) return null;
    if (SPAM_PATH.test(new URL(url).pathname)) return null;
    if (SPAM_TEXT.test(`${title} ${summary || ''}`) || HYPE.test(title)) return null;
    if (!coins.length && !CRYPTO.test(text)) return null;
  }

  return {
    id: hash(url),
    title,
    url,
    source: source.id,
    source_type: source.type,
    coins,
    summary,
    published_at: toIso(item.date),
    received_at: receivedAt,
  };
}

const STOP = new Set('a an the to of in on for and or as at by is are its with after from this that'.split(' '));
const tokens = (title) => new Set(
  title.toLowerCase().replace(/['’]/g, '').split(/[^a-z0-9]+/).filter((w) => w && !STOP.has(w))
);
const numbers = (set) => [...set].filter((w) => /\d/.test(w)).sort().join();

function sameStory(a, b) {
  if (a.key === b.key) return true;
  if (Math.min(a.words.size, b.words.size) < 5 || numbers(a.words) !== numbers(b.words)) return false;
  if (Math.abs(a.time - b.time) > 48 * 3600e3) return false;
  const shared = [...a.words].filter((w) => b.words.has(w)).length;
  return shared / (a.words.size + b.words.size - shared) >= 0.75;
}

// Keeps official blogs first, then the earliest publication of each story.
function dedupe(articles) {
  const rank = (a) => (a.source_type === 'official_blog' ? 0 : 1);
  const time = (a) => (a.published_at ? Date.parse(a.published_at) : Infinity);
  const kept = [];
  const urls = new Set();

  for (const article of [...articles].sort((a, b) => rank(a) - rank(b) || time(a) - time(b))) {
    if (urls.has(article.url)) continue;
    const words = tokens(article.title);
    const meta = { article, words, key: [...words].join(' ') || article.title, time: time(article) };
    if (kept.some((other) => sameStory(meta, other))) continue;
    urls.add(article.url);
    kept.push(meta);
  }

  return kept
    .map((k) => k.article)
    .sort((a, b) => Date.parse(b.published_at || 0) - Date.parse(a.published_at || 0));
}

module.exports = { toArticle, dedupe, normalizeUrl };

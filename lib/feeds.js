const axios = require('axios');
const cheerio = require('cheerio');
const { toArticle } = require('./process');

const TTL_MS = Math.min(Math.max(Number(process.env.CACHE_TTL_SECONDS) || 90, 60), 120) * 1000;
const TIMEOUT_MS = 3500;
const MAX_ITEMS = 40;

const cache = new Map();    // sourceId -> { at, articles, health }
const inflight = new Map(); // sourceId -> Promise

// Parses RSS 2.0 and Atom.
function parseFeed(xml) {
  const $ = cheerio.load(xml, { xmlMode: true });
  return $('item, entry').slice(0, MAX_ITEMS).map((_, el) => {
    const node = $(el);
    const first = (...tags) => {
      for (const tag of tags) {
        const value = node.children(tag).first().text().trim();
        if (value) return value;
      }
      return '';
    };
    const atomLink = node.children('link[rel="alternate"]').attr('href') ||
      node.children('link[href]').not('[rel]').attr('href');
    return {
      title: first('title'),
      link: atomLink || first('link', 'guid'),
      date: first('pubDate', 'published', 'dc\\:date', 'updated'),
      description: first('description', 'summary', 'content'),
      categories: node.children('category').map((__, c) => $(c).attr('term') || $(c).text()).get(),
    };
  }).get();
}

async function download(url) {
  const { data } = await axios.get(url, {
    timeout: TIMEOUT_MS,
    signal: AbortSignal.timeout(TIMEOUT_MS), // hard cap, including connect time
    responseType: 'text',
    maxContentLength: 10 * 1024 * 1024,
    headers: {
      'User-Agent': 'ChainBrief/2.0 (+https://github.com/hfakir/crypto-news-api)',
      Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml',
    },
  });
  return data;
}

async function refresh(source) {
  const previous = cache.get(source.id);
  // Keeps received_at stable for articles this instance has already seen.
  const seen = new Map((previous?.articles || []).map((a) => [a.id, a.received_at]));
  const started = Date.now();
  let error = 'no items in feed';

  for (const [index, url] of source.feeds.entries()) {
    try {
      const items = parseFeed(await download(url));
      if (!items.length) continue;
      const receivedAt = new Date().toISOString();
      const articles = items
        .map((item) => toArticle(item, source, receivedAt))
        .filter(Boolean)
        .map((a) => ({ ...a, received_at: seen.get(a.id) || a.received_at }));
      return {
        at: Date.now(),
        articles,
        health: {
          status: 'ok',
          feed: index ? 'fallback' : 'primary',
          count: articles.length,
          latency_ms: Date.now() - started,
          fetched_at: receivedAt,
        },
      };
    } catch (err) {
      error = err.response ? `HTTP ${err.response.status}` : err.code || 'fetch failed';
    }
  }

  // Serve the last good copy if there is one. Failures are cached too, to avoid hammering.
  const articles = previous?.articles || [];
  return {
    at: Date.now(),
    articles,
    health: {
      status: articles.length ? 'stale' : 'down',
      error,
      count: articles.length,
      latency_ms: Date.now() - started,
      fetched_at: previous?.health.fetched_at || null,
    },
  };
}

function getSource(source) {
  const hit = cache.get(source.id);
  if (hit && Date.now() - hit.at < TTL_MS) return Promise.resolve(hit);
  if (!inflight.has(source.id)) {
    inflight.set(source.id, refresh(source)
      .then((result) => { cache.set(source.id, result); return result; })
      .finally(() => inflight.delete(source.id)));
  }
  return inflight.get(source.id);
}

async function collect(sources) {
  const results = await Promise.all(sources.map(getSource));
  return {
    articles: results.flatMap((r) => r.articles),
    health: Object.fromEntries(sources.map((s, i) => [s.id, results[i].health])),
  };
}

module.exports = { collect, parseFeed };

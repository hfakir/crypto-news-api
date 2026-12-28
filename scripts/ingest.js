const { collect } = require('../lib/feeds');
const sources = require('../lib/sources');
const { toArticle, dedupe } = require('../lib/process');
const { analyzeSentiment, detectPrimaryCoin } = require('../lib/sentiment');
const { saveArticles, saveSourceHealth } = require('../lib/db');

async function runIngest() {
  const { articles, health } = await collect(sources);
  const receivedAt = new Date().toISOString();
  const byId = new Map(sources.map((s) => [s.id, s]));
  const mapped = articles
    .map((item) => toArticle(item, byId.get(item.source), receivedAt))
    .filter(Boolean);
  const processed = dedupe(mapped).map((a) => ({
    ...a,
    primary_coin: detectPrimaryCoin(a.title, a.coins),
    ...analyzeSentiment(a.title, a.summary),
  }));
  await saveSourceHealth(health);
  const res = await saveArticles(processed);
  return { count: processed.length, ...res };
}

if (require.main === module) {
  runIngest().then((r) => console.log(r)).catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { runIngest };

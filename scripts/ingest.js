const { collect } = require('../lib/feeds');
const { SOURCES } = require('../lib/sources');
const { processArticles } = require('../lib/process');
const { analyzeSentiment, detectPrimaryCoin } = require('../lib/sentiment');
const { saveArticles, saveSourceHealth } = require('../lib/db');

async function runIngest() {
  const { articles, health } = await collect(SOURCES);
  const processed = processArticles(articles).map((a) => ({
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

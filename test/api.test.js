const test = require('node:test');
const assert = require('node:assert');
const axios = require('axios');

const item = (title, link, category = 'News') =>
    `<item><title><![CDATA[${title}]]></title><link>${link}</link><category>${category}</category>` +
    '<pubDate>Sun, 27 Dec 2026 09:00:00 GMT</pubDate><description><![CDATA[<p>Short text.</p>]]></description></item>';
const rss = (...items) => `<rss version="2.0"><channel>${items.join('')}</channel></rss>`;
const atom = '<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>v9.9.9</title>' +
    '<link rel="alternate" href="https://github.com/anza-xyz/agave/releases/tag/v9.9.9"/>' +
    '<updated>2026-12-26T10:00:00Z</updated></entry></feed>';

// No network: every feed request is stubbed.
axios.get = async (url) => {
  if (url.includes('cointelegraph')) {
    return { data: rss(
          item('Bitcoin ETF inflows rise for third straight week', 'https://cointelegraph.com/news/a?utm_source=rss'),
          item('Best presale to buy now for 100x', 'https://cointelegraph.com/news/b'),
          item('Exchange announces token listing', 'https://cointelegraph.com/news/c', 'Press Release')) };
  }
  if (url.includes('coindesk')) {
    return { data: rss(item('Bitcoin ETF inflows rise for a third straight week', 'https://www.coindesk.com/a')) };
  }
  if (url.includes('agave')) return { data: atom };
  throw Object.assign(new Error('blocked'), { response: { status: 429 } });
};

const app = require('..');

test('v2 endpoints', async (t) => {
  const server = app.listen(0);
  t.after(() => server.close());
  const get = async (path, headers) => {
    const res = await fetch(`http://localhost:${server.address().port}${path}`, { headers });
    return { status: res.status, body: await res.json() };
  };

  const all = await get('/news?meta=true');
  assert.strictEqual(all.status, 200);
  assert.strictEqual(all.body.count, 2); // duplicate, presale and press release removed
  assert.strictEqual(all.body.source_health.solana.feed, 'fallback');
  assert.strictEqual(all.body.source_health.decrypt.status, 'down');

  const btc = await get('/news?coin=bitcoin');
  assert.ok(Array.isArray(btc.body));
  assert.deepStrictEqual(btc.body.map((a) => a.coins), [['BTC']]);
  assert.strictEqual(btc.body[0].summary, 'Short text.');
  assert.strictEqual(btc.body[0].published_at, '2026-12-27T09:00:00.000Z');
  assert.ok(!btc.body[0].url.includes('utm_'));

  assert.strictEqual((await get('/news?coin=nope')).status, 400);
  assert.strictEqual((await get('/news/nope')).status, 404);
  assert.strictEqual((await get('/news/decrypt')).status, 502);

  process.env.RAPIDAPI_PROXY_SECRET = 's3cret';
  assert.strictEqual((await get('/')).status, 403);
  assert.strictEqual((await get('/', { 'X-RapidAPI-Proxy-Secret': 's3cret' })).status, 200);
});
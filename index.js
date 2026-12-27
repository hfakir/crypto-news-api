const { timingSafeEqual } = require('crypto');
const express = require('express');
const SOURCES = require('./lib/sources');
const { collect } = require('./lib/feeds');
const { dedupe } = require('./lib/process');
const { resolveCoin, SUPPORTED } = require('./lib/coins');

const PORT = process.env.PORT || 8000;
const app = express();
app.disable('x-powered-by');

app.use((req, res, next) => {
    res.set({
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type, X-RapidAPI-Key, X-RapidAPI-Host',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Expose-Headers': 'X-Source-Health',
    });
    if (req.method === 'OPTIONS') return res.sendStatus(204);

    // Enforced only when RAPIDAPI_PROXY_SECRET is set.
    const secret = process.env.RAPIDAPI_PROXY_SECRET;
    if (secret) {
        const given = Buffer.from(req.get('X-RapidAPI-Proxy-Secret') || '');
        const expected = Buffer.from(secret);
        if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
            return res.status(403).json({ error: 'Access this API through RapidAPI' });
        }
    }
    next();
});

app.get('/', (req, res) => {
    res.json({
        name: 'ChainBrief API',
        version: '2.0.0',
        endpoints: ['/news', '/news/:sourceId'],
        sources: SOURCES.map((s) => s.id),
        coins: SUPPORTED,
    });
});

async function sendNews(req, res, sources) {
    let coin = null;
    if (req.query.coin !== undefined) {
        coin = typeof req.query.coin === 'string' ? resolveCoin(req.query.coin) : null;
        if (!coin) return res.status(400).json({ error: 'Unsupported coin', supported: SUPPORTED });
    }

    const { articles, health } = await collect(sources);
    res.set('X-Source-Health', Object.entries(health).map(([id, h]) => `${id}=${h.status}`).join(','));

    if (Object.values(health).every((h) => h.status === 'down')) {
        return res.status(502).json({ error: 'No news source is reachable', source_health: health });
    }

    let result = dedupe(articles);
    if (coin) result = result.filter((a) => a.coins.includes(coin));

    // A bare array keeps v1 clients working; ?meta=true adds source health.
    if (req.query.meta === 'true') {
        return res.json({ count: result.length, source_health: health, articles: result });
    }
    res.json(result);
}

app.get('/news', (req, res) => sendNews(req, res, SOURCES));

app.get('/news/:sourceId', (req, res) => {
    const source = SOURCES.find((s) => s.id === req.params.sourceId.toLowerCase());
    if (!source) {
        return res.status(404).json({ error: 'Unknown source', sources: SOURCES.map((s) => s.id) });
    }
    return sendNews(req, res, [source]);
});

app.use((req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
});

// Vercel imports the app; `node index.js` listens locally.
if (require.main === module) {
    app.listen(PORT, () => console.log(`ChainBrief API on port ${PORT}`));
}
module.exports = app;

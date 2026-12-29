const { timingSafeEqual } = require('crypto');
const express = require('express');
const SOURCES = require('./lib/sources');
const { collect } = require('./lib/feeds');
const { dedupe } = require('./lib/process');
const { resolveCoin, SUPPORTED } = require('./lib/coins');
const { getSupabase } = require('./lib/db');

const PORT = process.env.PORT || 8000;
const app = express();
app.disable('x-powered-by');

app.use((req, res, next) => {
    res.set({
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type, X-RapidAPI-Key, X-RapidAPI-Host',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Expose-Headers': 'X-Source-Health',
        'X-Content-Type-Options': 'nosniff',
    });
    if (req.method === 'OPTIONS') return res.sendStatus(204);

    // Enforced only when RAPIDAPI_PROXY_SECRET is set.
    // Allow '/' for RapidAPI daily health check.
    const secret = process.env.RAPIDAPI_PROXY_SECRET;
    if (secret && req.path !== '/') {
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

async function readFromDb(sb, sourceIds, coin) {
    let query = sb
        .from('articles')
        .select('*')
        .order('published_at', { ascending: false })
        .limit(100);

    if (sourceIds && sourceIds.length) {
        query = query.in('source', sourceIds);
    }
    if (coin) {
        query = query.contains('coins', [coin]);
    }

    const { data: articles, error: aErr } = await query;
    if (aErr) throw aErr;

    let healthQuery = sb.from('source_health').select('*');
    if (sourceIds && sourceIds.length) {
        healthQuery = healthQuery.in('source_id', sourceIds);
    }
    const { data: healthRows, error: hErr } = await healthQuery;
    if (hErr) throw hErr;

    const health = {};
    for (const row of healthRows || []) {
        health[row.source_id] = {
            status: row.status,
            feed: row.feed,
            count: row.count,
            latency_ms: row.latency_ms,
            error: row.last_error || undefined,
            fetched_at: row.fetched_at,
        };
    }

    return { articles: articles || [], health };
}

async function sendNews(req, res, sources) {
    let coin = null;
    if (req.query.coin !== undefined) {
        coin = typeof req.query.coin === 'string' ? resolveCoin(req.query.coin) : null;
        if (!coin) return res.status(400).json({ error: 'Unsupported coin', supported: SUPPORTED });
    }

    let result;
    let health;

    const sb = getSupabase();
    if (sb) {
        try {
            const dbData = await readFromDb(sb, sources.map((s) => s.id), coin);
            result = dbData.articles;
            health = dbData.health;
        } catch (err) {
            console.error('Supabase read error, falling back to live feeds:', err.message);
        }
    }

    // Fallback to live RSS feeds if DB is unavailable or empty
    if (!result || !result.length) {
        const live = await collect(sources);
        health = live.health;
        if (Object.values(health).every((h) => h.status === 'down')) {
            return res.status(502).json({ error: 'No news source is reachable', source_health: health });
        }
        result = dedupe(live.articles);
        if (coin) result = result.filter((a) => a.coins.includes(coin));
    }

    res.set({
        'X-Source-Health': Object.entries(health).map(([id, h]) => `${id}=${h.status}`).join(','),
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=30',
    });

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
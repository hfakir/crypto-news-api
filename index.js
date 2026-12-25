const express = require('express');
const axios = require('axios');
const cheerio = require('cheerio');

const app = express();
const PORT = process.env.PORT || 8000;

const sources = [
    {
        name: 'cointelegraph',
        address: 'https://cointelegraph.com/tags/bitcoin',
        base: 'https://cointelegraph.com'
    },
    {
        name: 'newsbtc',
        address: 'https://www.newsbtc.com/news/bitcoin/',
        base: ''
    }
];

const KEYWORDS = ['crypto', 'bitcoin', 'ethereum', 'btc', 'eth', 'blockchain', 'altcoin', 'defi', 'solana'];
const BLOCKED_PATHS = ['/price-indexes/', '/tags/', '/currencies/', '/author/', '/press-releases/', '/about/', '/best-'];

// Cache simple f memory (60 seconds)
let cache = {
    timestamp: 0,
    articles: []
};
const CACHE_TTL_MS = 60 * 1000;

function normalizeUrl(href, base) {
    if (!href) return null;
    const cleanHref = href.trim();
    if (cleanHref.startsWith('http://') || cleanHref.startsWith('https://')) {
        return cleanHref;
    }
    if (!base) return null;
    return `${base.replace(/\/+$/, '')}/${cleanHref.replace(/^\/+/, '')}`;
}

async function scrapeSource(source) {
    const articles = [];
    try {
        const response = await axios.get(source.address, {
            timeout: 10000,
            headers: {
                'User-Agent':
                    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
                'Accept-Language': 'en-US,en;q=0.9'
            }
        });

        const $ = cheerio.load(response.data);
        const seenUrls = new Set();

        $('a').each((_, el) => {
            const rawTitle = $(el).text().replace(/\s+/g, ' ').trim();
            const href = $(el).attr('href');
            const fullUrl = normalizeUrl(href, source.base);

            if (!rawTitle || rawTitle.length < 15 || !fullUrl) return;
            if (BLOCKED_PATHS.some((path) => fullUrl.includes(path))) return;
            if (seenUrls.has(fullUrl)) return;

            const hay = `${rawTitle} ${fullUrl}`.toLowerCase();
            const matchesKeyword = KEYWORDS.some((kw) => hay.includes(kw));

            if (matchesKeyword) {
                seenUrls.add(fullUrl);
                articles.push({
                    title: rawTitle,
                    url: fullUrl,
                    source: source.name
                });
            }
        });
    } catch (err) {
        console.error(`Error scraping ${source.name}:`, err.message);
    }
    return articles;
}

async function getAllArticles(forceRefresh = false) {
    const now = Date.now();
    if (!forceRefresh && cache.articles.length > 0 && now - cache.timestamp < CACHE_TTL_MS) {
        return cache.articles;
    }

    const results = await Promise.all(sources.map((source) => scrapeSource(source)));
    const flat = results.flat();

    const uniqueMap = new Map();
    for (const item of flat) {
        if (!uniqueMap.has(item.url)) {
            uniqueMap.set(item.url, item);
        }
    }

    const articles = Array.from(uniqueMap.values());
    cache = { timestamp: now, articles };
    return articles;
}

// GET /
app.get('/', (req, res) => {
    res.json({
        message: 'Welcome to my Crypto News API',
        endpoints: {
            allNews: '/news',
            bySource: '/news/:sourceId',
            availableSources: sources.map((s) => s.name)
        }
    });
});

// GET /news
app.get('/news', async (req, res) => {
    try {
        const articles = await getAllArticles();
        res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate');
        res.json({
            count: articles.length,
            articles
        });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch crypto news' });
    }
});

// GET /news/:sourceId
app.get('/news/:sourceId', async (req, res) => {
    const sourceId = req.params.sourceId.toLowerCase();
    const matchedSource = sources.find((s) => s.name.toLowerCase() === sourceId);

    if (!matchedSource) {
        return res.status(404).json({
            error: `Source "${req.params.sourceId}" not found`,
            availableSources: sources.map((s) => s.name)
        });
    }

    try {
        const allArticles = await getAllArticles();
        const filtered = allArticles.filter((a) => a.source === matchedSource.name);
        res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate');
        res.json({
            source: matchedSource.name,
            count: filtered.length,
            articles: filtered
        });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch source news' });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
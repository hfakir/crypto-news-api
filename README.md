# ChainBrief API

![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?logo=express&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white)

![ChainBrief API RapidAPI Response](rapidapi-response.png)

Crypto news from media outlets and official project blogs as one deduplicated JSON feed, filterable by coin, with built-in coin tagging and sentiment analysis.

```
GET /news?coin=btc
```

```json
[
  {
    "id": "3f9a1c0b7d2e4a61",
    "title": "Example Bitcoin headline",
    "url": "https://cointelegraph.com/news/example-article",
    "source": "cointelegraph",
    "source_type": "media",
    "primary_coin": "BTC",
    "coins": "BTC",
    "sentiment_label": "positive",
    "sentiment_score": 0.72,
    "sentiment_confidence": 0.85,
    "summary": "A short, plain-text snippet from the feed…",
    "published_at": "2026-12-27T09:00:00.000Z",
    "received_at": "2026-12-27T09:01:12.480Z"
  }
]
```

Examples in this file are illustrative.

## Endpoints

| Method | Path              | Description                          |
| ------ | ----------------- | ------------------------------------ |
| GET    | `/`               | Version, sources and supported coins |
| GET    | `/news`           | All sources, newest first            |
| GET    | `/news/:sourceId` | One source                           |

| Query    | Applies to         | Description                                   |
| -------- | ------------------ | --------------------------------------------- |
| `coin`   | both news routes   | Ticker or name: `btc`, `eth`, `solana`, …     |
| `meta`   | both news routes   | `true` wraps the result with `source_health`  |

Coins: BTC, ETH, SOL, XRP, BNB, ADA, DOGE, AVAX, LINK, DOT, TRX, TON, LTC, SHIB.

### `GET /news?meta=true`

```json
{
  "count": 1,
  "source_health": {
    "cointelegraph": { "status": "ok", "feed": "primary", "count": 28, "latency_ms": 412, "fetched_at": "2026-12-27T09:01:12.480Z" },
    "decrypt": { "status": "down", "error": "HTTP 429", "count": 0, "latency_ms": 230, "fetched_at": null }
  },
  "articles": "…same objects as above"
}
```

`status` is `ok`, `stale` (last good copy) or `down`. Every news response also carries an `X-Source-Health` header.

### Fields

| Field                  | Notes                                                           |
| ---------------------- | --------------------------------------------------------------- |
| `id`                   | Hash of the normalized URL                                      |
| `source_type`          | `media` or `official_blog`                                      |
| `primary_coin`         | Main detected coin ticker, may be `null`                        |
| `coins`                | Detected tickers, may be empty                                  |
| `sentiment_label`      | Sentiment classification (`positive`, `negative`, `neutral`)    |
| `sentiment_score`      | Sentiment polarity score                                        |
| `sentiment_confidence` | Confidence score for the sentiment analysis                     |
| `summary`              | Plain text, may be `null`                                       |
| `published_at`         | UTC time from the source, may be `null`                         |
| `received_at`          | UTC time this server instance first saw it; resets on cold start |

### Errors

| Status | Meaning                                |
| ------ | -------------------------------------- |
| 400    | Unsupported `coin`                     |
| 403    | Missing or wrong RapidAPI proxy secret |
| 404    | Unknown route or source                |
| 500    | Internal error                         |
| 502    | No requested source is reachable       |

## Sources

| `sourceId`      | Type            | Publisher                                  |
| --------------- | --------------- | ------------------------------------------ |
| `cointelegraph` | `media`         | Cointelegraph                              |
| `newsbtc`       | `media`         | NewsBTC                                    |
| `bitcoinist`    | `media`         | Bitcoinist                                 |
| `coindesk`      | `media`         | CoinDesk                                   |
| `decrypt`       | `media`         | Decrypt                                    |
| `theblock`      | `media`         | The Block                                  |
| `ethereum`      | `official_blog` | Ethereum Foundation Blog                   |
| `solana`        | `official_blog` | Solana News; falls back to Agave releases  |

## How it works

- RSS/Atom feeds are fetched concurrently, with a 3.5 s timeout per request.
- Results are cached in memory for 90 s (`CACHE_TTL_SECONDS`, 60–120).
- Duplicates are removed by URL and title similarity.
- Sponsored posts, press releases, hype and off-topic items from media are filtered by keyword rules.

## Run locally

```bash
git clone https://github.com/hfakir/crypto-news-api.git
cd crypto-news-api
npm install
npm run dev        # or: npm start
npm test
```

Default port: `8000` (`PORT` overrides it).

## Deploy (Vercel)

Import the repository in Vercel, or run `npx vercel --prod`. The Express app is exported from `index.js`.

| Variable                | Required    | Purpose                             |
| ----------------------- | ----------- | ----------------------------------- |
| `RAPIDAPI_PROXY_SECRET` | Recommended | Rejects requests that bypass RapidAPI |
| `CACHE_TTL_SECONDS`     | No          | Cache lifetime                      |

## RapidAPI

Try it live on RapidAPI: [ChainBrief API on RapidAPI](https://rapidapi.com/hfakir-_Vw8L47y4/api/chainbrief-api)

| Plan | Quota                          |
| ---- | ------------------------------ |
| Free | 1,000 requests/month           |
| Pro  | 20,000 requests/month ($19/mo) |

## Contact

**Hicham Fakir**

- Email: `fakirrhicham@gmail.com`
# crypto-news-api

![Node.js](https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?logo=express&logoColor=white)
![Axios](https://img.shields.io/badge/Axios-5A29E4?logo=axios&logoColor=white)
![Cheerio](https://img.shields.io/badge/Cheerio-E88C1F)

A REST API that scrapes crypto news headlines from multiple sources and returns them as JSON.

- Keyword filtering
- URL normalization and deduplication
- 60-second in-memory cache

## Quick start

```bash
git clone https://github.com/hfakir/crypto-news-api.git
cd crypto-news-api
npm install
npm start          # nodemon index.js
```

The server listens on `process.env.PORT`, or `8000` by default.

```bash
curl http://localhost:8000/news
```

## Endpoints

| Method | Path              | Description                  |
| ------ | ----------------- | ---------------------------- |
| GET    | `/`               | API welcome message          |
| GET    | `/news`           | Articles from all sources    |
| GET    | `/news/:sourceId` | Articles from a single source |

The responses below are illustrative.

### `GET /`

```json
{
  "message": "Welcome to the Crypto News API"
}
```

### `GET /news`

```json
[
  {
    "title": "Example Bitcoin headline",
    "url": "https://cointelegraph.com/news/example-article",
    "source": "cointelegraph"
  },
  {
    "title": "Example Ethereum headline",
    "url": "https://www.newsbtc.com/news/example-article",
    "source": "newsbtc"
  }
]
```

### `GET /news/:sourceId`

```bash
curl http://localhost:8000/news/bitcoinist
```

```json
[
  {
    "title": "Example crypto headline",
    "url": "https://bitcoinist.com/example-article",
    "source": "bitcoinist"
  }
]
```

## Sources

| `sourceId`      | Website                                        |
| --------------- | ---------------------------------------------- |
| `cointelegraph` | [cointelegraph.com](https://cointelegraph.com) |
| `bitcoinist`    | [bitcoinist.com](https://bitcoinist.com)       |
| `newsbtc`       | [newsbtc.com](https://www.newsbtc.com)         |

Scrapers depend on each site's HTML, so a markup change can break a source.

## Deployment (planned)

### Heroku

Add a `Procfile` so production runs without Nodemon:

```
web: node index.js
```

Then deploy with Git:

```bash
heroku login
heroku create
git push heroku main
```

The cache lives in process memory: it is separate on each dyno and cleared on restart.

### RapidAPI

| Plan | Quota                |
| ---- | -------------------- |
| Free | 1,000 requests/month |
| Pro  | Paid tier (TBA)      |

Before listing, restrict direct access to the origin server, for example by checking the `X-RapidAPI-Proxy-Secret` request header.

## Contact

**Hicham Fakir**

- LinkedIn: [hichamfakir](https://www.linkedin.com/in/hichamfakir)
- Email: `fakirrhicham@gmail.com`
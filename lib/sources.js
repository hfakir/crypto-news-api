// Feeds are tried in order: the first that returns items wins.
const media = (id, ...feeds) => ({ id, type: 'media', feeds });
const official = (id, coin, ...feeds) => ({ id, type: 'official_blog', coin, feeds });

module.exports = [
  media('cointelegraph', 'https://cointelegraph.com/rss'),
  media('newsbtc', 'https://www.newsbtc.com/feed/'),
  media('bitcoinist', 'https://bitcoinist.com/feed/'),
  media('coindesk', 'https://www.coindesk.com/arc/outboundfeeds/rss/?outputType=xml'),
  media('decrypt', 'https://decrypt.co/feed'),
  media('theblock', 'https://www.theblock.co/rss.xml'),
  official('ethereum', 'ETH', 'https://blog.ethereum.org/en/feed.xml'),
  // solana.com may answer bots with a 429 challenge; Agave validator releases are the fallback.
  official('solana', 'SOL',
    'https://solana.com/news/rss.xml',
    'https://github.com/anza-xyz/agave/releases.atom'),
];

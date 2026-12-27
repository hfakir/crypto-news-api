// [ticker, case-insensitive names, case-sensitive pattern]
const COINS = [
  ['BTC', 'bitcoin(?! cash)', 'BTC'],
  ['ETH', 'ethereum(?! classic)', 'ETH|Ether'],
  ['SOL', 'solana', 'SOL'],
  ['XRP', 'ripple', 'XRP'],
  ['BNB', 'binance coin', 'BNB'],
  ['ADA', 'cardano', 'ADA'],
  ['DOGE', 'dogecoin', 'DOGE'],
  ['AVAX', null, 'AVAX|Avalanche'],
  ['LINK', 'chainlink', 'LINK'],
  ['DOT', 'polkadot', 'DOT'],
  ['TRX', null, 'TRX|TRON|Tron'],
  ['TON', 'toncoin', 'TON'],
  ['LTC', 'litecoin', 'LTC'],
  ['SHIB', 'shiba inu', 'SHIB'],
].map(([ticker, names, exact]) => ({
  ticker,
  names,
  patterns: [
    names && new RegExp(`\\b(?:${names})\\b`, 'i'),
    new RegExp(`(?:\\$${ticker}|\\b(?:${exact}))\\b`),
  ].filter(Boolean),
}));

const detectCoins = (text) =>
  COINS.filter((c) => c.patterns.some((p) => p.test(text))).map((c) => c.ticker);

// Accepts a ticker (btc) or a name (bitcoin). Returns null if unsupported.
function resolveCoin(input) {
  const value = String(input).trim().toLowerCase();
  const match = COINS.find(
    (c) => c.ticker.toLowerCase() === value ||
      (c.names && new RegExp(`^(?:${c.names})$`, 'i').test(value))
  );
  return match ? match.ticker : null;
}

module.exports = { detectCoins, resolveCoin, SUPPORTED: COINS.map((c) => c.ticker) };

const BULLISH = ['surge','surges','rally','rallies','bullish','breakout','inflow','inflows','approve','approved','approval','adoption','launch','launches','upgrade','gain','gains','soar','soars','high','highs','record','buy','buys','accumulation','accumulate','partnership','integration','recover','rebound'];
const BEARISH = ['crash','crashes','dump','dumps','bearish','plunge','plunges','outflow','outflows','hack','hacked','exploit','exploited','breach','stolen','theft','ban','banned','lawsuit','sue','sued','sec','fine','drop','drops','fall','falls','low','lows','sell','selloff','liquidation','liquidations','loss','losses','fraud','scam','ponzi','collapse','shutdown','delay','warning'];
const NEG = new Set(['not','no','never','fails','failed','unable','unlikely']);

function analyzeSentiment(title = '', summary = '') {
  const tokens = `${title} ${title} ${summary}`.toLowerCase().match(/[a-z0-9]+/g) || [];
  let score = 0, hits = 0;
  for (let i = 0; i < tokens.length; i++) {
    const w = tokens[i], neg = i > 0 && NEG.has(tokens[i - 1]);
    if (BULLISH.includes(w)) { score += neg ? -1 : 1; hits++; }
    else if (BEARISH.includes(w)) { score += neg ? 1 : -1; hits++; }
  }
  if (!hits) return { sentiment_label: 'neutral', sentiment_score: 0, sentiment_confidence: 0.4 };
  const n = Math.max(-1, Math.min(1, Number((score / Math.max(3, hits)).toFixed(2))));
  return {
    sentiment_label: n > 0.15 ? 'bullish' : n < -0.15 ? 'bearish' : 'neutral',
    sentiment_score: n,
    sentiment_confidence: Number(Math.min(0.95, 0.5 + hits * 0.1).toFixed(2)),
  };
}

function detectPrimaryCoin(title = '', coins = []) {
  if (!Array.isArray(coins) || !coins.length) return null;
  if (coins.length === 1) return coins[0];
  const u = title.toUpperCase();
  return coins.find((c) => u.includes(c)) || coins[0];
}

module.exports = { analyzeSentiment, detectPrimaryCoin };

const { createClient } = require('@supabase/supabase-js');

function getSupabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

async function saveArticles(articles) {
  const sb = getSupabase();
  if (!sb || !articles.length) return { saved: 0 };
  const { error } = await sb.from('articles').upsert(articles, { onConflict: 'id', ignoreDuplicates: true });
  if (error) throw error;
  return { saved: articles.length };
}

async function saveSourceHealth(healthMap) {
  const sb = getSupabase();
  if (!sb || !healthMap) return;
  const rows = Object.entries(healthMap).map(([source_id, h]) => ({
    source_id, status: h.status || 'unknown', feed: h.feed || null,
    count: h.count || 0, latency_ms: h.latency_ms || 0,
    last_error: h.error || null, fetched_at: h.fetched_at || new Date().toISOString(),
  }));
  if (rows.length) await sb.from('source_health').upsert(rows, { onConflict: 'source_id' });
}

async function queryArticles({ coin, source, source_type, q, since, sentiment, limit = 50 } = {}) {
  const sb = getSupabase();
  if (!sb) return null;
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
  let query = sb.from('articles').select('*').order('published_at', { ascending: false }).limit(safeLimit);
  if (coin) query = query.contains('coins', [coin.toUpperCase()]);
  if (source) query = query.eq('source', source);
  if (source_type) query = query.eq('source_type', source_type);
  if (sentiment) query = query.eq('sentiment_label', sentiment.toLowerCase());
  if (since) query = query.gte('published_at', new Date(since).toISOString());
  if (q) query = query.or(`title.ilike.%${q}%,summary.ilike.%${q}%`);
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

module.exports = { getSupabase, saveArticles, saveSourceHealth, queryArticles };

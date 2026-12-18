require('dotenv').config();
const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname)));

// In-memory cache to respect free-tier API rate limits (60 seconds)
const cache = {
  live: { data: null, fetchedAt: 0 },
  history: {}
};
const LIVE_CACHE_TTL_MS = 60 * 1000;

async function fetchUsdToInr() {
  if (process.env.FX_API_KEY) {
    const res = await fetch(`https://v6.exchangerate-api.com/v6/${process.env.FX_API_KEY}/pair/USD/INR`);
    if (!res.ok) throw new Error(`FX API HTTP ${res.status}`);
    const json = await res.json();
    if (json.result !== 'success') throw new Error('FX API returned error');
    return {
      rate: Number(json.conversion_rate),
      source: 'ExchangeRate-API',
      updatedAt: new Date(json.time_last_update_unix * 1000).toISOString()
    };
  }

  // Free, keyless ECB-backed USD/INR fallback via Frankfurter
  const res = await fetch('https://api.frankfurter.app/latest?from=USD&to=INR');
  if (!res.ok) throw new Error(`Frankfurter FX HTTP ${res.status}`);
  const json = await res.json();
  return {
    rate: Number(json.rates.INR),
    source: 'Frankfurter (ECB)',
    updatedAt: `${json.date}T00:00:00Z`
  };
}

async function fetchGoldSpotUsd() {
  const apiKey = process.env.METAL_API_KEY;
  const provider = (process.env.METAL_API_PROVIDER || 'metalpriceapi').toLowerCase();

  if (!apiKey || apiKey === 'your_metal_api_key_here') {
    const err = new Error('METAL_API_KEY is not configured in .env');
    err.code = 'MISSING_API_KEY';
    throw err;
  }

  if (provider === 'goldapi') {
    const res = await fetch('https://www.goldapi.io/api/XAU/USD', {
      headers: { 'x-access-token': apiKey, 'Content-Type': 'application/json' }
    });
    if (!res.ok) throw new Error(`GoldAPI HTTP ${res.status}`);
    const json = await res.json();
    return {
      xauUsd: Number(json.price),
      changePercent: typeof json.chp === 'number' ? Number(json.chp) : null,
      prevClose: typeof json.prev_close_price === 'number' ? Number(json.prev_close_price) : null,
      source: 'GoldAPI.io',
      updatedAt: new Date((json.timestamp || Math.floor(Date.now() / 1000)) * 1000).toISOString()
    };
  }

  // Default: MetalpriceAPI
  const url = `https://api.metalpriceapi.com/v1/latest?api_key=${encodeURIComponent(apiKey)}&base=USD&currencies=XAU`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`MetalpriceAPI HTTP ${res.status}`);
  const json = await res.json();
  if (!json.success || !json.rates) {
    throw new Error(json.error?.message || 'Invalid MetalpriceAPI response');
  }
  const usdPerXau = json.rates.USDXAU ? Number(json.rates.USDXAU) : 1 / Number(json.rates.XAU);
  return {
    xauUsd: usdPerXau,
    changePercent: null,
    prevClose: null,
    source: 'MetalpriceAPI',
    updatedAt: new Date((json.timestamp || Math.floor(Date.now() / 1000)) * 1000).toISOString()
  };
}

// GET /api/gold-price — Live XAU/USD + USD/INR
app.get('/api/gold-price', async (req, res) => {
  try {
    const now = Date.now();
    if (cache.live.data && now - cache.live.fetchedAt < LIVE_CACHE_TTL_MS) {
      return res.json({ ...cache.live.data, cached: true });
    }

    const [gold, fx] = await Promise.all([fetchGoldSpotUsd(), fetchUsdToInr()]);
    const payload = {
      available: true,
      xauUsd: gold.xauUsd,
      xauChangePercent: gold.changePercent,
      usdInr: fx.rate,
      sources: { gold: gold.source, fx: fx.source },
      updatedAt: gold.updatedAt,
      fetchedAt: new Date().toISOString()
    };

    cache.live = { data: payload, fetchedAt: now };
    res.json(payload);
  } catch (err) {
    const status = err.code === 'MISSING_API_KEY' ? 503 : 502;
    res.status(status).json({
      available: false,
      error: err.message,
      code: err.code || 'UPSTREAM_ERROR'
    });
  }
});

// GET /api/historical?range=1M — Historical XAU/INR series from MetalpriceAPI timeframe endpoint
// GET /api/historical?range=1M — Free historical Gold (GC=F) + Frankfurter USD/INR
app.get('/api/historical', async (req, res) => {
  const range = String(req.query.range || '1M').toUpperCase();
  const rangeMap = {
    '1D':  { yRange: '1d',  interval: '30m' },
    '1W':  { yRange: '5d',  interval: '1d'  },
    '1M':  { yRange: '1mo', interval: '1d'  },
    '3M':  { yRange: '3mo', interval: '1d'  },
    '6M':  { yRange: '6mo', interval: '1d'  },
    '1Y':  { yRange: '1y',  interval: '1wk' },
    'ALL': { yRange: '5y',  interval: '1mo' }
  };
  const cfg = rangeMap[range] || rangeMap['1M'];
  const cacheKey = `${range}_${new Date().toISOString().slice(0, 10)}`;

  if (cache.history[cacheKey]) {
    return res.json(cache.history[cacheKey]);
  }

  try {
    const [fx, yRes] = await Promise.all([
      fetchUsdToInr(),
      fetch(`https://query1.finance.yahoo.com/v8/finance/chart/GC=F?range=${cfg.yRange}&interval=${cfg.interval}`, {
        headers: { 'User-Agent': 'Mozilla/5.0' }
      })
    ]);

    if (!yRes.ok) throw new Error(`Historical Gold Feed HTTP ${yRes.status}`);
    const json = await yRes.json();
    const result = json.chart?.result?.[0];
    const timestamps = result?.timestamp || [];
    const closes = result?.indicators?.quote?.[0]?.close || [];

    const points = timestamps
      .map((ts, i) => {
        const xauUsd = closes[i];
        if (!Number.isFinite(xauUsd) || xauUsd <= 0) return null;
        const d = new Date(ts * 1000);
        const date = range === '1D'
          ? d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
          : d.toISOString().slice(0, 10);
        const inrPerGram24K = (xauUsd * fx.rate) / 31.1034768;
        return {
          date,
          xauUsd: Number(xauUsd.toFixed(2)),
          usdInr: Number(fx.rate.toFixed(4)),
          inrPerGram24K: Number(inrPerGram24K.toFixed(2)),
          inrPer10g24K: Number((inrPerGram24K * 10).toFixed(2))
        };
      })
      .filter(Boolean);

    const payload = {
      available: points.length > 0,
      range,
      source: `COMEX Gold (GC=F) + ${fx.source}`,
      points
    };
    cache.history[cacheKey] = payload;
    res.json(payload);
  } catch (err) {
    res.status(502).json({ available: false, range, error: err.message });
  }
});
app.listen(PORT, () => {
  console.log(`VALUE GOLD server running at http://localhost:${PORT}`);
});

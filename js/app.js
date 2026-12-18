(() => {
  const REFRESH_INTERVAL_MS = 60 * 1000;
  const appState = {
    live: null,
    historicalStats: null
  };

  function setApiBanner(visible, message = '') {
    const banner = document.getElementById('apiStatusBanner');
    const msgEl = document.getElementById('apiStatusMessage');
    banner.hidden = !visible;
    if (message) msgEl.textContent = message;
  }

  function updateLiveUI(data) {
    const inr24kGram = ValueGoldCurrency.calcInrPerGram(data.xauUsd, data.usdInr, 24);
    const inr22kGram = ValueGoldCurrency.calcInrPerGram(data.xauUsd, data.usdInr, 22);
    const inr24k10g = inr24kGram * 10;
    const gst1g = inr24kGram * 0.03;
    const total1g = inr24kGram + gst1g;
    const updatedStr = new Date(data.updatedAt).toLocaleTimeString();

    document.getElementById('heroStatusDot').className = 'status-dot live';
    document.getElementById('heroLivePrice').textContent = ValueGoldCurrency.formatINR(inr24kGram);
    document.getElementById('heroSourceLabel').textContent = `Source: ${data.sources.gold} + ${data.sources.fx}`;
    document.getElementById('heroLastUpdated').textContent = `Updated ${updatedStr}`;
    document.getElementById('heroFeedStateText').textContent = 'Live';
    document.getElementById('heroFeedStateBadge').className = 'badge-pill badge-success';

    if (typeof data.xauChangePercent === 'number') {
      const badge = document.getElementById('heroChangeBadge');
      const isUp = data.xauChangePercent >= 0;
      badge.hidden = false;
      badge.className = `badge-pill ${isUp ? 'badge-success' : 'badge-error'}`;
      document.getElementById('heroChangeIcon').textContent = isUp ? 'trending_up' : 'trending_down';
      document.getElementById('heroChangeText').textContent = `${isUp ? '+' : ''}${data.xauChangePercent.toFixed(2)}%`;
    }

    document.getElementById('stripXauUsd').textContent = ValueGoldCurrency.formatUSD(data.xauUsd);
    document.getElementById('stripUsdInr').textContent = `₹${data.usdInr.toFixed(2)}`;
    document.getElementById('stripInr10g').textContent = ValueGoldCurrency.formatINR(inr24k10g);

    document.getElementById('dashboardUpdatedAt').textContent = `Last update: ${updatedStr}`;
    document.getElementById('dashXauUsd').textContent = ValueGoldCurrency.formatUSD(data.xauUsd);
    document.getElementById('dashXauSource').textContent = `Provider: ${data.sources.gold}`;
    document.getElementById('dashXauTime').textContent = updatedStr;

    document.getElementById('dashUsdInr').textContent = `₹${data.usdInr.toFixed(2)}`;
    document.getElementById('dashFxSource').textContent = `Provider: ${data.sources.fx}`;
    document.getElementById('dashFxTime').textContent = updatedStr;

    document.getElementById('dashInr24k').textContent = ValueGoldCurrency.formatINR(inr24kGram);
    document.getElementById('dashInr22k').textContent = ValueGoldCurrency.formatINR(inr22kGram);

    document.getElementById('dashGstBase').textContent = ValueGoldCurrency.formatINR(inr24kGram);
    document.getElementById('dashGstTax').textContent = ValueGoldCurrency.formatINR(gst1g);
    document.getElementById('dashGstTotal').textContent = ValueGoldCurrency.formatINR(total1g);

    ValueGoldCalculator.syncLiveRates(data.xauUsd, data.usdInr);
    ValueGoldAlerts.checkAlerts({ '24K': inr24kGram, '22K': inr22kGram, 'XAU': data.xauUsd });
    ValueGoldRecommendation.evaluate({
      current10gInr: inr24k10g,
      historicalStats: appState.historicalStats,
      updatedAt: data.updatedAt
    });
  }

  async function refreshLiveFeed() {
    document.getElementById('heroFeedStateText').textContent = 'Updating…';
    try {
      const data = await ValueGoldAPI.fetchLiveGold();
      appState.live = data;
      setApiBanner(false);
      updateLiveUI(data);
    } catch (err) {
      document.getElementById('heroStatusDot').className = 'status-dot offline';
      document.getElementById('heroFeedStateText').textContent = 'Unavailable';
      document.getElementById('heroFeedStateBadge').className = 'badge-pill badge-error';
      document.getElementById('dashboardUpdatedAt').textContent = 'Live feed unavailable';
      setApiBanner(true, `${err.message}. Add your API key to .env and restart the Node server.`);
      ValueGoldRecommendation.evaluate({ current10gInr: null, historicalStats: null });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    ValueGoldClock.init();
    ValueGoldCalculator.init();
    ValueGoldAlerts.init();
    ValueGoldForms.init();

    ValueGoldChart.init((stats) => {
      appState.historicalStats = stats;
      const inr10g = appState.live
        ? ValueGoldCurrency.calcInrPerGram(appState.live.xauUsd, appState.live.usdInr, 24) * 10
        : null;
      ValueGoldRecommendation.evaluate({
        current10gInr: inr10g,
        historicalStats: stats,
        updatedAt: appState.live?.updatedAt
      });
    });

    document.getElementById('retryApiBtn').addEventListener('click', refreshLiveFeed);

    refreshLiveFeed();
    ValueGoldChart.loadRange('1M', (stats) => {
      appState.historicalStats = stats;
      if (appState.live) {
        const inr10g = ValueGoldCurrency.calcInrPerGram(appState.live.xauUsd, appState.live.usdInr, 24) * 10;
        ValueGoldRecommendation.evaluate({
          current10gInr: inr10g,
          historicalStats: stats,
          updatedAt: appState.live.updatedAt
        });
      }
    });

    setInterval(refreshLiveFeed, REFRESH_INTERVAL_MS);
  });
})();

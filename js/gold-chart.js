const ValueGoldChart = (() => {
  let mainChart = null;
  let sparkChart = null;
  let activeRange = '1M';

  function renderHeroSparkline(points) {
    const canvas = document.getElementById('heroSparklineCanvas');
    if (!canvas || typeof Chart === 'undefined' || !points || points.length < 2) return;

    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, 'rgba(212, 175, 55, 0.35)');
    grad.addColorStop(1, 'rgba(212, 175, 55, 0)');

    if (sparkChart) sparkChart.destroy();
    sparkChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: points.map((p) => p.date),
        datasets: [{
          data: points.map((p) => p.inrPerGram24K),
          borderColor: '#F5D76E',
          borderWidth: 2,
          fill: true,
          backgroundColor: grad,
          tension: 0.35,
          pointRadius: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
        scales: { x: { display: false }, y: { display: false } }
      }
    });
  }

  function renderMainChart(points, sourceLabel) {
    const canvas = document.getElementById('goldHistoryChart');
    const emptyState = document.getElementById('chartEmptyState');
    const sourceTag = document.getElementById('chartSourceTag');
    const readout = document.getElementById('chartStatusReadout');

    if (!points || points.length === 0) {
      if (mainChart) {
        mainChart.destroy();
        mainChart = null;
      }
      emptyState.hidden = false;
      sourceTag.textContent = 'No historical data';
      readout.textContent = '—';
      return null;
    }

    emptyState.hidden = true;
    sourceTag.textContent = sourceLabel;

    const values = points.map((p) => p.inrPer10g24K);
    const high = Math.max(...values);
    const low = Math.min(...values);
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    const first = values[0];
    const last = values[values.length - 1];
    const pctChange = first > 0 ? ((last - first) / first) * 100 : 0;

    document.getElementById('histHigh').textContent = ValueGoldCurrency.formatINR(high);
    document.getElementById('histLow').textContent = ValueGoldCurrency.formatINR(low);
    document.getElementById('histAvg').textContent = ValueGoldCurrency.formatINR(avg);

    const changeEl = document.getElementById('histChange');
    changeEl.textContent = `${pctChange >= 0 ? '+' : ''}${pctChange.toFixed(2)}%`;
    changeEl.style.color = pctChange >= 0 ? '#22C55E' : '#EF4444';

    readout.textContent = `Latest: ${ValueGoldCurrency.formatINR(last)} / 10g`;

    document.getElementById('trendMomentum').textContent =
      pctChange > 1 ? 'Bullish' : pctChange < -1 ? 'Pullback' : 'Consolidating';
    document.getElementById('trendVsAvg').textContent =
      `${last >= avg ? '+' : ''}${(((last - avg) / avg) * 100).toFixed(2)}% vs avg`;
    document.getElementById('trendQuality').textContent = `${points.length} data points`;

    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 320);
    grad.addColorStop(0, 'rgba(212, 175, 55, 0.28)');
    grad.addColorStop(1, 'rgba(212, 175, 55, 0)');

    if (mainChart) mainChart.destroy();
    mainChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: points.map((p) => p.date),
        datasets: [{
          label: '24K Gold (INR / 10g)',
          data: values,
          borderColor: '#D4AF37',
          borderWidth: 2.5,
          backgroundColor: grad,
          fill: true,
          tension: 0.3,
          pointBackgroundColor: '#F5D76E',
          pointBorderColor: '#171717',
          pointBorderWidth: 2,
          pointRadius: points.length > 45 ? 0 : 4,
          pointHoverRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#111111',
            borderColor: '#574500',
            borderWidth: 1,
            titleColor: '#A1A1AA',
            bodyColor: '#F5D76E',
            callbacks: {
              label: (ctxItem) => ` ${ValueGoldCurrency.formatINR(ctxItem.parsed.y)} / 10g`
            }
          }
        },
        scales: {
          x: {
            grid: { color: 'rgba(49, 48, 48, 0.4)' },
            ticks: { color: '#A1A1AA', maxTicksLimit: 7 }
          },
          y: {
            grid: { color: '#313030' },
            ticks: {
              color: '#A1A1AA',
              callback: (v) => `₹${Number(v).toLocaleString('en-IN')}`
            }
          }
        }
      }
    });

    renderHeroSparkline(points.slice(-14));
    return { high, low, avg, pctChange, latest: last, count: points.length };
  }

  async function loadRange(range, onStatsReady) {
    activeRange = range;
    const emptyState = document.getElementById('chartEmptyState');
    const emptyMsg = document.getElementById('chartEmptyMsg');
    document.getElementById('chartSourceTag').textContent = `Loading ${range}…`;

    try {
      const res = await ValueGoldAPI.fetchHistoricalGold(range);
      const stats = renderMainChart(res.points, res.source);
      if (onStatsReady) onStatsReady(stats);
    } catch (err) {
      if (mainChart) {
        mainChart.destroy();
        mainChart = null;
      }
      emptyState.hidden = false;
      emptyMsg.textContent = `${err.message}. Configure METAL_API_KEY in .env to display verified historical data.`;
      document.getElementById('chartSourceTag').textContent = 'Historical Feed Unavailable';
      ['histHigh', 'histLow', 'histAvg', 'histChange', 'trendMomentum', 'trendVsAvg', 'trendQuality']
        .forEach((id) => { document.getElementById(id).textContent = '—'; });
      if (onStatsReady) onStatsReady(null);
    }
  }

  function init(onRangeChange) {
    const tablist = document.getElementById('chartTimeframes');
    tablist.addEventListener('click', (e) => {
      const btn = e.target.closest('.tab-btn');
      if (!btn) return;
      tablist.querySelectorAll('.tab-btn').forEach((b) => {
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
      loadRange(btn.dataset.range, onRangeChange);
    });
  }

  return { init, loadRange, getActiveRange: () => activeRange };
})();

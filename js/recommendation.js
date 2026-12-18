const ValueGoldRecommendation = (() => {
  function evaluate({ current10gInr, historicalStats, updatedAt }) {
    const labelEl = document.getElementById('aiActiveLabel');
    const expEl = document.getElementById('aiActiveExplanation');
    const confEl = document.getElementById('aiConfidenceBadge');
    const indEl = document.getElementById('aiIndicatorsSummary');
    const tsEl = document.getElementById('aiTimestamp');

    const cards = {
      buy: document.getElementById('recCardBuy'),
      wait: document.getElementById('recCardWait'),
      high: document.getElementById('recCardHigh')
    };

    Object.values(cards).forEach((c) => c.classList.remove('is-active'));
    document.getElementById('recBuyStatus').textContent = 'Standby';
    document.getElementById('recWaitStatus').textContent = 'Standby';
    document.getElementById('recHighStatus').textContent = 'Standby';

    if (!Number.isFinite(current10gInr) || !historicalStats || !Number.isFinite(historicalStats.avg)) {
      labelEl.textContent = 'Insufficient Data for Analysis';
      expEl.textContent = 'Both live gold spot pricing and historical reference data are required before generating a buying signal.';
      confEl.textContent = 'Data Quality: Unavailable';
      indEl.textContent = 'Indicators: Missing';
      tsEl.textContent = 'No valid snapshot';
      return;
    }

    const { avg, high, low, pctChange, count } = historicalStats;
    const diffFromAvgPct = ((current10gInr - avg) / avg) * 100;
    const rangeSpan = Math.max(high - low, 1);
    const positionInRange = ((current10gInr - low) / rangeSpan) * 100;

    let signal = 'wait';
    let label = 'WAIT AND WATCH';
    let explanation = `Current 24K rate (${ValueGoldCurrency.formatINR(current10gInr)}/10g) is within ${Math.abs(diffFromAvgPct).toFixed(2)}% of the period average (${ValueGoldCurrency.formatINR(avg)}). Market indicators are neutral; staggered buying or waiting for clearer direction is reasonable.`;

    if (diffFromAvgPct <= -1.0 || (positionInRange <= 35 && pctChange <= 1.5)) {
      signal = 'buy';
      label = 'BUYING OPPORTUNITY';
      explanation = `Current 24K rate (${ValueGoldCurrency.formatINR(current10gInr)}/10g) is ${Math.abs(diffFromAvgPct).toFixed(2)}% below the historical average (${ValueGoldCurrency.formatINR(avg)}), sitting in the lower ${positionInRange.toFixed(0)}% of the period range. Comparatively favourable for staggered accumulation.`;
    } else if (diffFromAvgPct >= 2.0 || positionInRange >= 85) {
      signal = 'high';
      label = 'HIGH PRICE ALERT';
      explanation = `Current 24K rate (${ValueGoldCurrency.formatINR(current10gInr)}/10g) is ${diffFromAvgPct.toFixed(2)}% above the historical average and near the period high (${ValueGoldCurrency.formatINR(high)}). Consider waiting for a pullback or setting a dip alert.`;
    }

    const confidence = count >= 20 ? 'High Data Quality' : count >= 7 ? 'Moderate Data Quality' : 'Limited Sample';
    labelEl.textContent = label;
    expEl.textContent = `${explanation} (Informational analysis only; does not guarantee future price movement.)`;
    confEl.textContent = `${confidence} (${count} pts)`;
    indEl.textContent = `vs Avg: ${diffFromAvgPct >= 0 ? '+' : ''}${diffFromAvgPct.toFixed(2)}% · Range Pos: ${positionInRange.toFixed(0)}%`;
    tsEl.textContent = `Analyzed: ${new Date(updatedAt || Date.now()).toLocaleTimeString()}`;

    cards[signal].classList.add('is-active');
    const statusMap = { buy: 'recBuyStatus', wait: 'recWaitStatus', high: 'recHighStatus' };
    document.getElementById(statusMap[signal]).textContent = 'Active Signal';
  }

  return { evaluate };
})();

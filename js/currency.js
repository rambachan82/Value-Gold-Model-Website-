const ValueGoldCurrency = (() => {
  const TROY_OUNCE_GRAMS = 31.1034768;
  const PURITY_FACTORS = {
    24: 1,
    22: 22 / 24,
    18: 18 / 24
  };

  function calcInrPerGram(xauUsd, usdInr, purity = 24) {
    if (!Number.isFinite(xauUsd) || !Number.isFinite(usdInr) || xauUsd <= 0 || usdInr <= 0) {
      return null;
    }
    const factor = PURITY_FACTORS[purity] || 1;
    return ((xauUsd * usdInr) / TROY_OUNCE_GRAMS) * factor;
  }

  function formatINR(value) {
    if (!Number.isFinite(value)) return '—';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value);
  }

  function formatUSD(value) {
    if (!Number.isFinite(value)) return '—';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value);
  }

  return { TROY_OUNCE_GRAMS, PURITY_FACTORS, calcInrPerGram, formatINR, formatUSD };
})();

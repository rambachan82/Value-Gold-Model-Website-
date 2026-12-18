const ValueGoldAPI = (() => {
  async function fetchLiveGold() {
    const res = await fetch('/api/gold-price', { cache: 'no-store' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.available) {
      throw new Error(data.error || `Live gold feed unavailable (HTTP ${res.status})`);
    }
    return data;
  }

  async function fetchHistoricalGold(range = '1M') {
    const res = await fetch(`/api/historical?range=${encodeURIComponent(range)}`, { cache: 'no-store' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.available) {
      throw new Error(data.error || `Historical data unavailable for ${range}`);
    }
    return data;
  }

  return { fetchLiveGold, fetchHistoricalGold };
})();

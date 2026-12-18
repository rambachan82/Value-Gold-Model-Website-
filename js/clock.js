const ValueGoldClock = (() => {
  function update() {
    const now = new Date();
    const dateEl = document.getElementById('clockDate');
    const timeEl = document.getElementById('clockTime');
    if (!dateEl || !timeEl) return;

    dateEl.textContent = now.toLocaleDateString(undefined, {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }).toUpperCase();

    timeEl.textContent = now.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });
  }

  function init() {
    update();
    setInterval(update, 1000);
  }

  return { init };
})();

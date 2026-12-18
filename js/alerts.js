const ValueGoldAlerts = (() => {
  const STORAGE_KEY = 'value_gold_price_alerts_v1';
  let alerts = [];
  let activeMarket = '24K';
  let activeCondition = 'below';
  let activeView = 'active';
  let latestPrices = { '24K': null, '22K': null, 'XAU': null };

  function load() {
    try {
      alerts = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    } catch {
      alerts = [];
    }
  }

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(alerts));
  }

  function playAlertTone() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 880;
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.25);
    } catch {
      // Audio playback blocked by browser autoplay policy
    }
  }

  function formatMarketPrice(market, val) {
    return market === 'XAU' ? ValueGoldCurrency.formatUSD(val) : ValueGoldCurrency.formatINR(val);
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (m) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
  }

  function render() {
    const container = document.getElementById('alertsListContainer');
    const activeList = alerts.filter((a) => !a.achieved);
    const achievedList = alerts.filter((a) => a.achieved);

    document.getElementById('activeAlertCount').textContent = activeList.length;
    document.getElementById('achievedAlertCount').textContent = achievedList.length;

    const list = activeView === 'active' ? activeList : achievedList;
    if (list.length === 0) {
      container.innerHTML = `<div class="empty-list-msg">No ${activeView} alerts yet. Create a target price alert on the left.</div>`;
      return;
    }

    container.innerHTML = list.map((a) => `
      <div class="alert-item-card ${a.achieved ? 'achieved' : ''}" data-id="${a.id}">
        <div class="alert-item-info">
          <div class="alert-item-top">
            <span class="alert-item-title">${escapeHtml(a.label || `${a.market} Target Alert`)}</span>
            <span class="tag-pill">${a.market} · ${a.condition === 'below' ? 'Low ≤' : 'High ≥'}</span>
          </div>
          <div class="alert-item-price">${formatMarketPrice(a.market, a.targetPrice)}</div>
          <div class="text-xs-muted">
            ${a.achieved ? `Triggered at ${new Date(a.triggeredAt).toLocaleString()}` : `Saved ${new Date(a.createdAt).toLocaleDateString()} · Browser tab must stay open`}
          </div>
        </div>
        <div class="alert-item-actions">
          ${!a.achieved ? `<button type="button" class="icon-action-btn" data-action="edit" title="Edit alert"><span class="material-symbols-outlined icon-16">edit</span></button>` : ''}
          <button type="button" class="icon-action-btn" data-action="delete" title="Delete alert"><span class="material-symbols-outlined icon-16">delete</span></button>
        </div>
      </div>
    `).join('');
  }

  function checkAlerts(prices) {
    latestPrices = { ...prices };
    let changed = false;

    alerts.forEach((alert) => {
      if (alert.achieved) return;
      const current = prices[alert.market];
      if (!Number.isFinite(current)) return;

      const hit = alert.condition === 'below'
        ? current <= alert.targetPrice
        : current >= alert.targetPrice;

      if (hit) {
        alert.achieved = true;
        alert.triggeredAt = new Date().toISOString();
        changed = true;

        if (alert.channels.sound) playAlertTone();
        if (alert.channels.web && 'Notification' in window && Notification.permission === 'granted') {
          new Notification('VALUE GOLD Price Alert Triggered', {
            body: `${alert.label || alert.market} reached ${formatMarketPrice(alert.market, current)} (Target: ${formatMarketPrice(alert.market, alert.targetPrice)})`
          });
        }
      }
    });

    if (changed) {
      save();
      render();
    }
  }

  function startEdit(id) {
    const item = alerts.find((a) => a.id === id);
    if (!item) return;

    document.getElementById('alertEditId').value = item.id;
    document.getElementById('alertFormTitle').textContent = 'Edit Target Alert';
    document.getElementById('alertSubmitText').textContent = 'Update Price Alert';
    document.getElementById('alertCancelEditBtn').hidden = false;

    activeMarket = item.market;
    activeCondition = item.condition;
    syncChipSelection('#alertMarketGroup', 'market', activeMarket);
    syncChipSelection('#alertConditionGroup', 'condition', activeCondition);
    document.getElementById('alertCurrencyIcon').textContent = activeMarket === 'XAU' ? 'attach_money' : 'currency_rupee';

    document.getElementById('alertTargetPrice').value = item.targetPrice;
    document.getElementById('alertLabel').value = item.label || '';
    document.getElementById('alertChanWeb').checked = !!item.channels.web;
    document.getElementById('alertChanSound').checked = !!item.channels.sound;
    document.getElementById('alertTargetPrice').focus();
  }

  function resetForm() {
    document.getElementById('alertForm').reset();
    document.getElementById('alertEditId').value = '';
    document.getElementById('alertFormTitle').textContent = 'Create Target Alert';
    document.getElementById('alertSubmitText').textContent = 'Save Price Alert';
    document.getElementById('alertCancelEditBtn').hidden = true;
    document.getElementById('alertPriceError').textContent = '';
  }

  function syncChipSelection(selector, key, val) {
    document.querySelectorAll(`${selector} .chip-btn`).forEach((btn) => {
      btn.classList.toggle('active', btn.dataset[key] === val);
    });
  }

  function init() {
    load();
    render();

    document.getElementById('alertMarketGroup').addEventListener('click', (e) => {
      const btn = e.target.closest('.chip-btn');
      if (!btn) return;
      activeMarket = btn.dataset.market;
      syncChipSelection('#alertMarketGroup', 'market', activeMarket);
      document.getElementById('alertCurrencyIcon').textContent = activeMarket === 'XAU' ? 'attach_money' : 'currency_rupee';
    });

    document.getElementById('alertConditionGroup').addEventListener('click', (e) => {
      const btn = e.target.closest('.chip-btn');
      if (!btn) return;
      activeCondition = btn.dataset.condition;
      syncChipSelection('#alertConditionGroup', 'condition', activeCondition);
    });

    document.getElementById('alertOffsetChips').addEventListener('click', (e) => {
      const btn = e.target.closest('.offset-btn');
      if (!btn) return;
      const base = latestPrices[activeMarket];
      if (!Number.isFinite(base)) {
        document.getElementById('alertPriceError').textContent = 'Live price required for quick percentage offset.';
        return;
      }
      const pct = Number(btn.dataset.offset);
      document.getElementById('alertTargetPrice').value = (base * (1 + pct / 100)).toFixed(2);
      document.getElementById('alertPriceError').textContent = '';
    });

    document.getElementById('alertCancelEditBtn').addEventListener('click', resetForm);

    document.getElementById('alertForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const targetPrice = parseFloat(document.getElementById('alertTargetPrice').value);
      const errEl = document.getElementById('alertPriceError');
      const fbEl = document.getElementById('alertFormFeedback');

      if (!Number.isFinite(targetPrice) || targetPrice <= 0) {
        errEl.textContent = 'Please enter a valid target price greater than 0.';
        return;
      }
      errEl.textContent = '';

      const editId = document.getElementById('alertEditId').value;
      const payload = {
        market: activeMarket,
        condition: activeCondition,
        targetPrice,
        label: document.getElementById('alertLabel').value.trim(),
        channels: {
          web: document.getElementById('alertChanWeb').checked,
          sound: document.getElementById('alertChanSound').checked
        }
      };

      if (editId) {
        const idx = alerts.findIndex((a) => a.id === editId);
        if (idx !== -1) alerts[idx] = { ...alerts[idx], ...payload };
        fbEl.textContent = 'Alert updated in LocalStorage.';
      } else {
        alerts.unshift({
          id: `alt_${Date.now()}`,
          ...payload,
          achieved: false,
          createdAt: new Date().toISOString()
        });
        fbEl.textContent = 'Price alert saved locally. Keep this tab open for browser alerts.';
      }

      fbEl.className = 'form-feedback success';
      save();
      render();
      resetForm();
      checkAlerts(latestPrices);
    });

    document.getElementById('alertViewTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('.tab-btn');
      if (!btn) return;
      activeView = btn.dataset.view;
      document.querySelectorAll('#alertViewTabs .tab-btn').forEach((b) => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-selected', String(b === btn));
      });
      render();
    });

    document.getElementById('alertsListContainer').addEventListener('click', (e) => {
      const btn = e.target.closest('.icon-action-btn');
      if (!btn) return;
      const card = btn.closest('.alert-item-card');
      const id = card.dataset.id;
      if (btn.dataset.action === 'delete') {
        alerts = alerts.filter((a) => a.id !== id);
        save();
        render();
      } else if (btn.dataset.action === 'edit') {
        startEdit(id);
      }
    });

    const notifBtn = document.getElementById('enableNotifBtn');
    const notifText = document.getElementById('enableNotifText');
    if ('Notification' in window && Notification.permission === 'granted') {
      notifText.textContent = 'Browser Alerts Enabled';
    }
    notifBtn.addEventListener('click', async () => {
      if (!('Notification' in window)) {
        notifText.textContent = 'Not Supported in Browser';
        return;
      }
      const perm = await Notification.requestPermission();
      notifText.textContent = perm === 'granted' ? 'Browser Alerts Enabled' : 'Permission Denied';
    });
  }

  return { init, checkAlerts };
})();

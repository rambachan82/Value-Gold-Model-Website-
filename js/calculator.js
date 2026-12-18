const ValueGoldCalculator = (() => {
  const state = {
    quantity: 10,
    isCustom: false,
    purity: 24,
    gst: 3,
    userEditedInputs: false
  };

  const els = {};

  function cacheElements() {
    els.spot = document.getElementById('calcSpotUsd');
    els.fx = document.getElementById('calcUsdInr');
    els.gst = document.getElementById('calcGst');
    els.customWrap = document.getElementById('customQtyWrap');
    els.customQty = document.getElementById('calcCustomQty');
    els.qtyGroup = document.getElementById('qtyChipGroup');
    els.purityGroup = document.getElementById('purityChipGroup');
    els.submitBtn = document.getElementById('calcSubmitBtn');

    els.resTag = document.getElementById('resSummaryTag');
    els.resPerGram = document.getElementById('resPerGram');
    els.resQtyPurity = document.getElementById('resQtyPurity');
    els.resBase = document.getElementById('resBaseValue');
    els.resGstLabel = document.getElementById('resGstLabel');
    els.resGst = document.getElementById('resGstAmount');
    els.resTotal = document.getElementById('resTotalValue');
  }

  function getActiveQuantity() {
    if (state.isCustom) {
      const val = parseFloat(els.customQty.value);
      return Number.isFinite(val) && val > 0 ? val : 0;
    }
    return state.quantity;
  }

  function calculate() {
    const xauUsd = parseFloat(els.spot.value);
    const usdInr = parseFloat(els.fx.value);
    const gstPct = Math.max(0, parseFloat(els.gst.value) || 0);
    const qty = getActiveQuantity();

    els.resTag.textContent = `${state.purity}K · ${qty || 0}g`;
    els.resQtyPurity.textContent = `${qty || 0}g · ${state.purity}K`;
    els.resGstLabel.textContent = `GST Amount (${gstPct}%)`;

    const perGram = ValueGoldCurrency.calcInrPerGram(xauUsd, usdInr, state.purity);
    if (!perGram || qty <= 0) {
      els.resPerGram.textContent = '—';
      els.resBase.textContent = '—';
      els.resGst.textContent = '—';
      els.resTotal.textContent = '—';
      return;
    }

    const base = perGram * qty;
    const gstAmt = (base * gstPct) / 100;
    const total = base + gstAmt;

    els.resPerGram.textContent = ValueGoldCurrency.formatINR(perGram);
    els.resBase.textContent = ValueGoldCurrency.formatINR(base);
    els.resGst.textContent = ValueGoldCurrency.formatINR(gstAmt);
    els.resTotal.textContent = ValueGoldCurrency.formatINR(total);
  }

  function syncLiveRates(xauUsd, usdInr) {
    if (!state.userEditedInputs && Number.isFinite(xauUsd) && Number.isFinite(usdInr)) {
      els.spot.value = xauUsd.toFixed(2);
      els.fx.value = usdInr.toFixed(2);
      calculate();
    }
  }

  function init() {
    cacheElements();

    [els.spot, els.fx].forEach((input) => {
      input.addEventListener('input', () => {
        state.userEditedInputs = true;
        calculate();
      });
    });

    els.gst.addEventListener('input', calculate);
    els.customQty.addEventListener('input', calculate);
    els.submitBtn.addEventListener('click', calculate);

    els.qtyGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('.chip-btn');
      if (!btn) return;
      els.qtyGroup.querySelectorAll('.chip-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const qtyAttr = btn.dataset.qty;
      if (qtyAttr === 'custom') {
        state.isCustom = true;
        els.customWrap.hidden = false;
        els.customQty.focus();
      } else {
        state.isCustom = false;
        state.quantity = Number(qtyAttr);
        els.customWrap.hidden = true;
      }
      calculate();
    });

    els.purityGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('.chip-btn');
      if (!btn) return;
      els.purityGroup.querySelectorAll('.chip-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.purity = Number(btn.dataset.purity);
      calculate();
    });
  }

  return { init, syncLiveRates, calculate };
})();

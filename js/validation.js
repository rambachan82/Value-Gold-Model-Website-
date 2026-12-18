const ValueGoldForms = (() => {
  const REVIEWS_KEY = 'value_gold_reviews_v1';
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const PHONE_RE = /^[+]?[\d\s-]{10,15}$/;
  let selectedRating = 0;
  let lastLeadHash = '';

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (m) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
  }

  function initFaqAccordion() {
    document.getElementById('faqList').addEventListener('click', (e) => {
      const trigger = e.target.closest('.faq-trigger');
      if (!trigger) return;
      const item = trigger.closest('.faq-item');
      const isOpen = item.classList.toggle('open');
      trigger.setAttribute('aria-expanded', String(isOpen));
    });
  }

  function initMobileMenu() {
    const toggle = document.getElementById('mobileMenuToggle');
    const nav = document.getElementById('mobileNav');
    toggle.addEventListener('click', () => {
      const isHidden = nav.hidden;
      nav.hidden = !isHidden;
      toggle.setAttribute('aria-expanded', String(isHidden));
    });
    nav.addEventListener('click', (e) => {
      if (e.target.closest('.mobile-nav-link')) {
        nav.hidden = true;
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  function initLeadForm() {
    const form = document.getElementById('leadForm');
    const feedback = document.getElementById('leadFormFeedback');
    const submitBtn = document.getElementById('leadSubmitBtn');

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('leadName').value.trim();
      const email = document.getElementById('leadEmail').value.trim();
      const phone = document.getElementById('leadPhone').value.trim();
      const qty = document.getElementById('leadQty').value;
      const interest = document.getElementById('leadInterest').value;

      let valid = true;
      const setErr = (id, msg) => {
        document.getElementById(id).textContent = msg;
        if (msg) valid = false;
      };

      setErr('leadNameError', name.length >= 2 ? '' : 'Enter your full name.');
      setErr('leadEmailError', EMAIL_RE.test(email) ? '' : 'Enter a valid email address.');
      setErr('leadPhoneError', PHONE_RE.test(phone) ? '' : 'Enter a valid 10–15 digit mobile number.');
      setErr('leadQtyError', qty ? '' : 'Select your preferred gold quantity.');
      setErr('leadInterestError', interest ? '' : 'Select your area of interest.');

      if (!valid) {
        feedback.textContent = 'Please correct the highlighted fields.';
        feedback.className = 'form-feedback error';
        return;
      }

      const hash = `${name}|${email}|${phone}|${qty}|${interest}`;
      if (hash === lastLeadHash) {
        feedback.textContent = 'Duplicate submission prevented. Your inquiry was already recorded locally.';
        feedback.className = 'form-feedback error';
        return;
      }

      lastLeadHash = hash;
      submitBtn.disabled = true;
      feedback.textContent = 'Inquiry validated and recorded locally in this session (no backend lead server is configured).';
      feedback.className = 'form-feedback success';
      form.reset();
      setTimeout(() => { submitBtn.disabled = false; }, 1500);
    });
  }

  function renderReviews() {
    const listEl = document.getElementById('reviewsList');
    let reviews = [];
    try {
      reviews = JSON.parse(localStorage.getItem(REVIEWS_KEY) || '[]');
    } catch {
      reviews = [];
    }

    if (reviews.length === 0) {
      listEl.innerHTML = '<div class="empty-list-msg">No feedback submitted yet. Be the first to share a genuine review.</div>';
      return;
    }

    listEl.innerHTML = reviews.map((r) => `
      <div class="review-card">
        <div class="review-card-top">
          <strong>${escapeHtml(r.name)}</strong>
          <span class="review-stars" aria-label="${r.rating} out of 5 stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>
        </div>
        <p class="text-xs-muted">${escapeHtml(r.message)}</p>
        <span class="mono-muted">${new Date(r.createdAt).toLocaleDateString()}</span>
      </div>
    `).join('');
  }

  function initFeedbackForm() {
    const starWrap = document.getElementById('starRating');
    const form = document.getElementById('feedbackForm');
    const fbMsg = document.getElementById('fbFormFeedback');

    starWrap.addEventListener('click', (e) => {
      const btn = e.target.closest('.star-btn');
      if (!btn) return;
      selectedRating = Number(btn.dataset.value);
      starWrap.querySelectorAll('.star-btn').forEach((s) => {
        s.classList.toggle('active', Number(s.dataset.value) <= selectedRating);
      });
      document.getElementById('fbRatingError').textContent = '';
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('fbName').value.trim();
      const email = document.getElementById('fbEmail').value.trim();
      const message = document.getElementById('fbMessage').value.trim();

      let valid = true;
      const setErr = (id, msg) => {
        document.getElementById(id).textContent = msg;
        if (msg) valid = false;
      };

      setErr('fbNameError', name.length >= 2 ? '' : 'Enter your name.');
      setErr('fbEmailError', EMAIL_RE.test(email) ? '' : 'Enter a valid email.');
      setErr('fbRatingError', selectedRating >= 1 ? '' : 'Select a star rating.');
      setErr('fbMessageError', message.length >= 5 ? '' : 'Enter at least 5 characters.');

      if (!valid) return;

      const reviews = JSON.parse(localStorage.getItem(REVIEWS_KEY) || '[]');
      reviews.unshift({ name, email, rating: selectedRating, message, createdAt: new Date().toISOString() });
      localStorage.setItem(REVIEWS_KEY, JSON.stringify(reviews));

      fbMsg.textContent = 'Thank you! Your feedback has been posted.';
      fbMsg.className = 'form-feedback success';
      form.reset();
      selectedRating = 0;
      starWrap.querySelectorAll('.star-btn').forEach((s) => s.classList.remove('active'));
      renderReviews();
    });

    renderReviews();
  }

  function init() {
    initFaqAccordion();
    initMobileMenu();
    initLeadForm();
    initFeedbackForm();
  }

  return { init };
})();

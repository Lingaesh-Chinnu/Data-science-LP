/*
 * AI-Integrated Data Science Program (v2): page behaviour.
 * Fills cohort facts from js/v2-config.js, runs the close-date countdown (if configured),
 * powers interactive curriculum/FAQ controls, and builds FAQPage JSON-LD.
 */
(function () {
  var C = window.BMA_COHORT || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function has(v) { return v !== undefined && v !== null && String(v).trim() !== ''; }
  function setHTML(sel, html) { var el = $(sel); if (el) el.innerHTML = html; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ---------- facts from config ----------
  $$('[data-c]').forEach(function (el) { var k = el.getAttribute('data-c'); if (has(C[k])) el.textContent = C[k]; });

  var closeAt = has(C.closeAt) ? new Date(C.closeAt).getTime() : NaN;
  var hasClose = !isNaN(closeAt);
  var seats = (typeof C.seatsConfirmed === 'number' && C.seatsConfirmed >= 0) ? C.seatsConfirmed : null;

  var stripSeats = $('[data-strip-seats]');
  var stripClose = $('[data-strip-close]');
  if (stripSeats && seats !== null) stripSeats.hidden = false;
  if (stripClose && hasClose) stripClose.hidden = false;

  function isClosed() { return hasClose && Date.now() >= closeAt; }
  window.BMA_COHORT_CLOSED = isClosed;

  function left(ms) {
    var m = Math.floor(ms / 60000), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
    if (d >= 2) return d + ' days left';
    if (d === 1) return '1 day ' + h + 'h left';
    if (h >= 1) return h + 'h ' + (mm < 10 ? '0' : '') + mm + 'm left';
    return Math.max(mm, 1) + ' min left';
  }

  var closedApplied = false;
  function applyClosed() {
    if (closedApplied) return; closedApplied = true;
    var strip = $('#strip');
    if (!strip) return;
    var next = has(C.nextCohort) ? 'Next cohort: <b>' + esc(C.nextCohort) + '</b>' : 'Join the consultation list for the next batch';
    strip.classList.add('is-closed');
    strip.innerHTML = '<span class="g"><span>' + esc(C.name || 'Cohort') + ' registrations are closed</span></span><span class="g"><span>' + next + '</span></span>';
    var bar = $('.apply-bar'); if (bar) bar.textContent = 'Upcoming Batch · Join the List';
    var intro = $('#a-intro h2'); if (intro) intro.textContent = 'Book Your Free 1:1 Consultation';
    var imm = document.querySelector('input[name="start"][value="immediate"]');
    if (imm) { imm.disabled = true; imm.checked = false; var lbl = $('#opt-immediate'); if (lbl) lbl.textContent = 'Current batch (closed)'; }
    setHTML('#closing-txt', esc(C.name || 'This cohort') + ' registrations are closed. Book a 1:1 consultation and we’ll contact you when the next batch opens' + (has(C.nextCohort) ? ' (' + esc(C.nextCohort) + ')' : '') + '.');
  }

  function tick() {
    if (!hasClose) return;
    if (isClosed()) { applyClosed(); return; }
    var cd = $('[data-countdown]'); if (cd) cd.textContent = left(closeAt - Date.now());
  }
  tick();
  if (hasClose) setInterval(tick, 30000);

  if (hasClose && !isClosed()) {
    setHTML('#closing-txt', 'Applications close <b>' + esc(C.closeLabel) + '</b>. Speak with a program advisor to explore how the 3-month AI-Integrated Data Science program fits your goals.');
  }

  // ---------- fee & EMI ----------
  if (has(C.fee)) {
    var fv = $('#fee-val');
    if (fv) fv.textContent = C.fee;
  }

  var feeQ = $('#fee-q');
  if (feeQ) {
    feeQ.innerHTML = 'The program fee is <b>' + esc(C.fee || '₹50,000') + '</b>, with one-time payment, split payment, and Bajaj Finance EMI options (3, 6, 10, or 12 months, subject to eligibility). Are you ready to invest in this 3-month program?';
  }

  // ---------- curriculum expand/collapse all ----------
  var currToggle = $('#curr-toggle-all');
  if (currToggle) {
    currToggle.addEventListener('click', function () {
      var items = $$('#curriculum details.curr-mod');
      var anyClosed = items.some(function (d) { return !d.open; });
      items.forEach(function (d) { d.open = anyClosed; });
      currToggle.textContent = anyClosed ? 'Collapse all modules' : 'Expand all 9 modules';
    });
  }

  // ---------- CTAs: jump to the application and put focus on the current question ----------
  $$('[data-go-apply]').forEach(function (a) {
    a.addEventListener('click', function () {
      setTimeout(function () { if (window.BMA_APPLY) window.BMA_APPLY.focus(); }, 520);
    });
  });

  // ---------- dialog ----------
  $$('[data-dialog-open]').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      var dlg = document.getElementById(btn.getAttribute('data-dialog-open'));
      if (!dlg || typeof dlg.showModal !== 'function') return;
      e.preventDefault(); dlg.showModal();
    });
  });
  $$('dialog.dlg').forEach(function (dlg) {
    dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.closest('[data-dialog-close]')) dlg.close(); });
  });

  // ---------- alumni carousel buttons ----------
  var row = $('#proof-row');
  if (row) {
    $$('[data-scroll]').forEach(function (b) {
      b.addEventListener('click', function () {
        var card = row.querySelector('li');
        var step = card ? card.getBoundingClientRect().width + 16 : 256;
        row.scrollBy({ left: step * 2 * (+b.getAttribute('data-scroll')), behavior: 'smooth' });
      });
    });
  }

  // ---------- WhatsApp links carry the visitor's name if they already applied in this session ----------
  try {
    var last = JSON.parse(sessionStorage.getItem('bma_last_lead') || 'null');
    if (last && last.name) {
      $$('[data-wa="syllabus"]').forEach(function (a) {
        a.href = 'https://wa.me/' + ((window.BMA_CONFIG || {}).whatsappNumber || '919342837194') + '?text=' +
          encodeURIComponent('Hi, I am ' + last.name + '. Please share the curriculum and details for the 3-month AI-Integrated Data Science program.');
      });
    }
  } catch (e) {}

  // ---------- FAQPage structured data, built from the visible FAQ so the two never drift apart ----------
  var qa = $$('#faq details').map(function (d) {
    var q = d.querySelector('summary').textContent.trim();
    var a = d.querySelector('div').textContent.replace(/\s+/g, ' ').trim();
    return { '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } };
  });
  if (qa.length) {
    var s = document.createElement('script');
    s.type = 'application/ld+json';
    s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa });
    document.head.appendChild(s);
  }

  // Re-send any lead this browser could not deliver last time.
  if (window.BMA && window.BMA.flushPendingLeads) window.BMA.flushPendingLeads();
})();

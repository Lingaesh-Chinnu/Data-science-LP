/*
 * AI-Integrated Data Science Program (v2): multi-step consultation & application form.
 *
 * Steps: 1 background · 2 details + data/coding familiarity · 3 timing, investment, mode & batch · 4 typed goal · 5 contact · 6 OTP (only if configured)
 * Quality: honeypot (bots are not saved), autofill / paste / fast-fill flags (scored, never blocked),
 * lead score + grade (A/B/C, or R for fast-fill). Delivery goes through ../js/leads.js (retries, never lost).
 * The Meta / Google conversion fires on the thank-you page, only for eligible leads (see js/signals.js).
 */
(function () {
  var form = document.getElementById('apply-form');
  if (!form) return;

  var C = window.BMA_COHORT || {};
  var CFG = window.BMA_CONFIG || {};
  var STORE = 'bma_apply_ds_v2';
  var otpOn = !!(C.otpSendEndpoint && C.otpVerifyEndpoint);
  var LAST = otpOn ? 6 : 5;
  var cur = 1;

  var $ = function (s, r) { return (r || form).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || form).querySelectorAll(s)); };
  var steps = $$('.step');
  var btnNext = $('#a-next'), btnBack = $('#a-back'), stepNo = $('#a-stepno'), intro = $('#a-intro');
  var prog = document.getElementById('a-prog');
  var fail = $('#a-fail');
  var goal = $('#a-goal'), goalCount = $('#a-goal-count');
  var nameIn = $('#a-name'), phoneIn = $('#a-phone'), emailIn = $('#a-email'), otpIn = $('#a-otp');
  var honey = $('#a-website');

  // ---------- timing + quality signals ----------
  var firstTouch = 0, stepStart = Date.now(), stepTimes = {};
  var flags = { autofill: {}, paste: {} };
  var lastPointer = 0, pendingLead = null, resendTimer = null, busy = false;

  function touch() {
    if (!firstTouch) {
      firstTouch = Date.now();
      push({ event: 'apply_start', hero_variant: window.BMA_HERO_VARIANT || 'a' });
    }
  }
  function push(o) { try { (window.dataLayer = window.dataLayer || []).push(o); } catch (e) {} }

  [nameIn, phoneIn, emailIn, goal].forEach(function (el) {
    el.name = 'f' + Math.random().toString(36).slice(2, 9);
    el.addEventListener('animationstart', function (e) { if (e.animationName === 'autofill-start') flags.autofill[el.id] = true; });
    el.addEventListener('paste', function () { flags.paste[el.id] = true; });
    el.addEventListener('input', function (e) { if (e.inputType === 'insertFromPaste' || e.inputType === 'insertReplacementText') flags.paste[el.id] = true; });
  });

  // ---------- helpers ----------
  function val(name) { var r = form.querySelector('input[name="' + name + '"]:checked'); return r ? r.value : ''; }
  function labelOf(name) { var r = form.querySelector('input[name="' + name + '"]:checked'); return r ? (r.getAttribute('data-label') || r.value) : ''; }
  function qBox(key) { return form.querySelector('[data-q="' + key + '"]'); }
  function visible(el) { return !!el && !el.hidden && !el.closest('[hidden]'); }
  function setErr(key, on) { var q = qBox(key); if (q) q.classList.toggle('has-err', !!on); return !on; }
  function clearErrs(step) { $$('.has-err', step).forEach(function (q) { q.classList.remove('has-err'); }); }
  function cleanPhone(v) {
    var d = String(v || '').replace(/\D/g, '');
    if (d.length > 10 && /^(91|0)/.test(d)) d = d.replace(/^(91|0)/, '');
    return d.slice(0, 10);
  }
  function stepEl(n) { return form.querySelector('.step[data-step="' + n + '"]'); }

  // ---------- step 2 branches on step 1 ----------
  function syncBranch() {
    var bg = val('bg');
    $$('.step[data-step="2"] [data-for]').forEach(function (q) {
      var on = (' ' + q.getAttribute('data-for') + ' ').indexOf(' ' + bg + ' ') !== -1;
      q.hidden = !on;
      if (!on) $$('input', q).forEach(function (i) { i.checked = false; });
    });
    var h = $('#q-s2');
    if (h) h.textContent = (bg === 'fresher' || bg === 'student') ? 'Your education & data familiarity' : 'Your work & data familiarity';
  }

  // ---------- validation ----------
  function validate(n, quiet) {
    var ok = true, step = stepEl(n);
    clearErrs(step);
    if (n === 1) ok = setErr('bg', !val('bg'));
    if (n === 2) {
      ['exp', 'deg', 'gy', 'sy'].forEach(function (k) {
        var q = qBox(k);
        if (visible(q) && !val(k)) ok = setErr(k, true) && ok;
      });
      if (!val('code')) ok = setErr('code', true) && ok;
    }
    if (n === 3) {
      ['start', 'budget', 'batch', 'mode'].forEach(function (k) {
        var q = qBox(k);
        if (q && !val(k)) ok = setErr(k, true) && ok;
      });
    }
    if (n === 4) ok = setErr('goal', goal.value.trim().length < 30);
    if (n === 5) {
      var nm = nameIn.value.trim();
      if (nm.length < 2 || !/[A-Za-z஀-௿]/.test(nm)) ok = setErr('name', true) && ok;
      if (!/^[6-9]\d{9}$/.test(cleanPhone(phoneIn.value))) ok = setErr('phone', true) && ok;
      if (!/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(emailIn.value.trim())) ok = setErr('email', true) && ok;
      if (!val('lang')) ok = setErr('lang', true) && ok;
      if (!val('calltime')) ok = setErr('calltime', true) && ok;
    }
    if (n === 6) ok = setErr('otp', !/^\d{6}$/.test(otpIn.value.trim()));
    if (!ok && !quiet) {
      var first = step.querySelector('.has-err');
      var target = first && (first.querySelector('input:not([disabled]), textarea') || first);
      if (target) target.focus();
      push({ event: 'apply_error', step: n });
    }
    return ok;
  }

  // ---------- navigation ----------
  function go(n, opts) {
    opts = opts || {};
    stepTimes['s' + cur] = (stepTimes['s' + cur] || 0) + Math.round((Date.now() - stepStart) / 100) / 10;
    stepStart = Date.now();
    cur = n;
    if (n === 2) syncBranch();
    steps.forEach(function (s) { s.hidden = +s.getAttribute('data-step') !== n; });
    var shown = Math.min(n, LAST);
    stepNo.textContent = 'Step ' + shown + ' of ' + LAST;
    prog.style.width = Math.round(shown / LAST * 100) + '%';
    intro.hidden = n > 1;
    btnBack.hidden = n === 1 || n === 6;
    btnNext.textContent = n < 5 ? 'Continue' : (n === 5 ? (otpOn ? 'Verify my number' : 'Book Free 1:1 Consultation') : 'Verify & submit');
    fail.hidden = true;
    save();
    if (!opts.silent) {
      push({ event: 'apply_step', step: n });
      focusStep(true);
    }
  }

  function focusStep(fromNav) {
    var h = stepEl(cur).querySelector('.step-q');
    var card = document.getElementById('apply');
    var top = card.getBoundingClientRect().top;
    var topBar = (document.getElementById('top') || {}).offsetHeight || 0;
    if (top < topBar || top > window.innerHeight * 0.6) {
      window.scrollTo({ top: window.pageYOffset + top - topBar - 8, behavior: fromNav ? 'smooth' : 'auto' });
    }
    if (h) h.focus({ preventScroll: true });
  }

  window.BMA_APPLY = { focus: function () { focusStep(false); } };

  form.addEventListener('pointerdown', function () { lastPointer = Date.now(); touch(); }, true);
  form.addEventListener('keydown', touch, true);
  form.addEventListener('change', function (e) {
    var t = e.target;
    if (t.type === 'radio') {
      var q = t.closest('.q'); if (q) q.classList.remove('has-err');
      save();
      if (t.name === 'bg' && cur === 1 && Date.now() - lastPointer < 1200) {
        setTimeout(function () { if (cur === 1 && validate(1)) go(2); }, 220);
      }
    }
  });

  btnBack.addEventListener('click', function () { if (cur > 1) go(cur === 6 ? 5 : cur - 1); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (busy) return;
    touch();
    if (!validate(cur)) return;
    if (cur < 5) return go(cur + 1);
    if (cur === 5) return submitContact();
    if (cur === 6) return verifyOtp();
  });

  // ---------- live input helpers ----------
  phoneIn.addEventListener('input', function () {
    var d = cleanPhone(phoneIn.value);
    if (phoneIn.value !== d) phoneIn.value = d;
  });
  otpIn.addEventListener('input', function () {
    var d = otpIn.value.replace(/\D/g, '').slice(0, 6);
    if (otpIn.value !== d) otpIn.value = d;
  });
  function updateCount() {
    var n = goal.value.trim().length;
    goalCount.textContent = n >= 30 ? '✓ ' + n + ' characters' : n + ' / 30 characters minimum';
    goalCount.classList.toggle('ok', n >= 30);
  }
  goal.addEventListener('input', function () { updateCount(); save(); });
  [nameIn, phoneIn, emailIn].forEach(function (el) {
    el.addEventListener('input', function () { var q = el.closest('.q'); if (q) q.classList.remove('has-err'); save(); });
  });

  // ---------- progress survives an accidental reload (this tab only) ----------
  function save() {
    try {
      var a = {};
      ['bg', 'exp', 'deg', 'gy', 'sy', 'code', 'start', 'budget', 'batch', 'mode', 'lang', 'calltime'].forEach(function (k) { a[k] = val(k); });
      a.goal = goal.value; a.name = nameIn.value; a.phone = phoneIn.value; a.email = emailIn.value;
      a.step = Math.min(cur, 5);
      a.t0 = firstTouch;
      sessionStorage.setItem(STORE, JSON.stringify(a));
    } catch (e) {}
  }
  function restore() {
    var a = null;
    try { a = JSON.parse(sessionStorage.getItem(STORE) || 'null'); } catch (e) {}
    if (!a) return;
    Object.keys(a).forEach(function (k) {
      var r = form.querySelector('input[type="radio"][name="' + k + '"][value="' + String(a[k]).replace(/"/g, '\\"') + '"]');
      if (r && !r.disabled) r.checked = true;
    });
    goal.value = a.goal || ''; nameIn.value = a.name || ''; phoneIn.value = a.phone || ''; emailIn.value = a.email || '';
    if (+a.t0 > 0 && +a.t0 < Date.now()) firstTouch = +a.t0;
    updateCount();
    var s = Math.max(1, Math.min(+a.step || 1, 5));
    for (var i = 1; i < s; i++) { if (i === 2) syncBranch(); if (!quietValid(i)) { s = i; break; } }
    if (s > 1) {
      go(s, { silent: true });
      try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (e) {}
      var show = function () { focusStep(false); };
      if (document.readyState === 'complete') setTimeout(show, 0); else window.addEventListener('load', show);
    }
  }
  function quietValid(n) {
    var step = stepEl(n);
    var r = validate(n, true);
    clearErrs(step);
    return r;
  }

  // ---------- scoring ----------
  function goalSpecific(t) {
    t = (t || '').trim();
    if (t.length < 30) return false;
    var words = t.toLowerCase().match(/[a-z஀-௿]{2,}/g) || [];
    var uniq = {}; words.forEach(function (w) { uniq[w] = 1; });
    return words.length >= 6 && Object.keys(uniq).length >= 5 && !/(.)\1{5,}/.test(t);
  }
  function grade() {
    var s = 0, f = [];
    var start = val('start'), budget = val('budget'), code = val('code'), bg = val('bg'), mode = val('mode'), gy = val('gy');
    if (start === 'immediate') s += 3;
    if (budget === 'self' || budget === 'support') s += 3;
    if (code === 'projects' || code === 'pro') s += 2;
    var yr = new Date().getFullYear();
    if (bg === 'it_pro' || (bg === 'fresher' && /^\d{4}$/.test(gy) && +gy >= yr - 3)) s += 1;
    if (goalSpecific(goal.value)) s += 2; else f.push('goal_vague');
    if (mode === 'coimbatore' || mode === 'chennai') s += 1;
    if (start === 'exploring' || budget === 'not_now') s -= 4;
    var copied = flags.autofill['a-name'] || flags.autofill['a-phone'] || flags.paste['a-name'] || flags.paste['a-phone'];
    if (copied) { s -= 2; f.push('autofill_or_paste_contact'); }
    if (flags.paste['a-goal']) f.push('goal_pasted');
    var secs = firstTouch ? (Date.now() - firstTouch) / 1000 : 0;
    var fast = secs > 0 && secs < 8;
    if (fast) f.push('fast_fill_' + Math.round(secs) + 's');
    var g = fast ? 'R' : (s >= (C.gradeA || 9) ? 'A' : (s >= (C.gradeB || 5) ? 'B' : 'C'));
    return { score: s, grade: g, flags: f, seconds: Math.round(secs) };
  }

  // ---------- build + send ----------
  function buildLead(q) {
    var BMA = window.BMA || {};
    var bg = val('bg');
    return Object.assign({
      leadId: BMA.newLeadId ? BMA.newLeadId() : 'L' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
      submittedAt: new Date().toISOString(),
      name: nameIn.value.trim().replace(/\s+/g, ' '),
      phone: cleanPhone(phoneIn.value),
      email: emailIn.value.trim(),
      background: bg,
      backgroundLabel: labelOf('bg'),
      experience: val('exp'),
      salaryRange: '',
      qualification: bg === 'fresher' ? val('deg') : '',
      graduationYear: val('gy'),
      degree: bg === 'student' ? val('deg') : '',
      yearOfStudy: val('sy'),
      codingLevel: labelOf('code'),
      startTiming: labelOf('start'),
      budgetReady: labelOf('budget'),
      batchPreference: labelOf('batch'),
      attendMode: labelOf('mode'),
      goal: goal.value.trim().slice(0, 500),
      language: val('lang'),
      callTime: val('calltime'),
      leadScore: q.score,
      leadGrade: q.grade,
      qualityFlags: q.flags.join(', '),
      secondsToComplete: q.seconds,
      otpVerified: false,
      formVersion: 'v2-apply-ds',
      heroVariant: window.BMA_HERO_VARIANT || 'a',
      course: 'AI-Integrated Data Science Program (3 Months)',
      pageUrl: window.location.href.split('#')[0]
    }, BMA.getAttribution ? BMA.getAttribution() : {});
  }

  function thankYou() {
    var p = window.location.pathname;
    if (!/\/$/.test(p) && !/\.[a-z0-9]+$/i.test(p)) p += '/';
    return p.replace(/[^\/]*$/, '') + 'thank-you.html';
  }

  function setBusy(on, label) {
    busy = on;
    btnNext.disabled = on;
    if (label) btnNext.textContent = label;
  }

  function submitContact() {
    stepTimes['s5'] = (stepTimes['s5'] || 0) + Math.round((Date.now() - stepStart) / 100) / 10;
    stepStart = Date.now();
    if (honey && honey.value) {
      try { sessionStorage.setItem('bma_last_lead', JSON.stringify({ bot: true })); sessionStorage.removeItem(STORE); } catch (e) {}
      window.location.href = thankYou();
      return;
    }
    var lead = buildLead(grade());
    if (!otpOn) return finish(lead);
    pendingLead = lead;
    setBusy(true, 'Sending code…');
    postJSON(C.otpSendEndpoint, { phone: lead.phone, leadId: lead.leadId }).then(function (d) {
      setBusy(false);
      if (d && d.sent) {
        $('#otp-to').textContent = 'We sent a 6-digit code by SMS to +91 ' + lead.phone.slice(0, 5) + ' ' + lead.phone.slice(5) + '.';
        otpIn.value = '';
        go(6);
        startResend();
      } else {
        lead.qualityFlags = (lead.qualityFlags ? lead.qualityFlags + ', ' : '') + 'otp_unavailable';
        finish(lead);
      }
    });
  }

  function verifyOtp() {
    if (!pendingLead) return go(5);
    setBusy(true, 'Verifying…');
    postJSON(C.otpVerifyEndpoint, { phone: pendingLead.phone, leadId: pendingLead.leadId, code: otpIn.value.trim() }).then(function (d) {
      if (d && d.verified) {
        pendingLead.otpVerified = true;
        finish(pendingLead);
      } else {
        setBusy(false, 'Verify & submit');
        setErr('otp', true);
        otpIn.focus();
        push({ event: 'apply_otp_fail' });
      }
    });
  }

  function startResend() {
    var b = $('#otp-resend'), n = 30;
    clearInterval(resendTimer);
    b.disabled = true; b.textContent = 'Resend code in ' + n + 's';
    resendTimer = setInterval(function () {
      n--;
      if (n <= 0) { clearInterval(resendTimer); b.disabled = false; b.textContent = 'Resend code'; }
      else b.textContent = 'Resend code in ' + n + 's';
    }, 1000);
  }
  $('#otp-resend').addEventListener('click', function () {
    if (!pendingLead) return;
    postJSON(C.otpSendEndpoint, { phone: pendingLead.phone, leadId: pendingLead.leadId }).then(startResend);
  });
  $('#otp-change').addEventListener('click', function () { pendingLead = null; go(5); setTimeout(function () { phoneIn.focus(); phoneIn.select(); }, 50); });

  function postJSON(url, body) {
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  function finish(lead) {
    lead.stepSeconds = Object.keys(stepTimes).map(function (k) { return k + ':' + stepTimes[k]; }).join(' ');
    try {
      sessionStorage.setItem('bma_last_lead', JSON.stringify({
        leadId: lead.leadId, name: lead.name, phone: lead.phone, email: lead.email,
        background: lead.background, backgroundLabel: lead.backgroundLabel,
        grade: lead.leadGrade, score: lead.leadScore, verified: lead.otpVerified, otpOn: otpOn,
        callTime: lead.callTime, startTiming: lead.startTiming, mode: lead.attendMode, batch: lead.batchPreference, language: lead.language
      }));
      sessionStorage.removeItem(STORE);
    } catch (e) {}
    push({ event: 'apply_submit', lead_grade: lead.leadGrade, otp_verified: lead.otpVerified });

    var BMA = window.BMA || {};
    if (!BMA.submitLead) {
      fail.hidden = false;
      fail.innerHTML = 'We couldn’t send your consultation request from this browser. Please WhatsApp <a href="https://wa.me/' +
        (CFG.whatsappNumber || '919342837194') + '?text=' + encodeURIComponent('Hi, I want to book a consultation for the AI-Integrated Data Science program. I am ' + lead.name + '.') +
        '" target="_blank" rel="noopener noreferrer">+91 93428 37194</a> and we’ll take it from there.';
      setBusy(false, 'Book Free 1:1 Consultation');
      return;
    }
    setBusy(true, 'Submitting…');
    BMA.submitLead(lead, 6000).then(function () { window.location.href = thankYou(); });
  }

  // ---------- start ----------
  restore();
  if (cur === 1) { syncBranch(); go(1, { silent: true }); }
})();

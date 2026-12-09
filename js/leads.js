/*
 * Lead delivery that does not lose leads.
 * Each lead is kept in this browser as "pending" until the endpoint accepts it.
 * Failed sends are retried, and anything still pending is re-sent from the
 * thank-you page and on the visitor's next visit. Every lead carries a leadId,
 * and the Google Apps Script skips leadIds it has already saved, so re-sends
 * never create duplicate rows.
 */
(function () {
  var KEY = 'bma_pending_leads';

  function read() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
  function write(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} }
  function drop(id) { write(read().filter(function (l) { return l.leadId !== id; })); }
  function endpoint() { return ((window.BMA_CONFIG || {}).leadEndpoint || '').trim(); }
  function isAppsScript(url) { return /^https:\/\/script\.google(usercontent)?\.com\//.test(url); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function postOnce(lead) {
    var url = endpoint();
    if (!url) return Promise.resolve(false);
    var gas = isAppsScript(url);
    var body = JSON.stringify(lead);
    // text/plain keeps the request "simple" (no CORS preflight), which Apps Script needs.
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': gas ? 'text/plain;charset=utf-8' : 'application/json' },
      body: body,
      keepalive: true // lets the send finish even if the page moves to the thank-you page
    }).then(function (res) {
      if (!res.ok) return false;
      return res.json().then(function (d) { return !(d && d.stored === false); }, function () { return true; });
    }).catch(function () {
      if (!gas) return false;
      // The browser could not read Apps Script's reply. Send without reading it;
      // the script ignores a leadId it has already stored.
      return fetch(url, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: body })
        .then(function () { return true; }, function () { return false; });
    });
  }

  function send(lead) {
    var attempt = 0;
    function next() {
      return postOnce(lead).then(function (ok) {
        if (ok) { drop(lead.leadId); return true; }
        attempt++;
        if (attempt >= 3) return false;
        return wait(attempt * 1000).then(next);
      });
    }
    return next();
  }

  window.BMA = window.BMA || {};

  window.BMA.newLeadId = function () {
    return 'L' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  };

  // Queue the lead, try to deliver it, and resolve within maxWaitMs either way.
  window.BMA.submitLead = function (lead, maxWaitMs) {
    write(read().filter(function (l) { return l.leadId !== lead.leadId; }).concat([lead]));
    if (!endpoint()) {
      if (window.console) console.warn('[BMA] leadEndpoint is empty in js/site-config.js. This lead is NOT saved anywhere.');
      return Promise.resolve(false);
    }
    return Promise.race([send(lead), wait(maxWaitMs || 6000).then(function () { return false; })]);
  };

  // Re-send anything left over (thank-you page, or a later visit).
  window.BMA.flushPendingLeads = function () {
    if (!endpoint()) return;
    read().forEach(function (lead) { send(lead); });
  };

  // Slow or dropped connection: re-send anything still pending as soon as the internet is back.
  window.addEventListener('online', function () { window.BMA.flushPendingLeads(); });
})();

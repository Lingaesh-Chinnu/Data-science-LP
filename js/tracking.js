/*
 * Tracking: loads Google (Ads / GA4) and Meta tags from BMA_CONFIG,
 * remembers where the visitor came from (UTMs, gclid, fbclid),
 * and fires the lead conversion once per lead on the thank-you page.
 */
(function () {
  var cfg = window.BMA_CONFIG || {};

  // ---- Google tag (Ads + GA4) ----
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    var gid = cfg.googleAdsId || cfg.ga4Id;
    if (gid) {
      var gs = document.createElement('script');
      gs.async = true;
      gs.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(gid);
      document.head.appendChild(gs);
    }
    if (cfg.googleAdsId) window.gtag('config', cfg.googleAdsId);
  }
  if (cfg.ga4Id) window.gtag('config', cfg.ga4Id);

  // ---- Meta Pixel ----
  if (cfg.metaPixelId && !window.fbq) {
    /* eslint-disable */
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
    n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
    n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
    document,'script','https://connect.facebook.net/en_US/fbevents.js');
    /* eslint-enable */
    window.fbq('init', cfg.metaPixelId);
    window.fbq('track', 'PageView');
  }

  // ---- Attribution (first touch kept, latest touch updated) ----
  var KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'gbraid', 'wbraid', 'fbclid'];
  function store(name, val) { try { localStorage.setItem(name, JSON.stringify(val)); } catch (e) {} }
  function load(name) { try { return JSON.parse(localStorage.getItem(name) || 'null'); } catch (e) { return null; } }

  var params = new URLSearchParams(window.location.search);
  var touch = {};
  KEYS.forEach(function (k) { if (params.get(k)) touch[k] = params.get(k).slice(0, 200); });
  var hasParams = Object.keys(touch).length > 0;
  var externalRef = document.referrer && document.referrer.indexOf(window.location.host) === -1;
  if (hasParams || externalRef || !load('bma_attr_first')) {
    touch.referrer = document.referrer || '';
    touch.landing_page = window.location.href.split('#')[0];
    touch.at = new Date().toISOString();
    if (!load('bma_attr_first')) store('bma_attr_first', touch);
    if (hasParams || externalRef) store('bma_attr_last', touch);
  }

  function flatten(prefix, obj) {
    var out = {};
    Object.keys(obj || {}).forEach(function (k) { out[prefix + k] = obj[k]; });
    return out;
  }

  window.BMA = window.BMA || {};
  window.BMA.getAttribution = function () {
    return Object.assign({}, flatten('first_', load('bma_attr_first')), flatten('last_', load('bma_attr_last') || load('bma_attr_first')));
  };

  // ---- Lead conversion: fire once per lead ----
  window.BMA.trackLead = function (lead) {
    if (!lead || !lead.leadId) return;
    var flag = 'bma_tracked_' + lead.leadId;
    try { if (localStorage.getItem(flag)) return; localStorage.setItem(flag, '1'); } catch (e) {}

    window.dataLayer.push({ event: 'generate_lead', lead_id: lead.leadId, background: lead.background || '' });
    if (cfg.ga4Id) {
      window.gtag('event', 'generate_lead', { send_to: cfg.ga4Id, lead_id: lead.leadId, course: 'AI-Integrated Data Science' });
    }
    if (cfg.googleAdsId && cfg.googleAdsLeadLabel) {
      window.gtag('event', 'conversion', { send_to: cfg.googleAdsId + '/' + cfg.googleAdsLeadLabel, transaction_id: lead.leadId });
    }
    if (window.fbq) {
      // eventID lets the Meta Conversions API (server side) de-duplicate this lead later.
      window.fbq('track', 'Lead', { content_name: 'AI-Integrated Data Science', status: 'submitted' }, { eventID: lead.leadId });
    }
  };
})();

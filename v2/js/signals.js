/*
 * AI-Integrated Data Science Program (v2): conversion signals, fired on the thank-you page once per lead.
 *
 * Meta Lead / GA4 generate_lead / Google Ads conversion fire ONLY when the lead is eligible:
 *   - OTP on:  the number was verified
 *   - OTP off: the lead was not flagged as a fast fill (grade R)
 *   - never for honeypot (bot) submissions
 */
(function () {
  var cfg = window.BMA_CONFIG || {};
  window.BMA = window.BMA || {};

  window.BMA.leadEligible = function (lead) {
    if (!lead || !lead.leadId || lead.bot) return false;
    if (lead.grade === 'R') return false;
    return lead.otpOn ? !!lead.verified : true;
  };

  window.BMA.trackApplication = function (lead) {
    if (!lead || !lead.leadId || lead.bot) return false;
    var flag = 'bma_tracked_' + lead.leadId;
    try { if (localStorage.getItem(flag)) return false; localStorage.setItem(flag, '1'); } catch (e) {}

    var eligible = window.BMA.leadEligible(lead);
    var qualified = eligible && (lead.grade === 'A' || lead.grade === 'B');
    var dl = (window.dataLayer = window.dataLayer || []);
    dl.push({ event: 'application_received', lead_id: lead.leadId, lead_grade: lead.grade || '', otp_verified: !!lead.verified, eligible: eligible });
    if (!eligible) return false;

    dl.push({ event: 'generate_lead', lead_id: lead.leadId, lead_grade: lead.grade || '', background: lead.background || '' });
    if (qualified) dl.push({ event: 'qualified_lead', lead_id: lead.leadId, lead_grade: lead.grade });

    if (typeof window.gtag === 'function') {
      if (cfg.ga4Id) window.gtag('event', 'generate_lead', { send_to: cfg.ga4Id, lead_id: lead.leadId, lead_grade: lead.grade || '', course: 'AI-Integrated Data Science' });
      if (cfg.googleAdsId && cfg.googleAdsLeadLabel) {
        window.gtag('event', 'conversion', { send_to: cfg.googleAdsId + '/' + cfg.googleAdsLeadLabel, transaction_id: lead.leadId });
      }
    }
    if (window.fbq) {
      // eventID lets a future server-side Conversions API event de-duplicate against this one.
      window.fbq('track', 'Lead', {
        content_name: 'AI-Integrated Data Science',
        lead_grade: lead.grade || '',
        status: lead.verified ? 'verified' : 'unverified'
      }, { eventID: lead.leadId });
    }
    return true;
  };
})();

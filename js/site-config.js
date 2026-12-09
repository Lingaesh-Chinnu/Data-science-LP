/*
 * Brand Monk Academy — AI-Integrated Data Science landing page: settings.
 * Fill these in to switch things on. An empty value means "off".
 */
window.BMA_CONFIG = {
  // Where form leads are saved.
  // Or any CRM endpoint that accepts a JSON POST and returns HTTP 200.
  leadEndpoint: '/api/lead',

  // Google Ads account tag (already live on the page).
  googleAdsId: 'AW-18400676556',

  // Google Ads conversion label for "Lead" (only the part after the slash,
  // e.g. for AW-18400676556/AbC-D_efG12 enter 'AbC-D_efG12').
  // Google Ads > Goals > Conversions > your lead action > Tag setup.
  googleAdsLeadLabel: '',

  // Google Analytics 4 measurement ID, e.g. 'G-XXXXXXXXXX'.
  ga4Id: '',

  // Meta (Facebook/Instagram) Pixel ID, e.g. '123456789012345'.
  metaPixelId: '1214721039624771',

  // WhatsApp number for the thank-you page (country code, digits only).
  whatsappNumber: '919342837194'
};

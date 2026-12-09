/*
 * AI-Integrated Data Science Program (v2): cohort facts and funnel settings.
 * Shared settings (lead endpoint, Meta / Google IDs, WhatsApp number) stay in ../js/site-config.js.
 *
 * RULE: only put confirmed program facts here. Anything left empty ('' or null) is hidden.
 */
window.BMA_COHORT = {
  name: 'AI-Integrated Data Science Cohort',
  startDate: '',                           // Optional ISO date when a specific cohort date is announced
  startLabel: 'Upcoming Batch',

  // Hard application close timestamp if applicable. Set to '' to hide the countdown.
  closeAt: '',
  closeLabel: '',

  seatsTotal: 25,
  seatsConfirmed: null,

  nextCohort: '',

  // Confirmed Program Fee
  fee: '₹50,000',
  emiOptions: '3, 6, 10 & 12 Months (Bajaj Finance, subject to eligibility)',
  seatDeposit: '',
  refundPolicy: '',
  hoursPerWeek: '',

  // Thank-you page extras. '' = hidden, and WhatsApp is offered instead.
  calendarUrl: '',
  demoUrl: '',
  videoUrl: '',

  // SMS OTP. Leave both empty and the form skips the OTP step (leads are still scored and flagged).
  // Contract when you add a provider on the server:
  //   POST otpSendEndpoint   {phone:'98xxxxxxxx', leadId}        -> 200 {sent:true}
  //   POST otpVerifyEndpoint {phone:'98xxxxxxxx', leadId, code}  -> 200 {verified:true|false}
  otpSendEndpoint: '',
  otpVerifyEndpoint: '',

  // Lead grades (calibrate after the first 100 leads).
  gradeA: 9,
  gradeB: 5
};

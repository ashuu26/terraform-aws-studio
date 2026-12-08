// Feedback form settings, shared by every page and the three studios.
// See README.md > "Feedback form" for setup.
window.TF_STUDIO_FEEDBACK = {
  // Who receives reports, stored encoded so no address is readable in the page source or shown
  // in the form. The first is the primary recipient; the rest get a copy of every report.
  // To change them, run:  node assets/feedback.js --encode name@example.com
  recipients: ['bW9jLmxpYW1nQGluaWFzLjUydXVoc2E='],

  // Reports are sent from the browser through formsubmit.co, which emails them to every recipient.
  // The first report sends an activation email to the primary recipient; click the link in it once,
  // and from then on every report reaches all recipients.

  // Optional. After activation, formsubmit.co emails a random alias for the primary address.
  // Paste it here and the primary address is no longer sent from the browser at all.
  formsubmitAlias: '',

  // Shown on the trigger button and as the dialog heading.
  label: 'Feedback'
};

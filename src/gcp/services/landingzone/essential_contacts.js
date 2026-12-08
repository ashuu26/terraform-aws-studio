'use strict';

S({
  id: 'essential_contacts', name: 'Essential Contacts', cat: 'landingzone', diff: 'Beginner', file: 'essential_contacts',
  res: ['google_essential_contacts_contact'], apis: ['essentialcontacts.googleapis.com'],
  gcpdoc: GCP + 'resource-manager/docs/managing-notification-contacts',
  kw: 'contacts security notifications email',
  desc: 'Who Google contacts about security incidents, suspensions, billing and technical issues for the project.',
  use: 'Route Google notifications to a team mailbox instead of whoever created the project.',
  fields: [
    { k: 'emails', l: 'Contact emails', t: 'text', d: 'cloud-ops@example.com' },
    { k: 'categories', l: 'Categories', t: 'multi', o: ['ALL', 'SECURITY', 'TECHNICAL', 'BILLING', 'LEGAL', 'PRODUCT_UPDATES', 'SUSPENSION', 'TECHNICAL_INCIDENTS'], d: 'ALL' },
  ],
  gen(c, x) {
    x.v('essential_contact_emails', 'list(string)', 'Team mailboxes Google notifies about this project', csv(c.emails));
    x.o('essential_contacts', '[for c in google_essential_contacts_contact.team : c.email]', 'Addresses Google notifies about this project');
    return R('resource "google_essential_contacts_contact" "team"', [
      'for_each = toset(var.essential_contact_emails)', '', 'parent = "projects/${local.project_id}"', 'email = each.value', 'language_tag = "en"',
      'notification_category_subscriptions = ' + hv(csv(c.categories).length ? csv(c.categories) : ['ALL']),
    ]);
  },
});

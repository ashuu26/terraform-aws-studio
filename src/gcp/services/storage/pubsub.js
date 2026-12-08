'use strict';

S({
  id: 'pubsub', name: 'Pub/Sub', cat: 'storage', diff: 'Beginner', file: 'pubsub',
  res: ['google_pubsub_topic', 'google_pubsub_subscription', 'google_pubsub_topic_iam_member', 'google_pubsub_subscription_iam_member', 'data.google_project'], apis: ['pubsub.googleapis.com'],
  gcpdoc: GCP + 'pubsub/docs/overview',
  kw: 'pubsub topic subscription messaging queue events dead letter',
  desc: 'A topic and pull subscription with retries, exponential backoff and a dead-letter topic for poison messages.',
  use: 'Decouple producers from consumers: events, background jobs and fan-out.',
  guide: ['The Pub/Sub service agent needs publisher on the dead-letter topic and subscriber on the subscription; both grants are generated.'],
  fields: [
    { k: 'ack', l: 'Ack deadline (seconds)', t: 'number', d: 60 },
    { k: 'attempts', l: 'Delivery attempts before dead-lettering', t: 'number', d: 5 },
    { k: 'retention', l: 'Message retention (days)', t: 'number', d: 7 },
  ],
  gen(c, x) {
    const agent = 'serviceAccount:service-${' + x.number() + '}@gcp-sa-pubsub.iam.gserviceaccount.com';
    const kms = x.kms() ? 'kms_key_name = ' + x.kms() : null;
    const ret = `"${+c.retention * 86400}s"`;
    const out = [
      R('resource "google_pubsub_topic" "events"', ['name = ' + x.n('events'), x.p, 'message_retention_duration = ' + ret, kms, x.kms() ? '' : null, x.kms() ? 'depends_on = [google_kms_crypto_key_iam_member.agents]' : null]),
      R('resource "google_pubsub_topic" "dead_letter"', ['name = ' + x.n('events-dlq'), x.p, 'message_retention_duration = ' + ret, kms, x.kms() ? '' : null, x.kms() ? 'depends_on = [google_kms_crypto_key_iam_member.agents]' : null]),
      R('resource "google_pubsub_subscription" "worker"', [
        'name = ' + x.n('events-worker'), x.p, 'topic = google_pubsub_topic.events.id', 'ack_deadline_seconds = ' + (+c.ack), 'message_retention_duration = ' + ret, '',
        B('retry_policy', ['minimum_backoff = "10s"', 'maximum_backoff = "600s"']), '',
        B('dead_letter_policy', ['dead_letter_topic = google_pubsub_topic.dead_letter.id', 'max_delivery_attempts = ' + (+c.attempts)]), '',
        '# Never expire the subscription for inactivity.',
        B('expiration_policy', ['ttl = ""']),
      ]),
      R('resource "google_pubsub_subscription" "dead_letter"', ['name = ' + x.n('events-dlq-review'), x.p, 'topic = google_pubsub_topic.dead_letter.id', 'message_retention_duration = ' + ret]),
      R('resource "google_pubsub_topic_iam_member" "dlq_publisher"', [x.p, 'topic = google_pubsub_topic.dead_letter.name', 'role = "roles/pubsub.publisher"', 'member = "' + agent + '"']),
      R('resource "google_pubsub_subscription_iam_member" "dlq_subscriber"', [x.p, 'subscription = google_pubsub_subscription.worker.name', 'role = "roles/pubsub.subscriber"', 'member = "' + agent + '"']),
    ];
    if (x.sa()) out.push(
      R('resource "google_pubsub_topic_iam_member" "workload_publisher"', [x.p, 'topic = google_pubsub_topic.events.name', 'role = "roles/pubsub.publisher"', 'member = "serviceAccount:${' + x.sa() + '}"']),
      R('resource "google_pubsub_subscription_iam_member" "workload_subscriber"', [x.p, 'subscription = google_pubsub_subscription.worker.name', 'role = "roles/pubsub.subscriber"', 'member = "serviceAccount:${' + x.sa() + '}"']),
    );
    x.o('pubsub_topic', 'google_pubsub_topic.events.id', 'Topic to publish events to');
    return out.join('\n\n');
  },
});

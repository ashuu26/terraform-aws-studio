'use strict';

S({
  id: 'cloud_functions', name: 'Cloud Run functions', cat: 'compute', diff: 'Intermediate', file: 'cloud_functions',
  res: ['google_cloudfunctions2_function', 'google_storage_bucket', 'google_storage_bucket_object', 'google_project_iam_member'],
  apis: ['cloudfunctions.googleapis.com', 'cloudbuild.googleapis.com', 'run.googleapis.com', 'artifactregistry.googleapis.com', 'eventarc.googleapis.com', 'pubsub.googleapis.com'],
  gcpdoc: GCP + 'functions/docs/concepts/overview',
  deps: ['service_account'], suggest: c => (c.trigger === 'Pub/Sub' ? ['pubsub'] : []),
  kw: 'cloud functions gen2 serverless event pubsub http trigger',
  desc: 'A 2nd gen function (Cloud Run functions) built from a ZIP in Cloud Storage, triggered by HTTP or Pub/Sub messages.',
  use: 'Small event handlers: process uploads, react to messages, run webhooks.',
  assume: ['The function source is a ZIP file on disk (var.function_source_zip). Its MD5 is in the object name, so a new ZIP triggers a redeploy.'],
  fields: [
    { k: 'runtime', l: 'Runtime', t: 'select', o: ['python313', 'nodejs22', 'go125', 'java21'], d: 'python313' },
    { k: 'entry', l: 'Entry point', t: 'text', d: 'handler' },
    { k: 'trigger', l: 'Trigger', t: 'select', o: ['HTTP', 'Pub/Sub'], d: 'HTTP' },
    { k: 'memory', l: 'Memory', t: 'select', o: ['256M', '512M', '1G', '2G'], d: '256M' },
    { k: 'max', l: 'Maximum instances', t: 'number', d: 5 },
  ],
  gen(c, x) {
    const ps = c.trigger === 'Pub/Sub';
    const sa = x.saOrVar('the function');
    x.v('function_source_zip', 'string', 'Path to the function source ZIP on the machine running Terraform', 'function-source.zip');
    const topic = ps ? (x.has('pubsub') ? 'google_pubsub_topic.events.id' : x.v('function_topic_id', 'string', 'Pub/Sub topic ID that triggers the function (the Pub/Sub service is not selected)')) : null;
    const out = [
      R('resource "google_storage_bucket" "function_source"', ['name = ' + x.uname('fn-src'), x.p, 'location = var.region', 'uniform_bucket_level_access = true', 'public_access_prevention = "enforced"', '', B('lifecycle_rule', [B('condition', ['age = 30']), B('action', ['type = "Delete"'])])]),
      R('resource "google_storage_bucket_object" "function_source"', ['name = "function-${filemd5(var.function_source_zip)}.zip"', 'bucket = google_storage_bucket.function_source.name', 'source = var.function_source_zip']),
      R('resource "google_cloudfunctions2_function" "fn"', [
        'name = ' + x.n('fn'), x.p, 'location = var.region', '',
        B('build_config', [`runtime = "${c.runtime}"`, 'entry_point = ' + hq(c.entry), B('source', [B('storage_source', ['bucket = google_storage_bucket.function_source.name', 'object = google_storage_bucket_object.function_source.name'])])]), '',
        B('service_config', ['max_instance_count = ' + (+c.max), `available_memory = "${c.memory}"`, 'timeout_seconds = 60', 'service_account_email = ' + sa,
          `ingress_settings = "${ps ? 'ALLOW_INTERNAL_ONLY' : 'ALLOW_ALL'}"`,
          x.has('vpc_connector') ? 'vpc_connector = google_vpc_access_connector.main.id' : null, x.has('vpc_connector') ? 'vpc_connector_egress_settings = "PRIVATE_RANGES_ONLY"' : null]),
        ps ? '' : null,
        ps ? B('event_trigger', ['trigger_region = var.region', 'event_type = "google.cloud.pubsub.topic.v1.messagePublished"', 'pubsub_topic = ' + topic, 'retry_policy = "RETRY_POLICY_RETRY"', 'service_account_email = ' + sa]) : null,
      ]),
    ];
    if (ps) {
      x.local('function_trigger_roles', hv(['roles/eventarc.eventReceiver', 'roles/run.invoker']));
      out.push(R('resource "google_project_iam_member" "function_trigger"', ['# The trigger identity receives events and invokes the function.', 'for_each = toset(local.function_trigger_roles)', '', x.p, 'role = each.value', 'member = "serviceAccount:${' + sa + '}"']));
    }
    x.o('function_url', 'google_cloudfunctions2_function.fn.url', 'URL of the function');
    return out.join('\n\n');
  },
});

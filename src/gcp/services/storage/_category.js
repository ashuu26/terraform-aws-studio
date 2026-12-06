/* ==========================================================================
   services/storage — Cloud Storage, Filestore, Pub/Sub, Cloud KMS and
   Secret Manager. Buckets enforce uniform access and public access
   prevention; customer-managed keys are granted to each service agent.
   ========================================================================== */

'use strict';

// Multi-region bucket and dataset location for a region.
const multiRegion = region => ({ asia: 'ASIA', europe: 'EU' }[String(region).split('-')[0]] || 'US');

// Google-managed service agents that need encrypt/decrypt on the CMEK key, for the selected services.
function kmsAgents(x) {
  const num = () => '${' + x.number() + '}';
  const out = {};
  if (x.has('gcs_bucket') || x.has('log_sink')) { x.data('gcs_agent', R('data "google_storage_project_service_account" "gcs"', ['project = local.project_id'])); out.storage = '${data.google_storage_project_service_account.gcs.email_address}'; }
  if (['instance', 'disk', 'mig'].some(x.has)) out.compute = `service-${num()}@compute-system.iam.gserviceaccount.com`;
  if (x.has('gke')) out.gke = `service-${num()}@container-engine-robot.iam.gserviceaccount.com`;
  if (x.has('pubsub')) out.pubsub = `service-${num()}@gcp-sa-pubsub.iam.gserviceaccount.com`;
  if (x.has('artifact_registry')) out.artifact_registry = `service-${num()}@gcp-sa-artifactregistry.iam.gserviceaccount.com`;
  if (x.has('bigquery')) { x.data('bq_agent', R('data "google_bigquery_default_service_account" "bq"', ['project = local.project_id'])); out.bigquery = '${data.google_bigquery_default_service_account.bq.email}'; }
  return out;
}

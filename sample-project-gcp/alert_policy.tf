# Alert Policies
# Threshold alerts for the selected services: VM and GKE CPU, Cloud Run and load balancer 5xx, Cloud SQL CPU, Redis memory, error logs and uptime.
# Registry docs:
#   google_monitoring_alert_policy: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/monitoring_alert_policy
# Google Cloud docs: https://cloud.google.com/monitoring/alerts

resource "google_monitoring_alert_policy" "this" {
  for_each = local.alert_policies

  display_name = "${local.name_prefix}: ${each.value.name}"
  project      = local.project_id
  combiner     = "OR"
  severity     = "WARNING"

  conditions {
    display_name = each.value.name

    condition_threshold {
      filter          = each.value.filter
      comparison      = "COMPARISON_GT"
      threshold_value = each.value.threshold
      duration        = "300s"

      aggregations {
        alignment_period     = "300s"
        per_series_aligner   = each.value.aligner
        cross_series_reducer = each.value.reducer
      }
    }
  }

  notification_channels = [for c in google_monitoring_notification_channel.email : c.id]

  alert_strategy {
    auto_close = "1800s"
  }

  documentation {
    content   = "${each.value.name} in ${local.name_prefix}. Check the service dashboard and recent deploys."
    mime_type = "text/markdown"
  }
}

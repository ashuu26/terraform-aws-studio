# Notification Channels
# Email channels that alert policies and budgets notify.
# Registry docs:
#   google_monitoring_notification_channel: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/monitoring_notification_channel
# Google Cloud docs: https://cloud.google.com/monitoring/support/notification-options

resource "google_monitoring_notification_channel" "email" {
  for_each = toset(var.alert_emails)

  display_name = "Email ${each.value}"
  project      = local.project_id
  type         = "email"

  labels = {
    email_address = each.value
  }
}

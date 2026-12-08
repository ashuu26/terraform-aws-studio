# Budget Alerts
# A monthly budget on the project that alerts at spend thresholds, including forecasted overspend.
# Registry docs:
#   google_billing_budget: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/billing_budget
# Google Cloud docs: https://cloud.google.com/billing/docs/how-to/budgets

resource "google_billing_budget" "monthly" {
  billing_account = var.billing_account
  display_name    = "${local.name_prefix}-monthly"

  budget_filter {
    projects = ["projects/${data.google_project.main.number}"]
  }

  amount {
    specified_amount {
      currency_code = "USD"
      units         = tostring(var.budget_amount)
    }
  }

  threshold_rules {
    threshold_percent = 0.5
  }
  threshold_rules {
    threshold_percent = 0.9
  }
  threshold_rules {
    threshold_percent = 1
  }
  threshold_rules {
    threshold_percent = 1.0
    spend_basis       = "FORECASTED_SPEND"
  }

  all_updates_rule {
    monitoring_notification_channels = [for c in google_monitoring_notification_channel.email : c.id]
    # Billing account administrators and users are emailed too.
    disable_default_iam_recipients = false
  }
}

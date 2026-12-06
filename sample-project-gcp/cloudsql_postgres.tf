# Cloud SQL for PostgreSQL
# Managed PostgreSQL on a private IP with IAM database authentication, automated backups, point-in-time recovery and Query Insights.
# Registry docs:
#   google_sql_database_instance: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/sql_database_instance
#   google_sql_database: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/sql_database
#   google_sql_user: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/sql_user
#   google_project_iam_member: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/project_iam_member
# Google Cloud docs: https://cloud.google.com/sql/docs/postgres

resource "google_sql_database_instance" "pg" {
  name             = "${local.name_prefix}-pg"
  project          = local.project_id
  region           = var.region
  database_version = "POSTGRES_17"

  # Terraform refuses to destroy the instance, and so does the Cloud SQL API.
  deletion_protection = var.deletion_protection

  settings {
    tier                        = var.pg_tier
    edition                     = "ENTERPRISE"
    availability_type           = "ZONAL"
    disk_type                   = "PD_SSD"
    disk_size                   = 20
    disk_autoresize             = true
    deletion_protection_enabled = var.deletion_protection

    ip_configuration {
      ipv4_enabled                                  = false
      private_network                               = google_compute_network.main.self_link
      ssl_mode                                      = "ENCRYPTED_ONLY"
      enable_private_path_for_google_cloud_services = true
    }

    backup_configuration {
      enabled                        = true
      start_time                     = "02:00"
      point_in_time_recovery_enabled = true
      transaction_log_retention_days = 7

      backup_retention_settings {
        retained_backups = 7
      }
    }

    database_flags {
      name  = "cloudsql.iam_authentication"
      value = "on"
    }

    insights_config {
      query_insights_enabled = true
    }

    maintenance_window {
      day  = 7
      hour = 3
    }
  }

  depends_on = [google_service_networking_connection.psa]
}

resource "google_sql_database" "pg" {
  name     = var.pg_database_name
  project  = local.project_id
  instance = google_sql_database_instance.pg.name
}

resource "google_sql_user" "pg_workload" {
  # IAM database authentication: the service account logs in with an OAuth token, no password.
  name     = trimsuffix(google_service_account.workload.email, ".gserviceaccount.com")
  project  = local.project_id
  instance = google_sql_database_instance.pg.name
  type     = "CLOUD_IAM_SERVICE_ACCOUNT"
}

resource "google_project_iam_member" "pg_client" {
  for_each = toset(local.pg_client_roles)

  project = local.project_id
  role    = each.value
  member  = "serviceAccount:${google_service_account.workload.email}"
}

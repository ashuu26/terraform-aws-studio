# outputs.tf
# Values printed after apply and readable by other configurations.

# Project

output "project_id" {
  description = "ID of the workload project"
  value       = google_project.main.project_id
}

output "project_number" {
  description = "Number of the workload project"
  value       = google_project.main.number
}

# Project APIs

output "enabled_apis" {
  description = "Service APIs enabled in the workload project"
  value       = sort([for s in google_project_service.enabled : s.service])
}

# Organization Policies

output "org_policy_constraints" {
  description = "Organization policy constraints enforced by this configuration"
  value       = ["gcp.resourceLocations", "iam.disableServiceAccountKeyCreation", "storage.uniformBucketLevelAccess", "storage.publicAccessPrevention", "compute.requireOsLogin"]
}

# IAM Bindings

output "iam_bindings" {
  description = "Role grants managed by this configuration"
  value       = keys(google_project_iam_member.bindings)
}

# Budget Alerts

output "budget_name" {
  description = "Resource name of the budget"
  value       = google_billing_budget.monthly.name
}

# VPC Network

output "network_id" {
  description = "ID of the VPC network"
  value       = google_compute_network.main.id
}

output "network_self_link" {
  description = "Self link of the VPC network"
  value       = google_compute_network.main.self_link
}

# Subnets

output "subnet_ids" {
  description = "Subnet IDs by key"
  value       = { for k, s in google_compute_subnetwork.this : k => s.id }
}

# Firewall Rules

output "firewall_rules" {
  description = "Firewall rules in the VPC"
  value       = [google_compute_firewall.allow_internal.name, google_compute_firewall.allow_iap.name, google_compute_firewall.allow_health_checks.name]
}

# Cloud NAT

output "nat_router" {
  description = "Cloud Router that hosts Cloud NAT"
  value       = google_compute_router.nat.name
}

# Private Services Access

output "psa_range" {
  description = "Range reserved for Google-managed services"
  value       = "${google_compute_global_address.psa.address}/${google_compute_global_address.psa.prefix_length}"
}

# Service Account

output "workload_service_account" {
  description = "Email of the workload service account"
  value       = google_service_account.workload.email
}

# Compute Engine VM

output "vm_internal_ips" {
  description = "Internal IPs of the VMs"
  value       = { for k, vm in google_compute_instance.vm : k => vm.network_interface[0].network_ip }
}

output "vm_ssh_commands" {
  description = "SSH through Identity-Aware Proxy"
  value       = { for k, vm in google_compute_instance.vm : k => "gcloud compute ssh ${vm.name} --zone ${vm.zone} --tunnel-through-iap --project ${local.project_id}" }
}

# Persistent Disk

output "data_disk_id" {
  description = "ID of the data disk"
  value       = google_compute_disk.data.id
}

# Cloud Storage Bucket

output "bucket_name" {
  description = "Name of the data bucket"
  value       = google_storage_bucket.data.name
}

# Cloud SQL for PostgreSQL

output "pg_connection_name" {
  description = "Cloud SQL PostgreSQL connection name (project:region:instance)"
  value       = google_sql_database_instance.pg.connection_name
}

output "pg_private_ip" {
  description = "Private IP of the PostgreSQL instance"
  value       = google_sql_database_instance.pg.private_ip_address
}

# Backup Vault

output "backup_vault" {
  description = "Backup vault"
  value       = google_backup_dr_backup_vault.main.name
}

# VM Backup Plan

output "vm_backup_plan" {
  description = "VM backup plan"
  value       = google_backup_dr_backup_plan.vm.name
}

# Snapshot Schedule

output "snapshot_policy" {
  description = "Snapshot schedule resource policy"
  value       = google_compute_resource_policy.snapshots.self_link
}

# Log Bucket

output "log_bucket" {
  description = "Log bucket for application logs"
  value       = google_logging_project_bucket_config.app.id
}

# Notification Channels

output "notification_channels" {
  description = "Notification channel IDs"
  value       = [for c in google_monitoring_notification_channel.email : c.id]
}

# Alert Policies

output "alert_policies" {
  description = "Alert policy resource names"
  value       = { for k, p in google_monitoring_alert_policy.this : k => p.name }
}

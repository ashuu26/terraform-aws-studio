# variables.tf
# Every tunable value lives here. Override them in terraform.tfvars or TF_VAR_* environment variables.

# Global

variable "project_id" {
  description = "ID of the project this configuration creates for workloads (globally unique, 6-30 characters)"
  type        = string
  default     = "tfstudio-dev"

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{4,28}[a-z0-9]$", var.project_id))
    error_message = "project_id must be 6-30 lowercase letters, digits or hyphens, starting with a letter."
  }
}

variable "region" {
  description = "Default region for regional resources, for example asia-southeast1"
  type        = string
  default     = "asia-southeast1"

  validation {
    condition     = can(regex("^[a-z]+-[a-z]+[0-9]+$", var.region))
    error_message = "region must look like asia-southeast1."
  }
}

variable "project_name" {
  description = "Short name used in resource names (lowercase, hyphens)"
  type        = string
  default     = "tfstudio"

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{1,14}$", var.project_name))
    error_message = "project_name must be 2-15 lowercase letters, numbers or hyphens, starting with a letter."
  }
}

variable "environment" {
  description = "Deployment environment"
  type        = string
  default     = "dev"

  validation {
    condition     = contains(["dev", "test", "prod"], var.environment)
    error_message = "environment must be dev, test or prod."
  }
}

variable "additional_labels" {
  description = "Extra labels merged into the provider default_labels (lowercase keys and values)"
  type        = map(string)
  default     = {}
}

# Project

variable "deletion_protection" {
  description = "Stops terraform destroy from deleting stateful resources (databases, clusters, folders). Set false only to tear down a learning environment."
  type        = bool
  default     = true
}

variable "billing_account" {
  description = "Billing account ID, for example 0123AB-4567CD-89EF01 (gcloud billing accounts list)"
  type        = string

  validation {
    condition     = can(regex("^[0-9A-F]{6}-[0-9A-F]{6}-[0-9A-F]{6}$", var.billing_account))
    error_message = "billing_account looks like 0123AB-4567CD-89EF01."
  }
}

variable "org_id" {
  description = "Numeric ID of the Google Cloud organization (gcloud organizations list)"
  type        = string

  validation {
    condition     = can(regex("^[0-9]+$", var.org_id))
    error_message = "org_id is the numeric organization ID, for example 123456789012."
  }
}

# Organization Policies

variable "allowed_locations" {
  description = "Value groups or locations allowed by gcp.resourceLocations"
  type        = list(string)
  default     = ["in:asia-locations"]
}

# IAM Bindings

variable "iam_bindings" {
  description = "Project-level role grants. Each member is group:, user: or serviceAccount:"
  type = list(object({
    role   = string
    member = string
  }))
  default = [
    {
      role   = "roles/viewer"
      member = "group:platform-team@example.com"
    },
    {
      role   = "roles/logging.viewer"
      member = "group:sre@example.com"
    },
  ]

  validation {
    condition     = alltrue([for b in var.iam_bindings : can(regex("^(group|user|serviceAccount|domain|principalSet|principal):", b.member)) && startswith(b.role, "roles/")])
    error_message = "Each binding needs a roles/... role and a member such as group:team@example.com."
  }
}

# Budget Alerts

variable "budget_amount" {
  description = "Monthly budget in the billing account currency"
  type        = number
  default     = 100

  validation {
    condition     = var.budget_amount > 0
    error_message = "The budget must be positive."
  }
}

# Subnets

variable "subnets" {
  description = "Subnets by key, with optional secondary ranges (name => CIDR)"
  type = map(object({
    cidr      = string
    secondary = map(string)
  }))
  default = {
    app = {
      cidr      = "10.10.0.0/20"
      secondary = {}
    }
    data = {
      cidr      = "10.10.16.0/20"
      secondary = {}
    }
  }

  validation {
    condition     = alltrue([for s in values(var.subnets) : can(cidrnetmask(s.cidr))])
    error_message = "Each subnet cidr must be a valid IPv4 CIDR block."
  }
}

variable "flow_log_sampling" {
  description = "Fraction of flows sampled into VPC flow logs (0-1)"
  type        = number
  default     = 0.5

  validation {
    condition     = var.flow_log_sampling > 0 && var.flow_log_sampling <= 1
    error_message = "Use a value between 0 and 1."
  }
}

# Service Account

variable "workload_roles" {
  description = "Project roles granted to the workload service account"
  type        = list(string)
  default     = ["roles/logging.logWriter", "roles/monitoring.metricWriter", "roles/cloudtrace.agent"]
}

# Compute Engine VM

variable "vm_count" {
  description = "Number of VMs, spread across zones"
  type        = number
  default     = 1

  validation {
    condition     = var.vm_count >= 1 && var.vm_count <= 20
    error_message = "Use 1 to 20 VMs."
  }
}

variable "vm_machine_type" {
  description = "Machine type for the VMs"
  type        = string
  default     = "e2-small"
}

variable "vm_image" {
  description = "Boot image (project/family)"
  type        = string
  default     = "debian-cloud/debian-12"
}

variable "vm_disk_gb" {
  description = "Boot disk size in GB"
  type        = number
  default     = 20

  validation {
    condition     = var.vm_disk_gb >= 10
    error_message = "Use at least 10 GB."
  }
}

# Persistent Disk

variable "data_disk_gb" {
  description = "Size of the data disk in GB"
  type        = number
  default     = 100
}

# Cloud SQL for PostgreSQL

variable "pg_tier" {
  description = "Cloud SQL PostgreSQL machine tier"
  type        = string
  default     = "db-custom-2-7680"
}

variable "pg_database_name" {
  description = "Name of the PostgreSQL application database"
  type        = string
  default     = "app"
}

# Backup Vault

variable "backup_min_retention_days" {
  description = "Days every backup in the vault is locked against deletion"
  type        = number
  default     = 7

  validation {
    condition     = var.backup_min_retention_days >= 1
    error_message = "At least one day."
  }
}

# Log Bucket

variable "log_retention_days" {
  description = "Days logs stay in the log bucket"
  type        = number
  default     = 90

  validation {
    condition     = var.log_retention_days >= 1 && var.log_retention_days <= 3650
    error_message = "Use 1 to 3650 days."
  }
}

# Notification Channels

variable "alert_emails" {
  description = "Email addresses that receive alerts"
  type        = list(string)
  default     = ["oncall@example.com"]
}

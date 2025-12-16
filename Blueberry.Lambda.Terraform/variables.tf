variable "project_name" {
  description = "Project name that will be used to label all of the objects that will be created"
  type        = string
}

variable "vpc_name" {
  description = "VPC name"
  type        = string
}

variable "cidr_blocks" {
  description = "Subnet CIDR blocks"
  type        = list(string)
  validation {
    condition     = length(var.cidr_blocks) >= 3
    error_message = "At least 3 CIDR blocks must be provided."
  }
}

variable "environment" {
  description = "Environment"
  type        = string
}

variable "security_group_id" {
  description = "Security group ID for Lambda access"
  type        = string
}

variable "db_cidr_blocks" {
  description = "CIDR blocks to whitelist for Prism DB"
  type        = list(string)
}

variable "secrets_account_id" {
  description = "AWS account ID that owns the Secrets Manager secrets"
  type        = string
}
data "aws_secretsmanager_secret_version" "temporal_worker_secrets" {
  secret_id = "BbmTech.Treasury.Workflows.Worker_TerraformConfig"
}

locals {
  temporal_worker_secrets = jsondecode(data.aws_secretsmanager_secret_version.temporal_worker_secrets.secret_string)

  secret_id = "treasury-api-infra-output"
}
# 1.
data "aws_vpc" "target_vpc" {
  tags = {
    Name = var.vpc_name
  }
}

module "api" {
  source       = "github.com/Blueberry-Markets/Blueberry-Infra.git//Blueberry.Iac/templates/lambda-private-network"
  vpc_name     = var.vpc_name
  project_name = var.project_name
  cidr_blocks  = var.cidr_blocks
  environment  = var.environment
}

resource "aws_iam_role" "psp_lambda_exec_role" {
  name = "psp-balance-scraper-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Principal = {
        Service = "lambda.amazonaws.com"
      }
      Action = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy" "secrets_policy" {
  name = "SecretsManagerRead"
  role = aws_iam_role.psp_lambda_exec_role.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Sid    = "AllowSecretsRead"
      Effect = "Allow"
      Action = [
        "secretsmanager:GetSecretValue"
      ]
      Resource = [
        "arn:aws:secretsmanager:ap-southeast-2:${var.secrets_account_id}:secret:BbmTech.Treasury.Api__DbCredentials-*",
        "arn:aws:secretsmanager:ap-southeast-2:${var.secrets_account_id}:secret:BbmTech.Treasury.Api__ZotaPaySettings-*",
        "arn:aws:secretsmanager:ap-southeast-2:${var.secrets_account_id}:secret:BbmTech.Treasury.Api__PaymentAsiaSettings-*"
      ]
    }]
  })
}

data "aws_db_parameter_group" "treasury_db_parameter_group" {
  name = "treasury-db-parameter-group"
}

data "aws_security_group" "treasury_api_sg" {
  filter {
    name   = "tag:Name"
    values = ["treasury-api"]
  }
  vpc_id = data.aws_vpc.target_vpc.id
}

data "aws_security_group" "treasury_db_sg" {
  filter {
    name   = "group-name"
    values = ["treasury-db-sg"]
  }
  vpc_id = data.aws_vpc.target_vpc.id
}

data "aws_security_group" "treasury_dms_sg" {
  filter {
    name   = "tag:Name"
    values = ["Treasury DMS Replication SG"]
  }

  vpc_id = data.aws_vpc.target_vpc.id
}

resource "aws_security_group_rule" "whitelist_ips_to_db" {
  for_each = toset(var.db_cidr_blocks)

  type              = "ingress"
  from_port         = 5432
  to_port           = 5432
  protocol          = "tcp"
  cidr_blocks       = [each.value]
  security_group_id = data.aws_security_group.treasury_db_sg.id
  description       = "Allow access to PostgreSQL from whitelisted CIDRs"
}
# 1.
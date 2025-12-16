output "private_subnet_id" {
  value = module.api.private_subnet_id
}

output "security_group_id" {
  value = var.security_group_id
}

output "lambda_exec_role_arn" {
  value = aws_iam_role.psp_lambda_exec_role.arn
}

output "secrets_account_id" {
  value = var.secrets_account_id
}
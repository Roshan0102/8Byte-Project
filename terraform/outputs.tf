output "alb_url" {
  description = "Public URL of the Application Load Balancer"
  value       = "http://${aws_lb.main.dns_name}"
}

output "grafana_url" {
  description = "URL to access Grafana dashboards"
  value       = "http://${aws_instance.app.public_ip}:3001"
}

output "ec2_instance_id" {
  description = "EC2 Instance ID (used by GitHub Actions SSM deploy)"
  value       = aws_instance.app.id
}

output "ec2_public_ip" {
  description = "EC2 Public IP"
  value       = aws_instance.app.public_ip
}

output "rds_endpoint" {
  description = "RDS PostgreSQL endpoint"
  value       = aws_db_instance.postgres.address
}

output "github_actions_role_arn" {
  description = "IAM Role ARN for GitHub Actions OIDC"
  value       = aws_iam_role.github_actions.arn
}

output "ecr_backend_url" {
  description = "Private ECR repository URL for backend"
  value       = aws_ecr_repository.backend.repository_url
}

output "ecr_frontend_url" {
  description = "Private ECR repository URL for frontend"
  value       = aws_ecr_repository.frontend.repository_url
}

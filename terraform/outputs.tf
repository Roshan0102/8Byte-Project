output "alb_url" {
  description = "Public URL of the Application Load Balancer"
  value       = "http://$${aws_lb.main.dns_name}"
}

output "grafana_url" {
  description = "URL to access Grafana dashboards"
  value       = "http://$${aws_instance.app.public_ip}:3001"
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

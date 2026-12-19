# 8Byte AWS DevOps Assignment

Simple setup to deploy the CloudCart frontend (React + Nginx) and backend (Node.js/Express) on AWS using Terraform, Docker Compose, GitHub Actions, and Prometheus/Loki/Grafana.

## Stack

- Networking: VPC (`10.0.0.0/16`) with 2 public subnets (ALB and EC2) and 2 private subnets (RDS)
- Compute: Application Load Balancer pointing to a `t3.small` Ubuntu EC2 instance running Docker Compose
- Database: RDS PostgreSQL 16 (`db.t3.micro`) with storage encryption and 7-day automated backups
- Secrets: DB credentials stored in AWS Secrets Manager and fetched by EC2 at boot
- CI/CD: GitHub Actions using OIDC (no static AWS keys), unit/integration tests, npm audit, Trivy scan, private Amazon ECR, staging deploy, manual approval for prod, and Slack failure alerts
- Monitoring and logging: Prometheus, Node Exporter, Postgres Exporter, Loki, Promtail, and Grafana on port `3001` with 2 dashboards

## How to run

### 1. Provision AWS infra with Terraform

Create an S3 bucket for remote state and update `terraform/backend.tf` with your bucket name.

```bash
cd terraform
export TF_VAR_db_password="YourStrongPassword123"
terraform init
terraform workspace new staging
terraform apply -var-file=environments/staging.tfvars
```

After apply finishes, Terraform prints:
- `alb_url` for the app
- `grafana_url` for dashboards (default login `admin` / `admin123`)
- `ec2_instance_id`, `github_actions_role_arn`, `ecr_backend_url`, `ecr_frontend_url`

To tear down when done:

```bash
terraform destroy -var-file=environments/staging.tfvars
```

### 2. Configure GitHub Actions

In GitHub repo Settings -> Secrets and variables -> Actions, add:
- `AWS_ROLE_ARN`
- `ECR_BACKEND_URL`
- `ECR_FRONTEND_URL`
- `STAGING_EC2_ID`
- `PROD_EC2_ID`
- `SLACK_WEBHOOK_URL`

In Settings -> Environments, create `staging` and `production`, and add yourself as a required reviewer on `production` for the manual approval step.

## Architecture decisions

- Used EC2 with Docker Compose instead of EKS because it is much simpler and cheaper for a two-service app (saves the EKS control plane cost). The same Docker images can be moved to ECS or EKS later if needed.
- Used a single Terraform root folder with workspaces (`staging`, `prod`) and separate `.tfvars` files instead of complex modules to keep the config small while keeping state files separate.
- Used GitHub OIDC instead of static IAM access keys so GitHub Actions only gets short-lived credentials for this repo.
- Used private Amazon ECR instead of Docker Hub so images stay private and EC2 pulls them using its IAM role.
- Used AWS SSM instead of SSH so port `22` stays closed and no `.pem` keys are needed.

## Security

- RDS is in private subnets (`publicly_accessible = false`), encrypted at rest (`storage_encrypted = true`), and only allows port `5432` from the EC2 security group.
- EC2 only allows port `3000` from the ALB security group. SSH port `22` is closed.
- DB password is kept in AWS Secrets Manager and pulled via IAM in `user_data.sh`.
- Backend runs as non-root `node` user with npm/yarn removed from the final image. Frontend runs unprivileged Nginx with `apk upgrade`.
- Pipeline runs `npm audit --audit-level=high` and Trivy with `exit-code: 1` on fixable `CRITICAL` CVEs.

What I would add for a full production setup:
- HTTPS on the ALB with an ACM certificate and HTTP to HTTPS redirect.
- Move EC2 to a private subnet behind a NAT gateway.
- Restrict Grafana port `3001` to a VPN/office IP or put it behind the ALB with login/SSO.
- Turn on RDS `deletion_protection = true` for prod.

## Cost optimization

- Skipped the NAT gateway (saves around $32/month) by keeping EC2 in a public subnet with ALB-only security group ingress.
- Used `t3.small` (with a 2 GB swap file) and `db.t3.micro` for staging.
- Everything is automated via Terraform and `user_data.sh`, so the stack can be destroyed between sessions and recreated quickly.

## Backups

- RDS automated backups are enabled with a 7-day retention period (`backup_retention_period = 7` in `terraform/rds.tf`).
- All Terraform files, configs, and Grafana dashboard JSON files are kept in Git.

See `APPROACH.md` for the approach and challenges faced.


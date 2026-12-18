# CloudCart — End-to-End AWS DevOps Assessment (8byte)

A production-ready, cost-optimized deployment of a containerized web application (React + Nginx frontend, Node.js/Express backend) backed by AWS RDS PostgreSQL, automated with Terraform, GitHub Actions (OIDC + Private ECR), and Prometheus/Loki/Grafana observability.

---

## Architecture Overview

- **Networking:** Custom VPC (`10.0.0.0/16`) with 2 Public Subnets (ALB + EC2) and 2 Private Subnets (RDS PostgreSQL).
- **Load Balancing & Compute:** Application Load Balancer (ALB) on port `80` forwarding to an Ubuntu 22.04 EC2 instance (`t3.small`) running Docker Compose (`frontend:3000`, `backend:5002`, and monitoring stack).
- **Database & Secrets:** Encrypted AWS RDS PostgreSQL 16 (`db.t3.micro`, `storage_encrypted = true`) in private subnets with 7-day automated backups and credentials stored in **AWS Secrets Manager**.
- **CI/CD & Container Registry:** GitHub Actions using **OIDC** (no static AWS keys) with PR unit/integration tests, `npm audit`, **Trivy** container scanning (`exit-code: 1` on fixable `CRITICAL` CVEs), **Private Amazon ECR**, Staging deploy, Manual Approval for Production, and Slack failure alerts.
- **Monitoring & Logging:** Prometheus + Node Exporter + Postgres Exporter + Loki + Promtail + Grafana (`:3001`) with 2 auto-provisioned dashboards.

---

## How to Set Up and Run

### 1. Local Testing (Optional, $0)
```bash
docker compose --profile local up --build -d
```
- App: `http://localhost:3000`
- Prometheus: `http://localhost:9090/targets`
- Grafana: `http://localhost:3001` (`admin` / `admin123`)

### 2. AWS Infrastructure (Terraform)
1. Create an S3 bucket for remote state and update `terraform/backend.tf`.
2. Export your DB password:
   ```bash
   export TF_VAR_db_password="YourStrongPassword123"
   ```
3. Initialize, select workspace, and apply:
   ```bash
   cd terraform
   terraform init
   terraform workspace new staging   # or: terraform workspace select staging
   terraform apply -var-file=environments/staging.tfvars
   ```
4. Access the app via `alb_url` and dashboards via `grafana_url` from Terraform outputs.
5. Tear down when done testing:
   ```bash
   terraform destroy -var-file=environments/staging.tfvars
   ```

### 3. GitHub Actions Secrets (Zero Static AWS Keys)
Add these secrets in **GitHub Repo -> Settings -> Secrets and variables -> Actions**:
- `AWS_ROLE_ARN` (from `terraform output github_actions_role_arn`)
- `ECR_BACKEND_URL` (from `terraform output ecr_backend_url`)
- `ECR_FRONTEND_URL` (from `terraform output ecr_frontend_url`)
- `STAGING_EC2_ID`, `PROD_EC2_ID` (from `terraform output ec2_instance_id`)
- `SLACK_WEBHOOK_URL`
- Configure **Required reviewers** on the `production` environment for manual approval.

---

## Architecture Decisions
- **EC2 + Docker Compose over EKS:** Right-sized for a 2-service application and startup budget. Avoids EKS control-plane cost (~$72/month) and cluster operational overhead while keeping containers ready to migrate to ECS/EKS if microservices grow.
- **GitHub OIDC over IAM User Keys:** Eliminates long-lived `AWS_ACCESS_KEY_ID` / `SECRET` from GitHub Secrets using short-lived STS tokens scoped strictly to this repository.
- **Private Amazon ECR:** Stores images privately with `scan_on_push = true` and IAM-based pulls from EC2.
- **Single-Root Terraform + `.tfvars` + Workspaces:** Keeps infrastructure DRY without module boilerplate while isolating `staging` and `prod` state files in S3.
- **AWS SSM over SSH:** Uses IAM (`AmazonSSMManagedInstanceCore`) so GitHub Actions deploys without opening SSH port `22` or managing `.pem` keys.

---

## Security Considerations (Implemented)
- **Keyless CI/CD Auth:** GitHub OIDC (`AssumeRoleWithWebIdentity`) with least-privilege IAM policy for ECR + SSM.
- **Secret Management:** RDS credentials stored in **AWS Secrets Manager** and fetched at boot by EC2 via IAM; `db_password` marked `sensitive = true`.
- **Network & Data Isolation:** RDS (`storage_encrypted = true`, `publicly_accessible = false`) accepts port `5432` **only** from EC2 SG; EC2 accepts port `3000` **only** from ALB SG; SSH port `22` is closed.
- **Container & Pipeline Hardening:** Non-root containers (`node`, `nginx-unprivileged`), `npm audit --audit-level=high`, and Trivy failing builds on fixable `CRITICAL` CVEs.

### Production Hardening Roadmap (Next Steps for Scale)
- **HTTPS / TLS on ALB:** Attach an AWS ACM certificate on port `443` and redirect HTTP `80 -> 443`.
- **Private Subnet for EC2:** Move EC2 into a private subnet behind a NAT Gateway (omitted here to save ~$32/month).
- **Grafana Access Control:** Restrict port `3001` to a corporate VPN CIDR or route behind ALB + SSO instead of `0.0.0.0/0`.
- **RDS Deletion Protection:** Enable `deletion_protection = true` for `prod` environments.

---

## Cost Optimization Measures
- **No NAT Gateway (saves ~$32/month):** EC2 runs in a public subnet with strict ALB-only ingress.
- **Right-Sized Instances:** `t3.small` (with 2 GB swap) for EC2 and `db.t3.micro` for RDS in staging, scaled via `environments/prod.tfvars`.
- **Ephemeral Environments:** Full IaC + `user_data.sh` allows `terraform destroy` between sessions and 5-minute recreation.

---

## Backup Strategy
- **RDS Automated Backups:** Enabled with `backup_retention_period = 7` (7-day point-in-time recovery) in `terraform/rds.tf`.
- **Infrastructure & Dashboards as Code:** All Terraform, app, and Grafana dashboard JSONs are versioned in Git.

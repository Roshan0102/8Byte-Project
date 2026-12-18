# CloudCart — End-to-End AWS DevOps Assessment (8byte)

A production-ready, cost-optimized deployment of a containerized web application (React + Nginx frontend, Node.js/Express backend) backed by AWS RDS PostgreSQL, automated with Terraform, GitHub Actions, and Prometheus/Loki/Grafana observability.

---

## Architecture Overview

- **Networking:** Custom VPC (`10.0.0.0/16`) with 2 Public Subnets (ALB + EC2) and 2 Private Subnets (RDS PostgreSQL).
- **Load Balancing & Compute:** Application Load Balancer (ALB) on port `80` forwarding to an Ubuntu 22.04 EC2 instance (`t3.small`) running Docker Compose (`frontend:3000`, `backend:5002`, and monitoring stack).
- **Database:** AWS RDS PostgreSQL 16 (`db.t3.micro`) in private subnets (`publicly_accessible = false`) with 7-day automated backups.
- **CI/CD:** GitHub Actions pipeline with PR unit/integration tests, `npm audit`, Docker Hub build & push, Trivy container scanning, Staging deploy, Manual Approval for Production, and Slack failure alerts.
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
   export TF_VAR_db_password="YourStrongPassword123!"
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

### 3. GitHub Actions Secrets
Add these secrets in **GitHub Repo -> Settings -> Secrets and variables -> Actions**:
- `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`
- `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`
- `STAGING_EC2_ID`, `PROD_EC2_ID` (from `terraform output ec2_instance_id`)
- `SLACK_WEBHOOK_URL`
- Configure **Required reviewers** on the `production` environment for manual approval.

---

## Architecture Decisions
- **EC2 + Docker Compose over EKS:** Right-sized for a 2-service application and startup budget. Avoids EKS control-plane cost (~$72/month) and cluster operational overhead while keeping containers ready to migrate to ECS/EKS if microservices grow.
- **Single-Root Terraform + `.tfvars` + Workspaces:** Keeps infrastructure DRY without module boilerplate while isolating `staging` and `prod` state files in S3.
- **AWS SSM over SSH:** Uses IAM (`AmazonSSMManagedInstanceCore`) so GitHub Actions deploys without opening SSH port `22` or managing `.pem` keys.
- **Auto-Provisioned Stack:** `user_data.sh`, `init.js` (auto DB schema/seed), and Grafana provisioning files ensure zero manual setup after `terraform apply`.

---

## Security Considerations
- **Network Isolation:** RDS sits in private subnets (`publicly_accessible = false`) and accepts port `5432` **only** from the EC2 Security Group. EC2 accepts port `3000` **only** from the ALB Security Group.
- **No SSH Port Exposed:** Port `22` is closed; access is via AWS SSM.
- **Container Hardening:** Backend runs as non-root `node` user; frontend runs `nginx-unprivileged`.
- **Pipeline Scanning:** `npm audit` and **Trivy** scan dependencies and container images for `HIGH`/`CRITICAL` CVEs.
- **Secret Management:** `db_password` is marked `sensitive = true` in Terraform, `.env` is excluded from Git, and CI/CD credentials are stored in GitHub Encrypted Secrets.

---

## Cost Optimization Measures
- **No NAT Gateway (saves ~$32/month):** EC2 runs in a public subnet with strict ALB-only ingress so it can pull Docker images directly without a NAT Gateway.
- **Right-Sized Instances:** `t3.small` (with 2 GB swap) for EC2 and `db.t3.micro` for RDS in staging, scaled via `environments/prod.tfvars`.
- **Ephemeral Environments:** Full IaC + `user_data.sh` allows `terraform destroy` between sessions and 5-minute recreation.

---

## Backup Strategy
- **RDS Automated Backups:** Enabled with `backup_retention_period = 7` (7-day point-in-time recovery) in `terraform/rds.tf`.
- **Infrastructure & Dashboards as Code:** All Terraform, app, and Grafana dashboard JSONs are versioned in Git.



# Approach and Challenges

## Approach

1. Reused the CloudCart product service and React frontend so I could focus on the DevOps parts. Added `/health`, `/ready`, `/metrics` endpoints and simple unit/integration tests (`node --test` and `supertest`) to the backend.
2. Wrote the Terraform code to create the VPC, security groups, ALB, RDS PostgreSQL, Secrets Manager, private ECR, GitHub OIDC role, and EC2 with `user_data.sh`. Used S3 remote state with workspaces to separate staging and prod.
3. Set up Prometheus, Node Exporter, Postgres Exporter, Loki, Promtail, and Grafana in `docker-compose.yml`, with Grafana datasources and 2 dashboards auto-loaded from files.
4. Built the GitHub Actions workflow in `.github/workflows/ci-cd.yml` for PR tests and npm audit, OIDC login, Trivy scan, ECR push, staging deploy via SSM, manual approval for prod, and Slack failure alerts.

## Challenges and fixes

### Database SSL between local and RDS
Local Postgres runs without SSL, but AWS RDS enforces SSL. I added `DB_SSL` in `app/backend/src/db/index.js` and `DB_SSLMODE` in `docker-compose.yml` so EC2 connects with SSL (`true` / `require`).

### Dependency issues caught by npm audit
The first PR failed `npm audit --audit-level=high` because of transitive vulnerabilities in `body-parser`, `brace-expansion`, and `proxy-addr`. I ran `npm audit fix`, re-ran `npm test` to confirm tests passed, and pushed the updated `package-lock.json`.

### Avoiding static AWS and Docker Hub keys
Initially the pipeline used IAM access keys and Docker Hub tokens in GitHub Secrets. I switched to GitHub OIDC (`aws_iam_openid_connect_provider` + scoped IAM role), private Amazon ECR, and AWS Secrets Manager for the RDS password.

### OIDC AssumeRoleWithWebIdentity error
Even with the right role ARN, GitHub Actions failed with `Not authorized to perform sts:AssumeRoleWithWebIdentity`. Checking AWS CloudTrail showed GitHub was sending numeric IDs in the `sub` claim (`repo:Roshan0102@141934096/8Byte-Project@1500472706:ref:refs/heads/main`). I updated the IAM role trust policy in `terraform/oidc_ecr.tf` to allow both the regular and numeric ID formats.

### Trivy failing on base image CVEs
With `exit-code: 1`, Trivy flagged `CRITICAL` CVEs in `cross-spawn` and `tar` bundled inside global `npm` in `node:20-alpine`, and `brotli-libs` in the frontend Alpine image. I removed `npm`/`yarn` from the final backend stage (only `node` is needed at runtime) and ran `apk upgrade --no-cache` in the frontend Dockerfile, then switched back to non-root user `101`.

### Destroying and recreating without manual setup
Since I ran `terraform destroy` between sessions, I put Docker setup, Secrets Manager fetch, and `.env` creation inside `user_data.sh`, added auto table creation and seed data in `app/backend/src/db/init.js`, and provisioned Grafana dashboards from Git so everything comes up ready after `terraform apply`.

# Approach, Challenges & Resolutions

## Approach
1. **Application Simplification & Observability First:** Adapted the CloudCart product service and React frontend into a clean 2-container architecture, adding `/health`, `/ready`, `/metrics` (`prom-client`), and unit + integration tests (`node --test` + `supertest`).
2. **Local Verification Before Cloud Spend:** Used a `local` Docker Compose profile with a temporary Postgres container to verify end-to-end app behavior, Prometheus scraping, and Grafana dashboards locally for $0.
3. **Reproducible & Hardened Terraform IaC:** Built VPC, Security Groups, ALB, encrypted RDS PostgreSQL, AWS Secrets Manager, Private ECR, GitHub OIDC IAM Role, and EC2 with `user_data.sh` + S3 remote state.
4. **Zero-Key CI/CD Automation:** Configured GitHub Actions with OIDC authentication, PR test gates, `npm audit`, Trivy container scans (`exit-code: 1`), Private ECR pushes, SSM deployments, manual production approval, and Slack failure alerts.

---

## Challenges Faced & Resolutions

1. **Frontend API Routing Behind ALB (`localhost:5002` vs Relative Path)**
   - *Challenge:* The React frontend defaulted `PRODUCT_SERVICE_URL` to `http://localhost:5002`, which fails when accessed through an AWS ALB URL from a user's browser.
   - *Resolution:* Updated `AppContext.jsx` to default to an empty string (`?? ''`) so requests go to `/api/products`, and added a `proxy_pass http://backend:5002;` rule in `frontend/nginx.conf`.

2. **Database SSL Difference Between Local Postgres and AWS RDS**
   - *Challenge:* Local Postgres containers do not use SSL by default, whereas AWS RDS enforces SSL connections.
   - *Resolution:* Parameterized `DB_SSL` in `app/backend/src/db/index.js` and `DB_SSLMODE` in `docker-compose.yml` (`false`/`disable` locally, `true`/`require` via `user_data.sh` on EC2).

3. **Dependency Vulnerabilities Caught by PR Security Gate**
   - *Challenge:* Initial PR triggered `npm audit --audit-level=high` failure due to transitive vulnerabilities in `body-parser`, `brace-expansion`, and `proxy-addr`.
   - *Resolution:* Ran `npm audit fix`, verified all unit/integration tests passed, and updated `package-lock.json` before merging.

4. **Eliminating Static AWS & Docker Hub Credentials**
   - *Challenge:* Storing static `AWS_ACCESS_KEY_ID` and Docker Hub tokens in GitHub Secrets increases credential-leak risk.
   - *Resolution:* Implemented GitHub OIDC (`aws_iam_openid_connect_provider` + scoped `AssumeRoleWithWebIdentity` role), Private Amazon ECR, and AWS Secrets Manager for RDS credentials.

5. **Ephemeral `terraform destroy` / `apply` Without Manual Setup**
   - *Challenge:* Tearing down AWS resources between sessions wipes EC2 setup and RDS tables.
   - *Resolution:* Automated Docker installation, Secrets Manager retrieval, and `.env` generation in `user_data.sh`, added automatic table creation & seeding in `app/backend/src/db/init.js`, and provisioned Grafana datasources/dashboards from Git.

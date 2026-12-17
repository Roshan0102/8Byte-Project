# Approach, Challenges & Resolutions

## Approach
1. **Application Simplification & Observability First:** Adapted the CloudCart product service and React frontend into a clean 2-container architecture, adding `/health`, `/ready`, `/metrics` (`prom-client`), and unit + integration tests (`node --test` + `supertest`).
2. **Local Verification Before Cloud Spend:** Used a `local` Docker Compose profile with a temporary Postgres container to verify end-to-end app behavior, Prometheus scraping, and Grafana dashboards locally for $0.
3. **Reproducible Terraform IaC:** Built VPC, Security Groups, ALB, RDS PostgreSQL, and EC2 with `user_data.sh` + S3 remote state and workspace isolation (`staging` vs `prod`).
4. **CI/CD Automation:** Configured GitHub Actions for PR test gates, Trivy container scans, Docker Hub pushes, SSM deployments, manual production approval, and Slack failure alerts.

---

## Challenges Faced & Resolutions

1. **Frontend API Routing Behind ALB (`localhost:5002` vs Relative Path)**
   - *Challenge:* The React frontend defaulted `PRODUCT_SERVICE_URL` to `http://localhost:5002`, which fails when accessed through an AWS ALB URL from a user's browser.
   - *Resolution:* Updated `AppContext.jsx` to default to an empty string (`?? ''`) so requests go to `/api/products`, and added a `proxy_pass http://backend:5002;` rule in `frontend/nginx.conf`.

2. **Database SSL Difference Between Local Postgres and AWS RDS**
   - *Challenge:* Local Postgres containers do not use SSL by default, whereas AWS RDS enforces SSL connections.
   - *Resolution:* Parameterized `DB_SSL` in `app/backend/src/db/index.js` and `DB_SSLMODE` in `docker-compose.yml` (`false`/`disable` locally, `true`/`require` via `user_data.sh` on EC2).

3. **Ephemeral `terraform destroy` / `apply` Without Manual Setup**
   - *Challenge:* Tearing down AWS resources between sessions wipes EC2 setup and RDS tables.
   - *Resolution:* Automated Docker installation and `.env` injection in `user_data.sh`, added automatic table creation & seeding in `app/backend/src/db/init.js`, and provisioned Grafana datasources/dashboards from Git.

4. **Local Port Conflicts & Container Network Isolation**
   - *Challenge:* Localhost ports `5002` and `5432` conflicted with existing services during local testing.
   - *Resolution:* Removed host port bindings for `backend` and `postgres` in `docker-compose.yml` so they communicate strictly over the internal Docker network, improving both isolation and security.

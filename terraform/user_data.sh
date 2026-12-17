#!/bin/bash
set -e

# 1. Add 2GB swap (prevents OOM on t3.small)
fallocate -l 2G /swapfile
chmod 600 /swapfile
mkswap /swapfile
swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab

# 2. Install Docker, Docker Compose plugin, and Git
apt-get update -y
apt-get install -y docker.io docker-compose-v2 git
systemctl enable --now docker

# 3. Clone repository
git clone "${github_repo_url}" /opt/app

# 4. Write environment variables for RDS connection
cat <<EOF > /opt/app/.env
DB_HOST=${db_host}
DB_PORT=${db_port}
DB_NAME=${db_name}
DB_USER=${db_username}
DB_PASSWORD=${db_password}
DB_SSL=true
DB_SSLMODE=require
EOF

# 5. Start Application + Monitoring stack
cd /opt/app
docker compose up -d --build
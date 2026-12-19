#!/bin/bash
set -e

fallocate -l 2G /swapfile
chmod 600 /swapfile
mkswap /swapfile
swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab

apt-get update -y
apt-get install -y docker.io docker-compose-v2 git awscli jq
systemctl enable --now docker

git clone "${github_repo_url}" /opt/app

SECRET_JSON=$(aws secretsmanager get-secret-value \
  --secret-id "${db_secret_id}" \
  --region "${aws_region}" \
  --query SecretString \
  --output text)

cat <<EOF > /opt/app/.env
DB_HOST=$(echo "$SECRET_JSON" | jq -r .DB_HOST)
DB_PORT=$(echo "$SECRET_JSON" | jq -r .DB_PORT)
DB_NAME=$(echo "$SECRET_JSON" | jq -r .DB_NAME)
DB_USER=$(echo "$SECRET_JSON" | jq -r .DB_USER)
DB_PASSWORD=$(echo "$SECRET_JSON" | jq -r .DB_PASSWORD)
DB_SSL=true
DB_SSLMODE=require
BACKEND_IMAGE=${ecr_backend_url}:latest
FRONTEND_IMAGE=${ecr_frontend_url}:latest
EOF

cd /opt/app
docker compose up -d --build

# Pharmora — Production VPS Deployment Guide

## Architecture
`Internet -> Nginx (HTTPS / Let's Encrypt) -> Pharmora App Container (Express 5 + SPA) -> Private PostgreSQL 16 Container`

The PostgreSQL container is attached only to `pharmora_internal` and is **never exposed publicly**.

---

## 1. Prepare the VPS (Ubuntu 24.04 LTS)
```bash
sudo apt update && sudo apt upgrade -y
sudo adduser deploy
sudo usermod -aG sudo deploy
# Configure SSH keys for deploy user before disabling root/password login
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

## 2. Install Docker & Docker Compose
```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker deploy
# Log out and back in
```

## 3. Clone Repository & Configure Environment
```bash
git clone <YOUR_REPO_URL> /opt/pharmora
cd /opt/pharmora
cp .env.production.example .env
# Generate a 64-char hex secret:
openssl rand -hex 32
# Edit .env and set POSTGRES_PASSWORD, DATABASE_URL, SESSION_SECRET, FRONTEND_URL
nano .env
```

## 4. Configure Domain & SSL (Let's Encrypt)
1. Replace `app.yourdomain.com` in `deploy/nginx/pharmora.conf` with your actual domain.
2. Obtain initial certificate using certbot webroot or standalone:
```bash
sudo apt install -y certbot
sudo certbot certonly --standalone -d app.yourdomain.com --email admin@yourdomain.com --agree-tos --non-interactive
```

## 5. Build & Start Production Containers
```bash
docker compose -f docker-compose.prod.yml build
docker compose -f docker-compose.prod.yml up -d
```

## 6. Verify Health & Logs
```bash
curl -fsS https://app.yourdomain.com/api/health
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f app
```

## 7. Backup & Restore
```bash
chmod +x scripts/backup-db.sh scripts/restore-db.sh
# Manual backup:
./scripts/backup-db.sh
# Cron daily at 02:00 AM:
# 0 2 * * * /opt/pharmora/scripts/backup-db.sh >> /var/log/pharmora-backup.log 2>&1

# Restore:
./scripts/restore-db.sh /var/backups/pharmora/pharmora_YYYYMMDD_HHMMSS.sql.gz
```

## 8. Updating & Rolling Back
```bash
# Update
git pull origin <release-branch>
docker compose -f docker-compose.prod.yml build app
docker compose -f docker-compose.prod.yml up -d --no-deps app

# Rollback
git checkout <previous-tag-or-commit>
docker compose -f docker-compose.prod.yml up -d --build app
```

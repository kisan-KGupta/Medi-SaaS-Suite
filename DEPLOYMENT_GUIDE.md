# AushadhiOS — Hostinger VPS Deployment Guide

## Resource & GB Limits (Tuned for Hostinger KVM 1 / KVM 2)

| Component | RAM Limit | CPU Limit | Disk / Log Cap |
|---|---|---|---|
| `aushadhios-postgres` (PostgreSQL 16) | **512 MB** (`shared_buffers=128MB`) | `0.75` vCPU | `30 MB` logs max (`10m × 3`) |
| `aushadhios-app` (Express 5 + SPA) | **768 MB** (`--max-old-space-size=512`) | `1.00` vCPU | `30 MB` logs max (`10m × 3`) |
| `aushadhios-nginx` (Standalone only) | **128 MB** | `0.25` vCPU | `30 MB` logs max (`10m × 3`) |
| **Total Standalone Stack** | **1.40 GB RAM** | **2.00 vCPU** | **~90 MB logs + 2 GB backup cap** |
| **Total Shared Stack** (uses host Nginx) | **1.28 GB RAM** | **1.75 vCPU** | **~60 MB logs + 2 GB backup cap** |

---

## 1. Point DNS to Hostinger VPS
In your DNS manager for `khojinfo.com`:
- **Type:** `A`
- **Name:** `aushadhios`
- **Value:** `<YOUR_HOSTINGER_VPS_IP>`

---

## 2. Clone & Configure `.env` on Hostinger VPS
```bash
git clone <YOUR_REPO_URL> /opt/aushadhios
cd /opt/aushadhios
git checkout aushadhios-production-upgrade
cp .env.production.example .env
openssl rand -hex 32   # Use output for SESSION_SECRET
nano .env
```

---

## 3A. Option A — Shared Hostinger VPS (If `khojinfo.com` is ALREADY on this VPS)
1. Start Postgres + App (bound only to `127.0.0.1:5050`):
   ```bash
   docker compose -f docker-compose.shared.yml up -d --build
   ```
2. Install the host Nginx site config and enable HTTPS:
   ```bash
   sudo cp deploy/nginx/aushadhios.khojinfo.com.shared.conf /etc/nginx/sites-available/aushadhios.khojinfo.com
   sudo ln -s /etc/nginx/sites-available/aushadhios.khojinfo.com /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   sudo certbot --nginx -d aushadhios.khojinfo.com
   ```

## 3B. Option B — Dedicated / Fresh Hostinger VPS (Nothing else on ports 80/443)
1. Issue Let's Encrypt certificate:
   ```bash
   sudo apt update && sudo apt install -y certbot
   sudo certbot certonly --standalone -d aushadhios.khojinfo.com --email admin@khojinfo.com --agree-tos --non-interactive
   ```
2. Start full stack (Postgres + App + Nginx):
   ```bash
   docker compose -f docker-compose.prod.yml up -d --build
   ```

---

## 4. Verify Health & Schedule 2 GB-Capped Daily Backups
```bash
curl -fsS https://aushadhios.khojinfo.com/api/health
chmod +x scripts/backup-db.sh scripts/restore-db.sh
./scripts/backup-db.sh
```
Add to `crontab -e` (daily at 2:00 AM, auto-prunes at 14 days or 2 GB):
```cron
0 2 * * * /opt/aushadhios/scripts/backup-db.sh >> /var/log/aushadhios-backup.log 2>&1
```

## 5. Updating & Rolling Back
```bash
git pull origin aushadhios-production-upgrade
# Shared VPS:
docker compose -f docker-compose.shared.yml up -d --build
# OR Standalone VPS:
docker compose -f docker-compose.prod.yml up -d --build
```

# AushadhiOS — Hostinger Standalone VPS Deployment Guide

## Resource & GB Allocation (IP-First, Add Domain Later)

| Component | RAM Cap | CPU Cap | Disk / Log Cap |
|---|---|---|---|
| `aushadhios-postgres` (PostgreSQL 16) | **1.00 GB** (`shared_buffers=256MB`, `max_connections=100`) | `1.00` vCPU | `30 MB` logs max (`10m × 3`) |
| `aushadhios-app` (Express 5 + SPA) | **1.50 GB** (`--max-old-space-size=1024`) | `1.50` vCPU | `30 MB` logs max (`10m × 3`) |
| `aushadhios-nginx` (Reverse Proxy) | **256 MB** | `0.50` vCPU | `30 MB` logs max (`10m × 3`) |
| **Total Stack** | **2.75 GB RAM** | **3.00 vCPU** | **~90 MB logs + 5 GB backup cap** |

---

## Step 1: Deploy Immediately on Your VPS IP (No Domain Needed)
```bash
git clone https://github.com/kisan-KGupta/Medi-SaaS-Suite.git /opt/aushadhios
cd /opt/aushadhios
git checkout aushadhios-production-upgrade
cp .env.production.example .env
openssl rand -hex 32   # Copy this for SESSION_SECRET
nano .env              # Set POSTGRES_PASSWORD, SESSION_SECRET, and FRONTEND_URL=http://<YOUR_VPS_IP>

docker compose -f docker-compose.prod.yml up -d --build
```
Verify it is live on your VPS IP:
```bash
curl -fsS http://127.0.0.1/api/health
```
Open `http://<YOUR_VPS_IP>` in your browser!

---

## Step 2: Schedule Daily Backups (5 GB Cap)
```bash
chmod +x scripts/backup-db.sh scripts/restore-db.sh
./scripts/backup-db.sh
# Add to crontab -e (daily at 2:00 AM):
# 0 2 * * * /opt/aushadhios/scripts/backup-db.sh >> /var/log/aushadhios-backup.log 2>&1
```

---

## Step 3: Add Domain & HTTPS Later (`aushadhios.khojinfo.com`)
When you are ready to connect your domain:
1. Point an `A` record for `aushadhios.khojinfo.com` to `<YOUR_VPS_IP>`.
2. Update `FRONTEND_URL=https://aushadhios.khojinfo.com` in `/opt/aushadhios/.env`.
3. Stop Nginx briefly, issue SSL, switch to `aushadhios-ssl.conf`, and mount `/etc/letsencrypt` + port `443:443` in `docker-compose.prod.yml`:
   ```bash
   docker compose -f docker-compose.prod.yml stop nginx
   sudo apt update && sudo apt install -y certbot
   sudo certbot certonly --standalone -d aushadhios.khojinfo.com --email admin@khojinfo.com --agree-tos --non-interactive
   cp deploy/nginx/aushadhios-ssl.conf deploy/nginx/aushadhios.conf
   docker compose -f docker-compose.prod.yml up -d --force-recreate
   ```

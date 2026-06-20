# Deployment Guide

## 1. Prerequisites

- Docker & Docker Compose v2
- A domain name (for production) with DNS pointed to your server
- (Optional) SSL termination via a reverse proxy like Nginx or Caddy
- A LINE Developers account (for LINE Bot notifications)
- A PromptPay-enabled bank account or merchant ID (mobile number, citizen ID, or e-Wallet ID)

## 2. Environment Configuration

Copy the root environment file and fill in production values:

```bash
cp .env.example .env
```

Key variables to change for production:

```env
JWT_SECRET=<generate a 32+ char random string>
JWT_REFRESH_SECRET=<generate a different 32+ char random string>
MYSQL_ROOT_PASSWORD=<strong password>
MYSQL_PASSWORD=<strong password>
FRONTEND_URL=https://yourdomain.com
NEXT_PUBLIC_API_URL=https://api.yourdomain.com/api
NEXT_PUBLIC_SOCKET_URL=https://api.yourdomain.com
PROMPTPAY_ID=<your PromptPay mobile/citizen ID>
PROMPTPAY_TYPE=mobile
LINE_CHANNEL_ACCESS_TOKEN=<from LINE Developers Console>
LINE_CHANNEL_SECRET=<from LINE Developers Console>
LINE_NOTIFY_GROUP_ID=<the LINE group/user ID to notify>
```

Generate strong secrets:
```bash
openssl rand -base64 48
```

## 3. Build & Launch

```bash
docker compose up -d --build
```

This will:
1. Start MySQL 8 and wait for it to become healthy
2. Build and start the backend (runs `prisma migrate deploy` + `prisma db seed` automatically on container start)
3. Build and start the Next.js frontend in standalone mode

Check status:
```bash
docker compose ps
docker compose logs -f backend
```

## 4. Reverse Proxy & SSL (recommended for production)

Example Nginx config fronting both services with SSL via Let's Encrypt/Certbot:

```nginx
# Frontend
server {
    listen 443 ssl http2;
    server_name yourdomain.com;
    ssl_certificate     /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}

# Backend API + Socket.IO
server {
    listen 443 ssl http2;
    server_name api.yourdomain.com;
    ssl_certificate     /etc/letsencrypt/live/api.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.yourdomain.com/privkey.pem;

    location / {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

> Socket.IO requires the `Upgrade`/`Connection` headers above to support WebSocket connections through the proxy.

## 5. Database Migrations Going Forward

When you change `backend/prisma/schema.prisma`:

```bash
cd backend
npx prisma migrate dev --name your_migration_name   # locally, to create migration files
git add prisma/migrations
git commit -m "db: add your migration"
```

In production, migrations apply automatically on container restart via the `prisma migrate deploy` step in `docker-compose.yml`'s backend command. You can also run it manually:

```bash
docker compose exec backend npx prisma migrate deploy
```

## 6. Generating Table QR Codes

1. Log in as OWNER/ADMIN
2. Go to **Tables** → create your physical tables (e.g. T01, T02 …)
3. QR codes are generated automatically and point to `https://yourdomain.com/table/{tableNumber}`
4. Click **QR Code** on any table card to preview/download a printable PNG
5. Use **Regenerate All QR** if you change your frontend domain

## 7. LINE Bot Setup

1. Create a Messaging API channel at https://developers.line.biz/console/
2. Copy the **Channel access token** and **Channel secret** into `.env`
3. Add your restaurant's LINE group/user ID as `LINE_NOTIFY_GROUP_ID` (invite the bot to a group, then retrieve the group ID from a webhook log, or use a personal user ID for direct messages)
4. Set the webhook URL in the LINE console to:
   `https://api.yourdomain.com/api/payments/line/webhook`
5. Restart the backend container after updating `.env`:
   ```bash
   docker compose up -d backend
   ```

## 8. Backups

Back up the MySQL volume regularly:

```bash
docker compose exec mysql mysqldump -u root -p${MYSQL_ROOT_PASSWORD} restaurant_pos > backup_$(date +%F).sql
```

Restore:
```bash
docker compose exec -T mysql mysql -u root -p${MYSQL_ROOT_PASSWORD} restaurant_pos < backup_2026-06-19.sql
```

## 9. Scaling Notes

- The backend is stateless except for Socket.IO room membership; for multi-instance deployments behind a load balancer, add the `socket.io-redis` adapter so realtime events propagate across instances.
- MySQL should be moved to a managed service (RDS, Cloud SQL, PlanetScale) for production scale.
- Uploaded images are stored on the backend container's volume; for multi-instance deployments, move to S3-compatible object storage and update `upload.controller.ts` accordingly.

## 10. Health Checks

- Backend: `GET /health` → `{ status: "ok" }`
- Use this endpoint for your load balancer / orchestrator health checks.

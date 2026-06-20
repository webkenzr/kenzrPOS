# 🍽️ Restaurant POS & QR Ordering System

A complete, production-ready Restaurant Point of Sale and QR Code Ordering system built with modern web technologies.

## ✨ Features

- **QR Code Ordering** — Customers scan a per-table QR code and order with no login required
- **Realtime Shared Cart** — Multiple guests at the same table see the same cart update live via Socket.IO
- **Kitchen Display System (KDS)** — Large-card kitchen screen with live timers, sound alerts, and status flow (NEW → ACCEPTED → COOKING → READY → SERVED)
- **Admin Panel** — Role-based dashboard (OWNER / ADMIN / CASHIER / KITCHEN) for menu, table, order, staff, and payment management
- **Table Management** — Live table status (AVAILABLE / OCCUPIED / RESERVED / CLEANING) with QR code generation & download
- **PromptPay QR Payments** — Generates dynamic Thai PromptPay QR codes for any order total
- **LINE Bot Notifications** — New order, payment received, kitchen status change, and daily summary pushed to LINE
- **Full Order Lifecycle** — Multi-round ordering, item-level edits/cancellation, order notes, order history

## 🏗️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15 (App Router), TailwindCSS, Shadcn/UI, Zustand, Zod |
| Backend | Node.js, Express, Socket.IO |
| Database | MySQL 8 via Prisma ORM |
| Auth | JWT (access + refresh tokens), bcrypt |
| Deployment | Docker + Docker Compose |

## 📁 Project Structure

```
restaurant-pos/
├── frontend/              # Next.js 15 app
│   ├── src/
│   │   ├── app/            # App Router pages (admin, kitchen, table)
│   │   ├── components/     # UI + feature components
│   │   ├── lib/             # API client, socket client, utils
│   │   └── store/           # Zustand stores
│   └── Dockerfile
├── backend/                # Express API
│   ├── src/
│   │   ├── controllers/    # Business logic
│   │   ├── routes/          # Express routers
│   │   ├── middleware/      # Auth, validation, audit
│   │   ├── config/          # DB + Socket.IO setup
│   │   └── utils/           # JWT, schemas, response helpers
│   ├── prisma/              # Prisma schema + seed
│   └── Dockerfile
├── prisma/                 # Canonical schema reference
├── docker/                 # MySQL init scripts
├── docs/                   # Deployment guide
└── docker-compose.yml
```

## ☁️ Deploy to the Internet (Vercel + Render)

Want a live URL instead of just running locally? See **[docs/DEPLOY_VERCEL_RENDER.md](docs/DEPLOY_VERCEL_RENDER.md)** for a full step-by-step guide: push to GitHub → MySQL on Render → backend on Render → frontend on Vercel.

## 🚀 Quick Start (Docker)

```bash
cp .env.example .env
# Edit .env and set strong JWT secrets

docker compose up -d --build
```

- Frontend: http://localhost:3000
- Backend API: http://localhost:5000/api
- Admin Login: http://localhost:3000/admin/login
- Kitchen Display: http://localhost:3000/kitchen
- Sample table order page: http://localhost:3000/table/T01

### Demo accounts (seeded automatically)

| Role | Email | Password |
|---|---|---|
| Owner | owner@restaurant.com | owner123 |
| Admin | admin@restaurant.com | admin123 |
| Cashier | cashier@restaurant.com | cashier123 |
| Kitchen | kitchen@restaurant.com | kitchen123 |

## 🧑‍💻 Local Development (without Docker)

### Prerequisites
- Node.js 20+
- MySQL 8 running locally

### Backend
```bash
cd backend
cp .env.example .env   # set DATABASE_URL to your local MySQL
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev             # starts on :5000
```

### Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev              # starts on :3000
```

## 🔌 Realtime Channels (Socket.IO namespaces)

| Namespace | Auth | Purpose |
|---|---|---|
| `/table` | none | Shared cart sync, order status pushes to customers |
| `/kitchen` | JWT | New order + ticket status updates for KDS |
| `/admin` | JWT | Dashboard, order, table, payment live updates |

## 💳 PromptPay

The backend generates an EMV-compliant PromptPay QR payload (mobile number, citizen ID, or e-Wallet ID) with a dynamic amount per order, rendered as a QR image with the `qrcode` package.

## 📲 LINE Bot

Set `LINE_CHANNEL_ACCESS_TOKEN`, `LINE_CHANNEL_SECRET`, and `LINE_NOTIFY_GROUP_ID` to enable push notifications for new orders, payment completion, kitchen status changes, and daily summaries. Webhook endpoint: `POST /api/payments/line/webhook`.

## 📄 License

Proprietary — built for production restaurant deployment.

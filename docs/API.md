# API Reference

Base URL: `http://localhost:5000/api`

All authenticated routes require header: `Authorization: Bearer <accessToken>`

## Auth

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/auth/login` | – | Login, returns `{ accessToken, refreshToken, user }` |
| POST | `/auth/refresh` | – | Exchange refresh token for new tokens |
| GET | `/auth/profile` | ✓ | Get current user profile |
| PUT | `/auth/profile` | ✓ | Update name/phone |
| PUT | `/auth/change-password` | ✓ | Change password |
| GET | `/auth/users` | OWNER/ADMIN | List staff |
| POST | `/auth/users` | OWNER/ADMIN | Create staff account |
| PUT | `/auth/users/:id` | OWNER/ADMIN | Update staff |
| DELETE | `/auth/users/:id` | OWNER | Soft-delete staff |

## Categories

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/categories` | – | List categories (`?isActive=true`) |
| GET | `/categories/:id` | – | Get category with menu items |
| POST | `/categories` | OWNER/ADMIN | Create category |
| PUT | `/categories/:id` | OWNER/ADMIN | Update category |
| DELETE | `/categories/:id` | OWNER/ADMIN | Soft-delete (blocked if it has menu items) |

## Menus

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/menus` | – | List + search + paginate (`?search=&categoryId=&isAvailable=&page=&limit=`) |
| GET | `/menus/:id` | – | Get one menu item |
| POST | `/menus` | OWNER/ADMIN | Create menu item |
| PUT | `/menus/:id` | OWNER/ADMIN | Update menu item |
| PATCH | `/menus/:id/availability` | OWNER/ADMIN/KITCHEN | Toggle availability |
| PATCH | `/menus/:id/image` | OWNER/ADMIN | Set image path |
| DELETE | `/menus/:id` | OWNER/ADMIN | Soft-delete |

## Tables

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/tables/number/:tableNumber` | – | Public lookup by table number (QR landing) |
| GET | `/tables` | ✓ | List all tables |
| GET | `/tables/:id` | ✓ | Get table with cart + active orders |
| POST | `/tables` | OWNER/ADMIN | Create table (auto-generates QR) |
| PUT | `/tables/:id` | OWNER/ADMIN | Update table info |
| PATCH | `/tables/:id/status` | OWNER/ADMIN/CASHIER | Change status |
| POST | `/tables/:id/qr` | OWNER/ADMIN | Regenerate single QR |
| POST | `/tables/qr/regenerate-all` | OWNER/ADMIN | Regenerate all QR codes |
| DELETE | `/tables/:id` | OWNER/ADMIN | Soft-delete (blocked with active orders) |

## Cart (public, no auth — tied to table session)

| Method | Path | Description |
|---|---|---|
| GET | `/cart/:tableNumber` | Get shared cart |
| POST | `/cart/:tableNumber/items` | Add item `{ menuId, quantity, notes?, addedBy? }` |
| PUT | `/cart/:tableNumber/items/:itemId` | Update quantity/notes (qty 0 = remove) |
| DELETE | `/cart/:tableNumber/items/:itemId` | Remove item |
| DELETE | `/cart/:tableNumber` | Clear cart |

All cart mutations broadcast `cart:updated` over the `/table` Socket.IO namespace to room `table:{tableNumber}`.

## Orders

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/orders/table/:tableNumber` | – | Public: get active orders for a table |
| POST | `/orders/table/:tableNumber/checkout` | – | Public: convert cart → order |
| GET | `/orders` | ✓ | List orders (`?status=&tableId=&startDate=&endDate=`) |
| GET | `/orders/history` | ✓ | Paginated order history |
| GET | `/orders/:id` | ✓ | Get single order |
| POST | `/orders` | ✓ | Create order directly (staff-side) |
| PATCH | `/orders/:id/status` | ✓ | Update order status |
| POST | `/orders/:id/items` | ✓ | Add item to existing order |
| PUT | `/orders/:id/items/:itemId` | ✓ | Update item qty/notes |
| DELETE | `/orders/:id/items/:itemId` | ✓ | Cancel single item |

## Kitchen (KDS)

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/kitchen` | ✓ | List active tickets (`?status=`) with elapsed-time info |
| GET | `/kitchen/stats` | ✓ | Counts per status |
| GET | `/kitchen/:id` | ✓ | Get one ticket |
| PATCH | `/kitchen/:id/status` | OWNER/ADMIN/KITCHEN | Update ticket status, syncs order status |

## Payments

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/payments/promptpay/generate` | – | Generate a standalone PromptPay QR for any amount |
| GET | `/payments` | OWNER/ADMIN/CASHIER | List payments |
| GET | `/payments/:id` | OWNER/ADMIN/CASHIER | Get payment |
| POST | `/payments` | OWNER/ADMIN/CASHIER | Create payment for an order (CASH/PROMPTPAY/CARD/EWALLET) |
| PATCH | `/payments/:id/confirm` | OWNER/ADMIN/CASHIER | Confirm payment received |
| PATCH | `/payments/:id/refund` | OWNER/ADMIN | Refund a completed payment |
| POST | `/payments/line/webhook` | – | LINE Messaging API webhook receiver |

## Dashboard

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/dashboard/stats` | OWNER/ADMIN/CASHIER | Sales today/month, active tables, open orders |
| GET | `/dashboard/popular-menus` | OWNER/ADMIN/CASHIER | Top-selling items (`?limit=&days=`) |
| GET | `/dashboard/sales-chart` | OWNER/ADMIN/CASHIER | Time series (`?period=week\|month\|year`) |
| GET | `/dashboard/table-status` | OWNER/ADMIN/CASHIER | Live table grid |
| GET | `/dashboard/daily-summary` | OWNER/ADMIN/CASHIER | End-of-day report (`?date=`) |

## Upload

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/upload/menu` | OWNER/ADMIN | multipart `image` field → resized WebP + thumbnail |
| POST | `/upload/category` | OWNER/ADMIN | multipart `image` field |
| POST | `/upload/avatar` | ✓ | multipart `image` field |

## Socket.IO Events Summary

### `/table` namespace (public)
- Client emits `table:join` `{ tableNumber }`
- Server emits `cart:sync`, `cart:updated`, `cart:cleared`, `order:created`, `order:updated`, `order:status-changed`, `payment:confirmed`

### `/kitchen` namespace (JWT auth)
- Server emits `order:new`, `order:item-added`, `ticket:updated`

### `/admin` namespace (JWT auth)
- Server emits `order:new`, `order:updated`, `ticket:updated`, `payment:completed`, `table:status-changed`

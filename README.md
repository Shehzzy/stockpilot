# StockPilot: MERN Inventory and Point-of-Sale SaaS

A complete back-office app for a retail store. It covers:
- a product catalogue with stock levels and reorder alerts
- a fast point-of-sale screen with barcode-scanner support
- printable receipts
- a full stock ledger
- supplier management
- profit reporting with CSV export
- role-based team accounts

**Stack:** MongoDB · Express 5 · React 19 · Node.js · Mongoose · React Router 7 · Tailwind CSS v4 · Recharts · Zod · JWT (httpOnly cookies)

## Features

**Point of sale** (`/pos`, staff and admin)
- Search by name, or scan a SKU or barcode and press Enter. USB barcode scanners work as keyboards, so they work here too.
- The cart limits quantities to the stock on hand.
- Discount, sales tax and payment method (cash, card or bank), with change calculated for cash
- Completing a sale updates stock right away and opens a printable receipt.

**Inventory**
- Products have a SKU, barcode, category, unit, cost and sale price, margin, reorder level and supplier.
- Filter by category, supplier and stock level (low, out, needs reorder), and sort. Filters live in the URL.
- Stock is never edited by hand. It changes only through recorded movements:
  - receive from a supplier (which also updates the cost price)
  - customer return
  - admin adjustment, which requires a reason
- Product page: stock history, units sold in the last 30 days and a suggested reorder quantity
- Stock ledger (`/movements`): every change, with type, balance after, reference, note and who made it

**Sales**
- Sales history with search, date range, payment and status filters. Staff see only their own sales.
- Receipt page laid out for printing
- Admins can void a sale with a reason. This returns the items to stock and excludes the sale from reports.

**Admin**
- Reports:
  - revenue, gross profit, margin and average sale
  - daily revenue and profit chart
  - top products, sales by category and payment split
  - inventory value at cost and at retail
- CSV export of sales (for any date range) and of inventory, ready for Excel or Google Sheets
- Suppliers: contacts, notes, product count, stock value and items to reorder
- Team: create staff accounts, change roles, reset passwords, disable access, and see each person's sales today. There is no public sign-up.

## Engineering highlights

- **No overselling:** each line of a sale reserves stock with a conditional atomic update (`stock >= qty`). If any line fails, the lines already reserved are rolled back. Two cashiers selling the last unit at the same time can't both succeed.
- **Server-side pricing:** the POS only sends product IDs and quantities. Prices, cost, discount, tax and profit are computed on the server by a pure, tested function (`server/src/lib/inventory.js`).
- **Immutable records:**
  - sale lines snapshot name, SKU, price and cost, so later price changes don't rewrite history
  - invoice numbers come from an atomic counter and never repeat
  - voiding is guarded by an atomic status change, so a sale can't be voided (and restocked) twice
- **Auditable stock:** an append-only ledger records every movement, with the balance after it.
- **Safe CSV export:** values are properly quoted, and cells starting with `= + - @` are neutralised to prevent CSV/formula injection.
- **Role-based access:**
  - staff can sell, receive stock and see their own sales
  - only admins see cost and profit, adjust stock, void sales, manage products and suppliers, and view reports
- **Security:** bcrypt, JWT in httpOnly SameSite cookies, rate-limited login, Helmet, Zod validation on every write, and escaped regex search.
- **Unit tests** for invoice maths, rounding, stock status, movement direction, date ranges and CSV escaping (`npm test`).

## Getting started

Requirements: **Node.js 20.19+** and **MongoDB 6+** (local, or a free MongoDB Atlas cluster).

```bash
npm run install:all                      # installs root, server and client
cp server/.env.example server/.env       # then edit MONGO_URI / JWT_SECRET
npm run seed                             # demo store: products, suppliers, ~6 weeks of sales
npm run dev                              # API on :5000, web app on :5173
```

Open http://localhost:5173.

### Demo accounts (created by the seed)

| Role  | Email                 | Password    |
| ----- | --------------------- | ----------- |
| Admin | admin@stockpilot.dev  | Admin@12345 |
| Staff | staff@stockpilot.dev  | Staff@1234  |

The seed is deterministic, so you always get the same demo data. It includes:
- 24 products across 5 categories, and 5 suppliers
- about 6 weeks of sales with a consistent stock ledger
- a few low-stock and out-of-stock items
- a voided sale and a manual adjustment

All businesses, people and figures are fictional.

### Settings (`server/.env`)

| Variable | Default | Purpose |
| -------- | ------- | ------- |
| `TAX_RATE` | `0.05` | Sales tax applied at the POS (demo value; set it for your business) |
| `STORE_NAME` | `StockPilot Demo Store` | Shown on receipts |
| `STORE_TZ` | `Asia/Karachi` | Time zone for "today" and daily report buckets |

### Production build

```bash
npm run build      # builds the React app into client/dist
npm start          # Express serves the API and the built app on :5000
```

## API

| Method | Endpoint | Access | Description |
| ------ | -------- | ------ | ----------- |
| POST | `/api/auth/login` · `/logout` | Public | Sign in / out (cookie) |
| GET / PATCH | `/api/auth/me` | Signed in | Current user / update profile or password |
| GET | `/api/settings` | Public | Store name and tax rate |
| GET | `/api/products` | Signed in | List with filters, sort and pagination |
| GET | `/api/products/meta` | Signed in | Categories and suppliers |
| GET | `/api/products/pos?q=` | Signed in | Fast POS search |
| GET | `/api/products/:id` | Signed in | Product, stock history and 30-day sales |
| POST | `/api/products/:id/stock` | Staff / Admin | Receive, return or adjust (adjust: admin only) |
| POST · PUT | `/api/products` · `/:id` | Admin | Create / update a product |
| PATCH | `/api/products/:id/archive` | Admin | Archive or restore |
| GET | `/api/products/movements` | Signed in | Stock ledger |
| GET | `/api/products/export.csv` | Admin | Inventory CSV |
| POST | `/api/sales` | Staff / Admin | Create a sale (atomic stock reservation) |
| GET | `/api/sales` · `/:id` | Staff (own) / Admin | Sales history / receipt |
| PATCH | `/api/sales/:id/void` | Admin | Void and restock |
| GET · POST · PUT | `/api/suppliers` | Read: all · Write: admin | Suppliers |
| PATCH | `/api/suppliers/:id/toggle` | Admin | Activate or deactivate |
| GET | `/api/reports/dashboard` | Signed in | Today, 14-day trend, reorder list |
| GET | `/api/reports/summary?from=&to=` | Admin | Full sales and inventory report |
| GET | `/api/reports/sales.csv?from=&to=` | Admin | Sales CSV |
| GET · POST · PATCH | `/api/users` | Admin | Team accounts |

## Project structure

```
stockpilot/
├── server/src/
│   ├── lib/inventory.js   invoice maths, CSV, date ranges (pure, tested)
│   ├── services/stock.js  atomic stock changes + ledger entries
│   ├── models/            User, Product, Supplier, Sale, StockMovement, Counter
│   ├── controllers/       products, sales, suppliers, reports, users, auth
│   ├── routes/ middleware/ config/ seed/
├── server/tests/
└── client/src/
    ├── pages/             Dashboard, Pos, Sales, SaleInvoice, Products, ProductDetail,
    │                      Suppliers, Movements, admin/Reports, admin/Users
    └── components/        ui kit, layout, inventory/ProductForm + StockForm
```

# StockPilot

Inventory and point-of-sale for a retail shop. Staff ring up sales (barcode scanners work too) and print receipts. Admins manage products and suppliers, see every stock change in one ledger, and export profit reports to CSV.

Stock only changes through recorded sales, deliveries and adjustments, so the numbers always add up.

Built with MongoDB, Express, React and Node.js, plus Tailwind CSS, Recharts and Zod.

## Run it

```bash
npm run install:all
cp server/.env.example server/.env   # add your MONGO_URI and JWT_SECRET
npm run seed
npm run dev                          # http://localhost:5173
```

The tax rate, store name and time zone are set in `server/.env`.

## Demo logins

- Admin: admin@stockpilot.dev / Admin@12345
- Staff: staff@stockpilot.dev / Staff@1234

All products, suppliers and sales are demo data.

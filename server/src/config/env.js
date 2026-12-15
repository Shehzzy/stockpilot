import 'dotenv/config';

// Day boundaries for reports follow the store's local time zone.
process.env.TZ = process.env.STORE_TZ || 'Asia/Karachi';

const isProd = process.env.NODE_ENV === 'production';

export const env = {
  isProd,
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/stockpilot',
  jwtSecret: process.env.JWT_SECRET || (isProd ? '' : 'dev-only-secret-change-me'),
  jwtExpiresDays: Number(process.env.JWT_EXPIRES_DAYS) || 7,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  taxRate: Math.min(1, Math.max(0, Number(process.env.TAX_RATE ?? 0.05) || 0)),
  storeName: process.env.STORE_NAME || 'StockPilot Demo Store',
};

if (!env.jwtSecret) {
  throw new Error('JWT_SECRET must be set in production. See server/.env.example');
}

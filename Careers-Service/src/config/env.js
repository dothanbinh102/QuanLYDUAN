import 'dotenv/config';

export const env = {
  port: Number(process.env.PORT || 5000),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'thb_careers',
    // MySQL 8 (caching_sha2_password) cần cờ này khi kết nối không TLS. Chỉ bật cho máy local.
    allowPublicKeyRetrieval: process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true',
  },
  passwordResetMinutes: Number(process.env.PASSWORD_RESET_MINUTES || 30),
  jwt: {
    secret: process.env.JWT_SECRET || 'dev_secret',
    expiresIn: '15m',
    refreshSeconds: Number(process.env.JWT_REFRESH_SECONDS || 604800),
  },
};

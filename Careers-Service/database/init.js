// Chạy schema.sql: npm run db:init
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { env } from '../src/config/env.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const sql = fs.readFileSync(path.join(dir, 'schema.sql'), 'utf8')
  .replaceAll('thb_careers', env.db.database);

const { database, ...conf } = env.db;
const conn = await mysql.createConnection({ ...conf, multipleStatements: true });
await conn.query(sql);
await conn.end();
console.log(`Đã tạo CSDL "${database}"`);

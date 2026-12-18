// Chạy các file database/migrations/*.sql theo thứ tự tên: npm run db:migrate
// Dùng cho CSDL đã có dữ liệu; CSDL mới thì chỉ cần npm run db:init (schema.sql đã gồm mọi migration).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { env } from '../src/config/env.js';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();

const { database, ...conf } = env.db;
const conn = await mysql.createConnection({ ...conf, multipleStatements: true });
try {
  for (const file of files) {
    const sql = fs.readFileSync(path.join(dir, file), 'utf8').replaceAll('thb_careers', database);
    await conn.query(sql);
    console.log(`Đã chạy ${file}`);
  }
} finally {
  await conn.end();
}

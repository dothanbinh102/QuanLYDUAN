import { createHmac } from 'node:crypto';
import { env } from '../../config/env.js';

const key = createHmac('sha256', env.jwt.secret).update('thb-auth-session-version').digest();

export function sessionVersion(passwordHash) {
  return createHmac('sha256', key).update(passwordHash).digest('base64url');
}

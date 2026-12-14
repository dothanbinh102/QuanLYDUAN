import { Router } from 'express';
import { asyncHandler as h } from '../../utils/AppError.js';
import { requireAuth } from '../../middlewares/auth.js';
import * as c from './auth.controller.js';

const r = Router();
r.post('/login', h(c.login));
r.post('/refresh', h(c.refresh));
r.post('/logout', h(c.logout));
r.post('/register-company', h(c.registerCompany));
r.get('/me', requireAuth, h(c.me));
export default r;

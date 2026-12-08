import { Router } from 'express';
import { asyncHandler as h } from '../../utils/AppError.js';
import { requireAuth, requireRole, ROLES } from '../../middlewares/auth.js';
import * as c from './student.controller.js';

const r = Router();
r.use(requireAuth, requireRole(ROLES.STUDENT));

r.get('/profile', h(c.getProfile));
r.put('/profile', h(c.updateProfile));
r.get('/posts', h(c.listPosts));
r.get('/applications', h(c.myApplications));
r.post('/applications', h(c.apply));
r.patch('/applications/:id/withdraw', h(c.withdraw));
r.patch('/applications/:id/accept', h(c.acceptOffer));
r.post('/internships/external', h(c.declareExternal));
r.post('/weekly-reports', h(c.submitWeeklyReport));
// TODO TV2: nguyện vọng GVHD, xem điểm, upload CV
export default r;

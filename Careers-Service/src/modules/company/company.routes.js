import { Router } from 'express';
import { asyncHandler as h } from '../../utils/AppError.js';
import { requireAuth, requireRole, ROLES } from '../../middlewares/auth.js';
import * as c from './company.controller.js';

const r = Router();
r.use(requireAuth);

// HR doanh nghiệp
const hr = requireRole(ROLES.COMPANY);
r.get('/profile', hr, h(c.getProfile));
r.put('/profile', hr, h(c.updateProfile));
r.get('/job-requests', hr, h(c.listJobRequests));
r.post('/job-requests', hr, h(c.createJobRequest));
r.get('/applicants', hr, h(c.listApplicants));
r.patch('/applications/:id/status', hr, h(c.updateApplicationStatus));
r.post('/applications/:id/interviews', hr, h(c.scheduleInterview));

// Mentor
const mentor = requireRole(ROLES.MENTOR);
r.get('/mentor/reports', mentor, h(c.mentorReports));
r.patch('/mentor/reports/:id/confirm', mentor, h(c.mentorConfirmReport));
// TODO TV3: phiếu đánh giá, tạo tài khoản mentor
export default r;

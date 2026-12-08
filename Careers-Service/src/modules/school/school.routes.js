import { Router } from 'express';
import { asyncHandler as h } from '../../utils/AppError.js';
import { requireAuth, requireRole, ROLES } from '../../middlewares/auth.js';
import * as c from './school.controller.js';

const r = Router();
r.use(requireAuth, requireRole(ROLES.SCHOOL));

r.get('/dashboard', h(c.dashboard));
r.get('/periods', h(c.listPeriods));
r.post('/periods', h(c.createPeriod));
r.get('/companies', h(c.listCompanies));
r.patch('/companies/:id/verify', h(c.verifyCompany));
r.get('/job-requests', h(c.listJobRequests));
r.patch('/job-requests/:id/review', h(c.reviewJobRequest));
r.get('/internships', h(c.listInternships));
r.patch('/internships/:id/confirm', h(c.confirmInternship));
r.patch('/internships/:id/lecturer', h(c.assignLecturer));
// TODO TV1: nhập SV từ Excel, chốt kết quả, xuất Excel, quản lý tài khoản
export default r;

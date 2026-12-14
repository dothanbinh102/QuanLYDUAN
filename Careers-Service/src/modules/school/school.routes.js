import { Router } from 'express';
import { asyncHandler as h } from '../../utils/AppError.js';
import { requireAuth, requireRole, ROLES } from '../../middlewares/auth.js';
import * as c from './school.controller.js';

// Mọi API Nhà trường: chưa đăng nhập 401, sai vai trò 403
const r = Router();
r.use(requireAuth, requireRole(ROLES.SCHOOL));

// FR-25
r.get('/dashboard', h(c.dashboard));
r.get('/export/:kind', h(c.exportCsv));
r.get('/audit-logs', h(c.listAuditLogs));
r.get('/settings', h(c.listSettings));
r.put('/settings', h(c.updateSettings));

// FR-02
r.get('/periods', h(c.listPeriods));
r.post('/periods', h(c.createPeriod));
r.put('/periods/:id', h(c.updatePeriod));
r.patch('/periods/:id/status', h(c.setPeriodStatus));

// FR-03
r.get('/students', h(c.listStudents));
r.post('/students/import', h(c.importStudents));

// FR-04
r.get('/companies', h(c.listCompanies));
r.patch('/companies/:id/verify', h(c.verifyCompany));

// FR-06
r.get('/job-requests', h(c.listJobRequests));
r.patch('/job-requests/:id/review', h(c.reviewJobRequest));
r.get('/posts', h(c.listPosts));
r.put('/posts/:id', h(c.updatePost));
r.patch('/posts/:id/status', h(c.setPostStatus));

// FR-13, FR-14, FR-15
r.get('/internships', h(c.listInternships));
r.patch('/internships/:id/confirm', h(c.confirmInternship));
r.patch('/internships/:id/lecturer', h(c.assignLecturer));
r.patch('/internships/:id/drop', h(c.dropInternship));
r.post('/internships/assign-batch', h(c.assignLecturerBatch));
r.get('/lecturers', h(c.listLecturers));
r.patch('/lecturers/:id/quota', h(c.setLecturerQuota));
r.get('/wishes', h(c.listWishes));
r.post('/wishes/approve', h(c.approveWishes));

// FR-24
r.get('/results', h(c.listResults));
r.post('/results/:id/finalize', h(c.finalizeResult));
r.post('/results/:id/unlock', h(c.unlockResult));

// Tài khoản (BR-20)
r.get('/accounts', h(c.listAccounts));
r.post('/accounts/lecturers', h(c.createLecturer));
r.patch('/accounts/:id/active', h(c.setAccountActive));

export default r;

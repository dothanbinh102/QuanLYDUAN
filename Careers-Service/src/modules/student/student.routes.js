import { Router, raw } from 'express';
import { asyncHandler as h } from '../../utils/AppError.js';
import { requireAuth, requireRole, ROLES } from '../../middlewares/auth.js';
import * as c from './student.controller.js';
import * as cv from './student.cv.js';

const r = Router();
r.get('/cv/download/:token', cv.downloadCv);
r.get('/applications/:id/cv-link', requireAuth, requireRole(ROLES.COMPANY), h(cv.applicationCvLink));
r.use(requireAuth, requireRole(ROLES.STUDENT));

r.get('/profile', h(c.getProfile));
r.put('/profile', h(c.updateProfile));
r.put('/profile/cv', raw({ type: 'application/pdf', limit: cv.maxCvSize }), h(cv.uploadCv));
r.get('/profile/cv-link', h(cv.ownCvLink));
r.get('/posts', h(c.listPosts));
r.get('/applications', h(c.myApplications));
r.post('/applications', h(c.apply));
r.patch('/applications/:id/withdraw', h(c.withdraw));
r.patch('/applications/:id/accept', h(c.acceptOffer));
r.patch('/applications/:id/decline', h(c.declineOffer));
r.get('/internships', h(c.getInternships));
r.post('/internships/external', h(c.declareExternal));
r.get('/lecturer-wishes', h(c.getWishes));
r.put('/lecturer-wishes', h(c.saveWishes));
r.get('/weekly-reports', h(c.getWeeklyReports));
r.post('/weekly-reports', h(c.submitWeeklyReport));
export default r;

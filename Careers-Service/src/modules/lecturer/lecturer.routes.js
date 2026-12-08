import { Router } from 'express';
import { asyncHandler as h } from '../../utils/AppError.js';
import { requireAuth, requireRole, ROLES } from '../../middlewares/auth.js';
import * as c from './lecturer.controller.js';

const r = Router();
r.use(requireAuth, requireRole(ROLES.LECTURER));
r.get('/students', h(c.myStudents));
r.get('/internships/:internshipId/reports', h(c.reportsOf));
r.patch('/reports/:id/comment', h(c.commentReport));
r.post('/internships/:internshipId/grade', h(c.gradeFinal));
export default r;

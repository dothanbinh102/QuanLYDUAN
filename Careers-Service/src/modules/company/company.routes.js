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
r.post('/profile/resubmit', hr, h(c.resubmitProfile));
r.get('/job-requests', hr, h(c.listJobRequests));
r.post('/job-requests', hr, h(c.createJobRequest));
r.put('/job-requests/:id', hr, h(c.updateJobRequest));
r.get('/applicants', hr, h(c.listApplicants));
r.patch('/applications/:id/status', hr, h(c.updateApplicationStatus));
r.post('/applications/:id/interviews', hr, h(c.scheduleInterview));
r.get('/interviews', hr, h(c.listInterviews));
r.get('/mentors', hr, h(c.listMentors));
r.post('/mentors', hr, h(c.createMentor));
r.patch('/mentors/:id/active', hr, h(c.setMentorActive));
r.get('/interns', hr, h(c.listInterns));
r.patch('/interns/:id/mentor', hr, h(c.assignMentor));
r.get('/evaluation-criteria', hr, h(c.evaluationCriteria));
r.post('/interns/:id/evaluation', hr, h(c.submitEvaluation));

// Mentor
const mentor = requireRole(ROLES.MENTOR);
r.get('/mentor/interns', mentor, h(c.mentorInterns));
r.get('/mentor/reports', mentor, h(c.mentorReports));
r.patch('/mentor/reports/:id/confirm', mentor, h(c.mentorConfirmReport));
r.patch('/mentor/reports/:id/request-revision', mentor, h(c.mentorRequestRevision));
export default r;

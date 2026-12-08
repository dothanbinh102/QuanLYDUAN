import api from './client.js';

// Gom API theo vai trò — mỗi thành viên bổ sung phần của mình
export const authApi = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  me: () => api.get('/auth/me'),
  registerCompany: (data) => api.post('/auth/register-company', data),
};

export const schoolApi = {
  dashboard: () => api.get('/school/dashboard'),
  periods: () => api.get('/school/periods'),
  createPeriod: (data) => api.post('/school/periods', data),
  companies: (status) => api.get('/school/companies', { params: { status } }),
  verifyCompany: (id, status) => api.patch(`/school/companies/${id}/verify`, { status }),
  jobRequests: () => api.get('/school/job-requests'),
  reviewJobRequest: (id, status, note) => api.patch(`/school/job-requests/${id}/review`, { status, note }),
  internships: () => api.get('/school/internships'),
};

export const studentApi = {
  profile: () => api.get('/student/profile'),
  updateProfile: (data) => api.put('/student/profile', data),
  posts: (q) => api.get('/student/posts', { params: { q } }),
  applications: () => api.get('/student/applications'),
  apply: (postId, coverLetter) => api.post('/student/applications', { postId, coverLetter }),
  withdraw: (id) => api.patch(`/student/applications/${id}/withdraw`),
  accept: (id) => api.patch(`/student/applications/${id}/accept`),
};

export const companyApi = {
  profile: () => api.get('/company/profile'),
  jobRequests: () => api.get('/company/job-requests'),
  createJobRequest: (data) => api.post('/company/job-requests', data),
  applicants: () => api.get('/company/applicants'),
  setStatus: (id, status) => api.patch(`/company/applications/${id}/status`, { status }),
  schedule: (id, data) => api.post(`/company/applications/${id}/interviews`, data),
  mentorReports: () => api.get('/company/mentor/reports'),
};

export const lecturerApi = {
  students: () => api.get('/lecturer/students'),
};

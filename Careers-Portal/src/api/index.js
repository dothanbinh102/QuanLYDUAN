import api from './client.js';

// Gom API theo vai trò — mỗi thành viên bổ sung phần của mình
export const authApi = {
  login: (email, password) => api.post('/auth/login', { email, password }, { withCredentials: true }),
  logout: () => api.post('/auth/logout', null, { withCredentials: true }),
  me: () => api.get('/auth/me'),
  requestPasswordReset: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (data) => api.post('/auth/reset-password', data, { withCredentials: true }),
  registerCompany: (data) => api.post('/auth/register-company', data),
};

// Nhà trường (Bình)
export const schoolApi = {
  dashboard: (params) => api.get('/school/dashboard', { params }),
  exportCsv: (kind, params) => api.get(`/school/export/${kind}`, { params, responseType: 'blob' }),
  auditLogs: (params) => api.get('/school/audit-logs', { params }),
  settings: () => api.get('/school/settings'),
  saveSettings: (values) => api.put('/school/settings', values),
  // FR-02
  periods: () => api.get('/school/periods'),
  createPeriod: (data) => api.post('/school/periods', data),
  updatePeriod: (id, data) => api.put(`/school/periods/${id}`, data),
  setPeriodStatus: (id, status) => api.patch(`/school/periods/${id}/status`, { status }),
  // FR-03
  students: (params) => api.get('/school/students', { params }),
  // Nhận cả 400 để lấy danh sách lỗi từng dòng ({ message, errors })
  importStudents: (periodId, rows) => api.post('/school/students/import', { periodId, rows },
    { validateStatus: (s) => s < 300 || s === 400 }),
  // FR-04
  companies: (status) => api.get('/school/companies', { params: { status } }),
  verifyCompany: (id, action, reason) => api.patch(`/school/companies/${id}/verify`, { action, reason }),
  // FR-06
  jobRequests: (status) => api.get('/school/job-requests', { params: { status } }),
  reviewJobRequest: (id, action, note) => api.patch(`/school/job-requests/${id}/review`, { action, note }),
  posts: (status) => api.get('/school/posts', { params: { status } }),
  updatePost: (id, data) => api.put(`/school/posts/${id}`, data),
  setPostStatus: (id, action) => api.patch(`/school/posts/${id}/status`, { action }),
  // FR-13, 14, 15
  internships: (params) => api.get('/school/internships', { params }),
  confirmInternship: (id, action, reason) => api.patch(`/school/internships/${id}/confirm`, { action, reason }),
  assignLecturer: (id, lecturerId, reason) => api.patch(`/school/internships/${id}/lecturer`, { lecturerId, reason }),
  assignBatch: (lecturerId, internshipIds) => api.post('/school/internships/assign-batch', { lecturerId, internshipIds }),
  dropInternship: (id, reason) => api.patch(`/school/internships/${id}/drop`, { reason }),
  lecturers: (periodId) => api.get('/school/lecturers', { params: { periodId } }),
  setQuota: (id, maxStudents) => api.patch(`/school/lecturers/${id}/quota`, { maxStudents }),
  wishes: (periodId) => api.get('/school/wishes', { params: { periodId } }),
  approveWishes: (periodId) => api.post('/school/wishes/approve', { periodId }),
  // FR-24
  results: (periodId) => api.get('/school/results', { params: { periodId } }),
  finalize: (id) => api.post(`/school/results/${id}/finalize`),
  unlock: (id, reason) => api.post(`/school/results/${id}/unlock`, { reason }),
  // Tài khoản
  accounts: (params) => api.get('/school/accounts', { params }),
  createLecturer: (data) => api.post('/school/accounts/lecturers', data),
  setAccountActive: (id, active, reason) => api.patch(`/school/accounts/${id}/active`, { active, reason }),
};

export const studentApi = {
  profile: () => api.get('/student/profile'),
  updateProfile: (data) => api.put('/student/profile', data),
  posts: (params) => api.get('/student/posts', { params }),
  uploadCV: (file) => api.put('/student/profile/cv', file, { headers: { 'Content-Type': 'application/pdf' } }),
  cvLink: async () => {
    const { path } = await api.get('/student/profile/cv-link');
    return api.getUri({ url: path });
  },
  internships: () => api.get('/student/internships'),
  declareExternal: (data) => api.post('/student/internships/external', data),
  wishes: () => api.get('/student/lecturer-wishes'),
  saveWishes: (lecturerIds) => api.put('/student/lecturer-wishes', { lecturerIds }),
  reports: () => api.get('/student/weekly-reports'),
  submitReport: (data) => api.post('/student/weekly-reports', data),
  applications: () => api.get('/student/applications'),
  apply: (postId, coverLetter) => api.post('/student/applications', { postId, coverLetter }),
  withdraw: (id) => api.patch(`/student/applications/${id}/withdraw`),
  accept: (id) => api.patch(`/student/applications/${id}/accept`),
  decline: (id, reason) => api.patch(`/student/applications/${id}/decline`, { reason }),
};

export const companyApi = {
  profile: () => api.get('/company/profile'),
  jobRequests: () => api.get('/company/job-requests'),
  createJobRequest: (data) => api.post('/company/job-requests', data),
  updateJobRequest: (id, data) => api.put(`/company/job-requests/${id}`, data),
  applicants: () => api.get('/company/applicants'),
  // Link ký 15 phút (NFR-02), API do Hiếu giữ
  cvLink: async (id) => {
    const { path } = await api.get(`/student/applications/${id}/cv-link`);
    return api.getUri({ url: path });
  },
  setStatus: (id, status) => api.patch(`/company/applications/${id}/status`, { status }),
  schedule: (id, data) => api.post(`/company/applications/${id}/interviews`, data),
  updateProfile: (data) => api.put('/company/profile', data),
  resubmitProfile: () => api.post('/company/profile/resubmit'),
  interviews: () => api.get('/company/interviews'),
  mentors: () => api.get('/company/mentors'),
  createMentor: (data) => api.post('/company/mentors', data),
  setMentorActive: (id, active) => api.patch(`/company/mentors/${id}/active`, { active }),
  interns: () => api.get('/company/interns'),
  assignMentor: (id, mentorUserId) => api.patch(`/company/interns/${id}/mentor`, { mentorUserId }),
  evaluationCriteria: () => api.get('/company/evaluation-criteria'),
  evaluate: (id, data) => api.post(`/company/interns/${id}/evaluation`, data),
  // Mentor
  mentorInterns: () => api.get('/company/mentor/interns'),
  mentorReports: () => api.get('/company/mentor/reports'),
  confirmReport: (id, note) => api.patch(`/company/mentor/reports/${id}/confirm`, { note }),
  requestRevision: (id, note) => api.patch(`/company/mentor/reports/${id}/request-revision`, { note }),
};

export const lecturerApi = {
  students: () => api.get('/lecturer/students'),
  reports: (internshipId) => api.get(`/lecturer/internships/${internshipId}/reports`),
  comment: (reportId, comment) => api.patch(`/lecturer/reports/${reportId}/comment`, { comment }),
  grade: (internshipId, data) => api.post(`/lecturer/internships/${internshipId}/grade`, data),
};

// Thông báo trong app (FR-21) – mọi vai trò
export const notificationApi = {
  list: () => api.get('/notifications'),
  unreadCount: () => api.get('/notifications/unread-count'),
  read: (id) => api.patch(`/notifications/${id}/read`),
  readAll: () => api.patch('/notifications/read-all'),
};

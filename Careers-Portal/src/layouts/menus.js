import { createElement } from 'react';
import NotificationLabel from '../pages/common/NotificationLabel.jsx';

// FR-21: mục Thông báo kèm số chưa đọc, có ở mọi vai trò
const notifications = (base) => ({ to: `${base}/notifications`, label: createElement(NotificationLabel) });

// Menu sidebar theo vai trò — thêm màn hình mới thì thêm ở đây và trong AppRoutes
export const MENUS = {
  SCHOOL: [
    { to: '/school', label: 'Tổng quan', end: true },
    { to: '/school/periods', label: 'Đợt thực tập' },
    { to: '/school/students', label: 'Sinh viên' },
    { to: '/school/companies', label: 'Doanh nghiệp' },
    { to: '/school/job-requests', label: 'Yêu cầu & bài đăng' },
    { to: '/school/internships', label: 'Nơi thực tập & GVHD' },
    { to: '/school/results', label: 'Chốt kết quả' },
    { to: '/school/accounts', label: 'Tài khoản' },
    notifications('/school'),
  ],
  STUDENT: [
    { to: '/student', label: 'Việc làm', end: true },
    { to: '/student/applications', label: 'Đơn của tôi' },
    { to: '/student/internship', label: 'Thực tập của tôi' },
    { to: '/student/reports', label: 'Báo cáo tuần' },
    { to: '/student/profile', label: 'Hồ sơ & CV' },
    notifications('/student'),
  ],
  COMPANY: [
    { to: '/company', label: 'Yêu cầu tuyển dụng', end: true },
    { to: '/company/applicants', label: 'Ứng viên' },
    { to: '/company/interviews', label: 'Lịch phỏng vấn' },
    { to: '/company/interns', label: 'Thực tập sinh & mentor' },
    { to: '/company/evaluations', label: 'Phiếu đánh giá' },
    { to: '/company/profile', label: 'Hồ sơ doanh nghiệp' },
    notifications('/company'),
  ],
  MENTOR: [
    { to: '/company/mentor', label: 'Báo cáo tuần', end: true },
    notifications('/company/mentor'),
  ],
  LECTURER: [
    { to: '/lecturer', label: 'Sinh viên hướng dẫn', end: true },
    { to: '/lecturer/grading', label: 'Chấm báo cáo cuối' },
    notifications('/lecturer'),
  ],
};

export const ROLE_LABEL = {
  SCHOOL: 'Nhà trường', STUDENT: 'Sinh viên', COMPANY: 'Doanh nghiệp',
  MENTOR: 'Mentor', LECTURER: 'Giảng viên',
};

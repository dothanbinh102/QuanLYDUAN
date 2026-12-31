import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute.jsx';
import AppLayout from '../layouts/AppLayout.jsx';
import LoginPage from '../pages/auth/LoginPage.jsx';
import PasswordResetPage from '../pages/auth/PasswordResetPage.jsx';
import NotificationsPage from '../pages/common/NotificationsPage.jsx';
// Nhà trường (TV1)
import SchoolDashboard from '../pages/school/SchoolDashboard.jsx';
import JobRequestsPage from '../pages/school/JobRequestsPage.jsx';
import PeriodsPage from '../pages/school/PeriodsPage.jsx';
import StudentsPage from '../pages/school/StudentsPage.jsx';
import CompaniesPage from '../pages/school/CompaniesPage.jsx';
import InternshipsPage from '../pages/school/InternshipsPage.jsx';
import ResultsPage from '../pages/school/ResultsPage.jsx';
import AccountsPage from '../pages/school/AccountsPage.jsx';
// Sinh viên (TV2)
import JobListPage from '../pages/student/JobListPage.jsx';
import MyApplicationsPage from '../pages/student/MyApplicationsPage.jsx';
import StudentProfilePage from '../pages/student/StudentProfilePage.jsx';
import StudentInternshipPage from '../pages/student/StudentInternshipPage.jsx';
import StudentReportsPage from '../pages/student/StudentReportsPage.jsx';
// Doanh nghiệp + GVHD (TV3)
import RegisterCompanyPage from '../pages/company/RegisterCompanyPage.jsx';
import CompanyRequestsPage from '../pages/company/CompanyRequestsPage.jsx';
import ApplicantsPage from '../pages/company/ApplicantsPage.jsx';
import CompanyProfilePage from '../pages/company/CompanyProfilePage.jsx';
import InterviewsPage from '../pages/company/InterviewsPage.jsx';
import InternsPage from '../pages/company/InternsPage.jsx';
import EvaluationsPage from '../pages/company/EvaluationsPage.jsx';
import MentorReportsPage from '../pages/company/MentorReportsPage.jsx';
import LecturerStudentsPage from '../pages/lecturer/LecturerStudentsPage.jsx';
import LecturerReportsPage from '../pages/lecturer/LecturerReportsPage.jsx';
import LecturerGradingPage from '../pages/lecturer/LecturerGradingPage.jsx';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<PasswordResetPage key="request" />} />
      <Route path="/register-company" element={<RegisterCompanyPage />} />
      <Route path="/reset-password" element={<PasswordResetPage key="reset" reset />} />

      <Route element={<ProtectedRoute roles={['SCHOOL']} />}>
        <Route path="/school" element={<AppLayout />}>
          <Route path="notifications" element={<NotificationsPage />} />
          <Route index element={<SchoolDashboard />} />
          <Route path="job-requests" element={<JobRequestsPage />} />
          <Route path="periods" element={<PeriodsPage />} />
          <Route path="students" element={<StudentsPage />} />
          <Route path="companies" element={<CompaniesPage />} />
          <Route path="internships" element={<InternshipsPage />} />
          <Route path="results" element={<ResultsPage />} />
          <Route path="accounts" element={<AccountsPage />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={['STUDENT']} />}>
        <Route path="/student" element={<AppLayout />}>
          <Route path="notifications" element={<NotificationsPage />} />
          <Route index element={<JobListPage />} />
          <Route path="applications" element={<MyApplicationsPage />} />
          <Route path="internship" element={<StudentInternshipPage />} />
          <Route path="reports" element={<StudentReportsPage />} />
          <Route path="profile" element={<StudentProfilePage />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={['COMPANY']} />}>
        <Route path="/company" element={<AppLayout />}>
          <Route path="notifications" element={<NotificationsPage />} />
          <Route index element={<CompanyRequestsPage />} />
          <Route path="applicants" element={<ApplicantsPage />} />
          <Route path="interviews" element={<InterviewsPage />} />
          <Route path="interns" element={<InternsPage />} />
          <Route path="evaluations" element={<EvaluationsPage />} />
          <Route path="profile" element={<CompanyProfilePage />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={['MENTOR']} />}>
        <Route path="/company/mentor" element={<AppLayout />}>
          <Route path="notifications" element={<NotificationsPage />} />
          <Route index element={<MentorReportsPage />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={['LECTURER']} />}>
        <Route path="/lecturer" element={<AppLayout />}>
          <Route path="notifications" element={<NotificationsPage />} />
          <Route index element={<LecturerStudentsPage />} />
          <Route path="students/:internshipId" element={<LecturerReportsPage />} />
          <Route path="grading" element={<LecturerGradingPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

import { lazy, ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Gate } from '@shared/components/auth/Gate';
import { InstituteProvider } from '@shared/hooks/useInstitute';
import { InstallPrompt } from '@/components/InstallPrompt';
import { Screen } from '@/components/Screen';
import Home from '@/pages/Home';

const Login = lazy(() => import('@/pages/Login'));
const SetPassword = lazy(() => import('@shared/pages/SetPassword'));
const Attendance = lazy(() => import('@/pages/Attendance'));
const Students = lazy(() => import('@/pages/Students'));
const Student = lazy(() => import('@/pages/Student'));
const Fees = lazy(() => import('@/pages/Fees'));
const Enquiries = lazy(() => import('@/pages/Enquiries'));
const NewEnquiry = lazy(() => import('@/pages/NewEnquiry'));
const InPortal = lazy(() => import('@/pages/InPortal'));
// The rules of admission and exams are the same everywhere, so these two screens come from the shared part.
const Admit = lazy(() => import('@shared/screens/AdmitStudent').then((m) => ({ default: () => <m.AdmitStudent Screen={Screen} /> })));
const Exams = lazy(() => import('@shared/screens/ExamWork').then((m) => ({ default: () => <m.ExamWork Screen={Screen} /> })));

const team = (page: ReactNode) => <Gate need="team">{page}</Gate>;
const office = (page: ReactNode) => <Gate>{page}</Gate>;

// The mobile app: only the daily work of teachers and office staff. Set-up and long reports are in the partner portal.
const App = () => (
  <InstituteProvider>
    <InstallPrompt />
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="/auth" element={<Login />} />
      <Route path="/set-password" element={<SetPassword />} />
      <Route path="/dashboard" element={team(<Home />)} />
      <Route path="/attendance" element={team(<Attendance />)} />
      <Route path="/attendance/:batch" element={team(<Attendance />)} />
      <Route path="/students" element={office(<Students />)} />
      <Route path="/students/:id" element={office(<Student />)} />
      <Route path="/fees" element={office(<Fees />)} />
      <Route path="/inquiries" element={office(<Enquiries />)} />
      <Route path="/inquiries/new" element={office(<NewEnquiry />)} />
      <Route path="/inquiries/:id" element={office(<Enquiries />)} />
      <Route path="/admit" element={office(<Admit />)} />
      <Route path="/exams" element={office(<Exams />)} />
      <Route path="*" element={team(<InPortal />)} />
    </Routes>
  </InstituteProvider>
);
export default App;

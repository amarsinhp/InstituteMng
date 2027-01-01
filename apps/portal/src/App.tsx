import { lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Gate } from '@shared/components/auth/Gate';
import { PageLoader } from '@shared/components/ui/loading-skeleton';
import { InstituteProvider } from '@shared/hooks/useInstitute';
import { place } from '@shared/lib/place';

const Index = lazy(() => import("./pages/Index"));
const Start = lazy(() => import("./pages/Start"));
const SiteApp = lazy(() => import("./site/SiteApp"));
const Register = lazy(() => import("./pages/Register"));
const Auth = lazy(() => import("./pages/Auth"));
const SetPassword = lazy(() => import("@shared/pages/SetPassword"));
const Home = lazy(() => import("./pages/Home"));
const Insights = lazy(() => import("./pages/Insights"));
const Groups = lazy(() => import("./pages/Groups"));
const Students = lazy(() => import("./pages/Students"));
const StudentProfile = lazy(() => import("./pages/StudentProfile"));
const Admit = lazy(() => import("./pages/Admit"));
const Batches = lazy(() => import("./pages/Batches"));
const Exams = lazy(() => import("./pages/Exams"));
const BatchDetail = lazy(() => import("./pages/BatchDetail"));
const Fees = lazy(() => import("./pages/Fees"));
const FeeSetup = lazy(() => import("./pages/FeeSetup"));
const Attendance = lazy(() => import("./pages/Attendance"));
const AttendanceRecords = lazy(() => import("./pages/AttendanceRecords"));
const Schedule = lazy(() => import("./pages/Schedule"));
const Reports = lazy(() => import("./pages/Reports"));
const WebsiteSettings = lazy(() => import("./pages/WebsiteSettings"));
const Team = lazy(() => import("./pages/Team"));
const Settings = lazy(() => import("./pages/Settings"));
const Schools = lazy(() => import("./pages/Schools"));
const Inquiries = lazy(() => import("./pages/Inquiries"));
const InquiryProfile = lazy(() => import("./pages/InquiryProfile"));
const NotFound = lazy(() => import("@shared/pages/NotFound"));

// The institute's own portal: daily work and all set-up.
const PortalRoutes = () => (
  <Routes>
    <Route path="/" element={<Index />} />
    <Route path="/auth" element={<Auth />} />
    <Route path="/set-password" element={<SetPassword />} />
    <Route path="/dashboard" element={<Gate need="team"><Home /></Gate>} />
    <Route path="/attendance" element={<Gate need="team"><Attendance /></Gate>} />
    <Route path="/attendance/records" element={<Gate><AttendanceRecords /></Gate>} />
    <Route path="/attendance/:batch" element={<Gate need="team"><Attendance /></Gate>} />
    <Route path="/insights" element={<Gate><Insights /></Gate>} />
    <Route path="/groups" element={<Gate><Groups /></Gate>} />
    <Route path="/students" element={<Gate><Students /></Gate>} />
    <Route path="/students/:id" element={<Gate><StudentProfile /></Gate>} />
    <Route path="/admit" element={<Gate><Admit /></Gate>} />
    <Route path="/exams" element={<Gate><Exams /></Gate>} />
    <Route path="/batches" element={<Gate><Batches /></Gate>} />
    <Route path="/batches/:id" element={<Gate><BatchDetail /></Gate>} />
    <Route path="/fees" element={<Gate><Fees /></Gate>} />
    <Route path="/fees/setup" element={<Gate><FeeSetup /></Gate>} />
    <Route path="/schedule" element={<Gate><Schedule /></Gate>} />
    <Route path="/reports" element={<Gate><Reports /></Gate>} />
    <Route path="/website" element={<Gate need="manager"><WebsiteSettings /></Gate>} />
    <Route path="/team" element={<Gate need="owner"><Team /></Gate>} />
    <Route path="/settings" element={<Gate><Settings /></Gate>} />
    <Route path="/schools" element={<Gate><Schools /></Gate>} />
    <Route path="/inquiries" element={<Gate><Inquiries /></Gate>} />
    <Route path="/inquiries/:id" element={<Gate><InquiryProfile /></Gate>} />
    <Route path="*" element={<NotFound />} />
  </Routes>
);

// Links saved before the portals were separated still work.
const OldLink = () => { window.location.replace(`/portal${window.location.pathname}${window.location.search}${window.location.hash}`); return <PageLoader />; };
const StartRoutes = () => (
  <Routes>
    <Route path="/" element={<Start />} />
    <Route path="/register" element={<Register />} />
    <Route path="*" element={<OldLink />} />
  </Routes>
);

// This app has the partner portal, the public website of every institute, and our own first page.
const App = () => {
  if (place.kind === 'website') return <SiteApp siteKey={place.key!} />;
  if (place.kind === 'start') return <StartRoutes />;
  return <InstituteProvider><div className="lg:has-[aside[data-main-nav]]:pl-64"><PortalRoutes /></div></InstituteProvider>;
};
export default App;

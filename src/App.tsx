import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { ThemeProvider } from "@/hooks/useTheme";
import { InstallPrompt } from "@/components/pwa/InstallPrompt";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { lazy, Suspense } from "react";
import { PageLoader } from "@/components/ui/loading-skeleton";
import { Gate } from "@/components/auth/Gate";
import { InstituteProvider } from "@/hooks/useInstitute";
import { LangProvider } from "@/hooks/useLang";
import { place } from "@/lib/place";

// Lazy load pages for better performance
const Index = lazy(() => import("./pages/Index"));
const Start = lazy(() => import("./pages/Start"));
const InPortal = lazy(() => import("./pages/InPortal"));
const AdminApp = lazy(() => import("./admin/AdminApp"));
const SiteApp = lazy(() => import("./site/SiteApp"));
const Register = lazy(() => import("./pages/Register"));
const Auth = lazy(() => import("./pages/Auth"));
const SetPassword = lazy(() => import("./pages/SetPassword"));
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
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      retry: 1,
    },
  },
});


// The mobile app has the daily work only. Its set-up pages open in the partner portal.
const setUp = (path: string, page: JSX.Element) => (place.kind === "portal" ? page : <Gate><InPortal path={path} /></Gate>);

// The partner portal and the mobile app use the same pages, so a change in one is a change in both.
const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<Index />} />
    <Route path="/auth" element={<Auth />} />
    <Route path="/set-password" element={<SetPassword />} />
    <Route path="/dashboard" element={<Gate need="team"><Home /></Gate>} />
    <Route path="/attendance" element={<Gate need="team"><Attendance /></Gate>} />
    <Route path="/attendance/records" element={setUp("/attendance/records", <Gate><AttendanceRecords /></Gate>)} />
    <Route path="/attendance/:batch" element={<Gate need="team"><Attendance /></Gate>} />
    <Route path="/insights" element={setUp("/insights", <Gate><Insights /></Gate>)} />
    <Route path="/groups" element={setUp("/groups", <Gate><Groups /></Gate>)} />
    <Route path="/students" element={<Gate><Students /></Gate>} />
    <Route path="/students/:id" element={<Gate><StudentProfile /></Gate>} />
    <Route path="/admit" element={<Gate><Admit /></Gate>} />
    <Route path="/exams" element={<Gate><Exams /></Gate>} />
    <Route path="/batches" element={<Gate><Batches /></Gate>} />
    <Route path="/batches/:id" element={<Gate><BatchDetail /></Gate>} />
    <Route path="/fees" element={<Gate><Fees /></Gate>} />
    <Route path="/fees/setup" element={setUp("/fees/setup", <Gate><FeeSetup /></Gate>)} />
    <Route path="/schedule" element={setUp("/schedule", <Gate><Schedule /></Gate>)} />
    <Route path="/reports" element={<Gate><Reports /></Gate>} />
    <Route path="/website" element={setUp("/website", <Gate need="manager"><WebsiteSettings /></Gate>)} />
    <Route path="/team" element={setUp("/team", <Gate need="owner"><Team /></Gate>)} />
    <Route path="/settings" element={setUp("/settings", <Gate><Settings /></Gate>)} />
    <Route path="/schools" element={setUp("/schools", <Gate><Schools /></Gate>)} />
    <Route path="/inquiries" element={<Gate><Inquiries /></Gate>} />
    <Route path="/inquiries/:id" element={<Gate><InquiryProfile /></Gate>} />
    {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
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

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <LangProvider>
        <ThemeProvider>
          <AuthProvider>
            <TooltipProvider>
              <Toaster />
              <Sonner position="top-center" />
              <BrowserRouter basename={place.base || undefined}>
                <Suspense fallback={<PageLoader />}>
                  {place.kind === "website" ? <SiteApp siteKey={place.key!} />
                    : place.kind === "admin" ? <AdminApp />
                    : place.kind === "start" ? <StartRoutes />
                    : (
                      <InstituteProvider>
                        {place.kind === "app" && <InstallPrompt />}
                        <div className={place.kind === "portal" ? "lg:has-[aside[data-main-nav]]:pl-64" : undefined}><AppRoutes /></div>
                      </InstituteProvider>
                    )}
                </Suspense>
              </BrowserRouter>
            </TooltipProvider>
          </AuthProvider>
        </ThemeProvider>
      </LangProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;

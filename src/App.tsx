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
import { SuperAdminGuard } from "@/components/auth/SuperAdminGuard";
import { Gate } from "@/components/auth/Gate";
import { InstituteProvider } from "@/hooks/useInstitute";
import { LangProvider } from "@/hooks/useLang";
import { getPlace } from "@/lib/tenant";

// Lazy load pages for better performance
const Index = lazy(() => import("./pages/Index"));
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
const AdminPanel = lazy(() => import("./pages/AdminPanel"));
const AdminSetup = lazy(() => import("./pages/AdminSetup"));
const NewInstitute = lazy(() => import("./pages/admin/NewInstitute"));
const InstituteAdmin = lazy(() => import("./pages/admin/InstituteAdmin"));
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

const place = getPlace(window.location.hostname, window.location.pathname);

const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<Index />} />
    <Route path="/register" element={<Register />} />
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
    <Route path="/admin/setup" element={<AdminSetup />} />
    <Route path="/admin" element={<SuperAdminGuard><AdminPanel /></SuperAdminGuard>} />
    <Route path="/admin/institutes/new" element={<SuperAdminGuard><NewInstitute /></SuperAdminGuard>} />
    <Route path="/admin/institutes/:id" element={<SuperAdminGuard><InstituteAdmin /></SuperAdminGuard>} />
    {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
    <Route path="*" element={<NotFound />} />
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
              {place.kind === "website" ? (
                <BrowserRouter basename={place.base || undefined}>
                  <Suspense fallback={<PageLoader />}>
                    <SiteApp siteKey={place.key} />
                  </Suspense>
                </BrowserRouter>
              ) : (
                <InstituteProvider>
                  <InstallPrompt />
                  <BrowserRouter>
                    <Suspense fallback={<PageLoader />}>
                      <AppRoutes />
                    </Suspense>
                  </BrowserRouter>
                </InstituteProvider>
              )}
            </TooltipProvider>
          </AuthProvider>
        </ThemeProvider>
      </LangProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;

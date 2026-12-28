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

// Lazy load pages for better performance
const Index = lazy(() => import("./pages/Index"));
const Register = lazy(() => import("./pages/Register"));
const Auth = lazy(() => import("./pages/Auth"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Groups = lazy(() => import("./pages/Groups"));
const Students = lazy(() => import("./pages/Students"));
const Fees = lazy(() => import("./pages/Fees"));
const Attendance = lazy(() => import("./pages/Attendance"));
const Schedule = lazy(() => import("./pages/Schedule"));
const StudentProfile = lazy(() => import("./pages/StudentProfile"));
const Settings = lazy(() => import("./pages/Settings"));
const AdminPanel = lazy(() => import("./pages/AdminPanel"));
const AdminSetup = lazy(() => import("./pages/AdminSetup"));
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

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <InstallPrompt />
            <BrowserRouter>
              <Suspense fallback={<PageLoader />}>
                <Routes>
                  <Route path="/" element={<Index />} />
                  <Route path="/register" element={<Register />} />
                  <Route path="/auth" element={<Auth />} />
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/groups" element={<Groups />} />
                  <Route path="/students" element={<Students />} />
                  <Route path="/fees" element={<Fees />} />
                  <Route path="/attendance" element={<Attendance />} />
                  <Route path="/schedule" element={<Schedule />} />
                  <Route path="/students/:id" element={<StudentProfile />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="/schools" element={<Schools />} />
                  <Route path="/inquiries" element={<Inquiries />} />
                  <Route path="/inquiries/:id" element={<InquiryProfile />} />
                  <Route path="/admin/setup" element={<AdminSetup />} />
                  <Route path="/admin" element={<SuperAdminGuard><AdminPanel /></SuperAdminGuard>} />
                  {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </TooltipProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;

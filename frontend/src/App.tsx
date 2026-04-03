import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ScheduleProvider } from "@/contexts/ScheduleContext";

// Clear auth tokens when the user closes the browser without "Remember Me"
const sessionLive = sessionStorage.getItem('session_live');
const rememberMe  = localStorage.getItem('remember_me');
if (!sessionLive && rememberMe !== 'true') {
  ['access_token', 'refresh_token', 'user', 'user_id', 'user_type', 'is_advisor', 'remember_me'].forEach(
    k => localStorage.removeItem(k)
  );
}
// Keep the flag alive while this tab is open
if (sessionLive) sessionStorage.setItem('session_live', '1');
import Login from "./pages/Login";
import DashboardLayout from "./components/layout/DashboardLayout";
import ManagerLayout from "./components/layout/ManagerLayout";
import TeaserLayout from "./components/layout/TeaserLayout";
import ManagerLogin from "./pages/ManagerLogin";
import ManagerDashboard from "./pages/manager/ManagerDashboard";
import Dashboard from "./pages/Dashboard";
import Profile from "./pages/Profile";
import Transcript from "./pages/Transcript";
import CourseFlow from "./pages/CourseFlow";
import GraduationTimeline from "./pages/GraduationTimeline";
import TutorServices from "./pages/TutorServices";
import AIAssistant from "./pages/AIAssistant";
import SeatAvailability from "./pages/SeatAvailability";
import ScheduleResults from "./pages/ScheduleResults";
import GPACalculator from "./pages/GPACalculator";
import Feedback from "./pages/Feedback";
import AdvisorBooking from "./pages/AdvisorBooking";
import AdvisorDashboard from "./pages/AdvisorDashboard";
import NotFound from "./pages/NotFound";
import { TEASER_ONLY_MODE } from "@/lib/api";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ScheduleProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            {/* ── Student / Advisor routes ─────────────────────────── */}
            <Route
              path="/"
              element={
                TEASER_ONLY_MODE ? <Navigate to="/teaser/seat-availability" replace /> : <Login />
              }
            />
            <Route
              path="/dashboard"
              element={
                TEASER_ONLY_MODE ? (
                  <Navigate to="/teaser/seat-availability" replace />
                ) : (
                  <DashboardLayout />
                )
              }
            >
              <Route index element={<Dashboard />} />
              <Route path="profile" element={<Profile />} />
              <Route path="transcript" element={<Transcript />} />
              <Route path="course-flow" element={<CourseFlow />} />
              <Route path="timeline" element={<GraduationTimeline />} />
              <Route path="tutors" element={<TutorServices />} />
              <Route path="assistant" element={<AIAssistant />} />
              <Route path="seat-availability" element={<SeatAvailability />} />
              <Route path="schedule-results" element={<ScheduleResults />} />
              <Route path="gpa-calculator" element={<GPACalculator />} />
              <Route path="feedback" element={<Feedback />} />
              <Route path="appointments" element={<AdvisorBooking />} />
              <Route path="booking-management" element={<AdvisorDashboard />} />
            </Route>

            {/* ── Manager routes ───────────────────────────────────── */}
            <Route path="/teaser" element={<TeaserLayout />}>
              <Route index element={<Navigate to="seat-availability" replace />} />
              <Route path="seat-availability" element={<SeatAvailability />} />
              <Route path="schedule-results" element={<ScheduleResults />} />
            </Route>
            <Route path="/manager">
              <Route
                index
                element={
                  TEASER_ONLY_MODE ? (
                    <Navigate to="/teaser/seat-availability" replace />
                  ) : (
                    <ManagerLogin />
                  )
                }
              />
              <Route
                element={
                  TEASER_ONLY_MODE ? (
                    <Navigate to="/teaser/seat-availability" replace />
                  ) : (
                    <ManagerLayout />
                  )
                }
              >
                <Route path="dashboard" element={<ManagerDashboard />} />
              </Route>
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </ScheduleProvider>
  </QueryClientProvider>
);

export default App;
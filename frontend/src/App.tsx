import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ScheduleProvider } from "@/contexts/ScheduleContext";
import Login from "./pages/Login";
import DashboardLayout from "./components/layout/DashboardLayout";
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
import BookingManagement from "./pages/BookingManagement";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ScheduleProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Login />} />
            <Route path="/dashboard" element={<DashboardLayout />}>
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
              <Route path="booking-management" element={<BookingManagement />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </ScheduleProvider>
  </QueryClientProvider>
);

export default App;
import { Routes, Route, Navigate } from 'react-router-dom';
import DashboardLayout from './components/layout/DashboardLayout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Profile from './pages/Profile';
import Transcript from './pages/Transcript';
import CourseFlow from './pages/CourseFlow';
import GraduationTimeline from './pages/GraduationTimeline';
import GPACalculator from './pages/GPACalculator';
import TutorServices from './pages/TutorServices';
import AIAssistant from './pages/AIAssistant';
import SeatAvailability from './pages/SeatAvailability';
import ScheduleResults from './pages/ScheduleResults';
import Feedback from './pages/Feedback';
import AdvisorBooking from './pages/AdvisorBooking';

function App() {
  return (
    <Routes>
      <Route path="/" element={<Login />} />
      <Route path="/dashboard" element={<DashboardLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="profile" element={<Profile />} />
        <Route path="transcript" element={<Transcript />} />
        <Route path="course-flow" element={<CourseFlow />} />
        <Route path="timeline" element={<GraduationTimeline />} />
        <Route path="gpa-calculator" element={<GPACalculator />} />
        <Route path="tutors" element={<TutorServices />} />
        <Route path="assistant" element={<AIAssistant />} />
        <Route path="seat-availability" element={<SeatAvailability />} />
        <Route path="schedule-results" element={<ScheduleResults />} />
        <Route path="feedback" element={<Feedback />} />
        <Route path="appointments" element={<AdvisorBooking />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;

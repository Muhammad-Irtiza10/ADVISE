import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Calendar as CalendarIcon, Clock, MapPin, User, Upload, X,
  CheckCircle, AlertCircle, XCircle, Star, Download, RotateCcw,
  Plus, ChevronLeft, ChevronRight, BookOpen, ListCheck,
  Info, AlertTriangle, Trash2, FileText,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { toBackendAssetUrl } from "@/lib/api";
import {
  format, startOfMonth, endOfMonth, eachDayOfInterval,
  getDay, isSameDay, addMonths, subMonths,
  differenceInMinutes, parseISO,
} from "date-fns";

// =================== TYPES ===================

interface AssignedAdvisorInfo {
  id: number;
  name: string;
  email: string;
  department: string;
  office_location: string;
  is_on_leave?: boolean;
  substitute_advisor?: {
    id: number;
    name: string;
    email: string;
    department: string;
    office_location: string;
  } | null;
  original_advisor_id?: number;
  original_advisor_name?: string;
}

interface TimeSlot {
  time: string;
  available: boolean;
}

interface Appointment {
  id: number;
  advisor?: number;
  advisor_id?: number;
  date: string;
  time: string;
  duration: number;
  status: "pending" | "confirmed" | "completed" | "cancelled" | "no_show"
        | "reschedule_pending" | "pending_attendance" | "absent" | "rejected";
  reason: string;
  location: string;
  advisor_name: string;
  advisor_email: string;
  advisor_department: string;
  meeting_notes_file?: string;
  advisor_meeting_notes?: string;
  feedback_rating: number;
  feedback_comment?: string;
  booked_by: string;
  colleague_emails?: string[];
  created_at: string;
}

interface PublicHoliday {
  id: number;
  date: string;
  label: string;
}

interface WeeklySchedule {
  id: number;
  day_of_week: string;
  start_time: string;
  end_time: string;
  course_name?: string;
  is_recurring: boolean;
  schedule_type?: string;
}

interface StudentBusySlot {
  id: number;
  date: string;
  start_time: string;
  end_time: string;
  event_name: string;
  notes?: string;
}

// =================== CONSTANTS ===================

const DAYS_OF_WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

const STATUS_CONFIG: Record<string, { color: string; label: string; bg: string }> = {
  pending:             { color: "text-orange-800", label: "PENDING",             bg: "bg-orange-100 border-orange-300" },
  reschedule_pending:  { color: "text-orange-800", label: "RESCHEDULE PENDING",  bg: "bg-orange-100 border-orange-300" },
  confirmed:           { color: "text-green-800",  label: "CONFIRMED",           bg: "bg-green-100 border-green-300" },
  pending_attendance:  { color: "text-purple-800", label: "PENDING ATTENDANCE",  bg: "bg-purple-100 border-purple-300" },
  completed:           { color: "text-blue-800",   label: "COMPLETED",           bg: "bg-blue-100 border-blue-300" },
  cancelled:           { color: "text-red-800",    label: "CANCELLED",           bg: "bg-red-100 border-red-300" },
  absent:              { color: "text-rose-900",   label: "ABSENT",              bg: "bg-rose-100 border-rose-400" },
  no_show:             { color: "text-rose-900",   label: "NO SHOW",             bg: "bg-rose-100 border-rose-400" },
  rejected:            { color: "text-red-800",    label: "REJECTED",            bg: "bg-red-100 border-red-300" },
};

const CAL_COLOR: Record<string, string> = {
  pending:            "bg-orange-400",
  reschedule_pending: "bg-orange-400",
  confirmed:          "bg-green-500",
  completed:          "bg-blue-500",
  pending_attendance: "bg-purple-500",
  cancelled:          "bg-red-400",
  rejected:           "bg-red-400",
  absent:             "bg-rose-700",
  no_show:            "bg-rose-700",
};

// =================== COMPONENT ===================

const AdvisorBooking = () => {
  const { toast } = useToast();
  const API_BASE = "http://localhost:8000/api";

  // ── Booking ──────────────────────────────────────────────────────────────
  const [assignedAdvisor, setAssignedAdvisor] = useState<AssignedAdvisorInfo | null>(null);
  const [publicHolidays, setPublicHolidays] = useState<PublicHoliday[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>();
  const [selectedTime, setSelectedTime] = useState("");
  const [duration, setDuration] = useState("30");
  const [location, setLocation] = useState("in-person");
  const [reason, setReason] = useState("");
  const [availableSlots, setAvailableSlots] = useState<TimeSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [colleagueEmails, setColleagueEmails] = useState<string[]>([]);
  const [newColleagueEmail, setNewColleagueEmail] = useState("");

  // ── Appointments ─────────────────────────────────────────────────────────
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [showDetailsDialog, setShowDetailsDialog] = useState(false);

  // ── Cancel ───────────────────────────────────────────────────────────────
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

  // ── Reschedule ───────────────────────────────────────────────────────────
  const [showRescheduleDialog, setShowRescheduleDialog] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState<Date | undefined>();
  const [rescheduleTime, setRescheduleTime] = useState("");
  const [rescheduleDuration, setRescheduleDuration] = useState("30");
  const [rescheduleLocation, setRescheduleLocation] = useState("in-person");
  const [rescheduleReason, setRescheduleReason] = useState("");
  const [rescheduleSlots, setRescheduleSlots] = useState<TimeSlot[]>([]);

  // ── Feedback ─────────────────────────────────────────────────────────────
  const [showFeedbackDialog, setShowFeedbackDialog] = useState(false);
  const [feedbackRating, setFeedbackRating] = useState(0);
  const [feedbackComment, setFeedbackComment] = useState("");

  // ── Calendar ─────────────────────────────────────────────────────────────
  const [calendarMonth, setCalendarMonth] = useState(new Date());

  // ── Student Schedule (weekly) ─────────────────────────────────────────────
  const [weeklySchedules, setWeeklySchedules] = useState<WeeklySchedule[]>([]);
  const [showAddWeeklyDialog, setShowAddWeeklyDialog] = useState(false);
  const [newWeeklyDay, setNewWeeklyDay] = useState("Monday");
  const [newWeeklyStart, setNewWeeklyStart] = useState("");
  const [newWeeklyEnd, setNewWeeklyEnd] = useState("");
  const [newWeeklyName, setNewWeeklyName] = useState("");

  // ── Other Weekly Commitments ─────────────────────────────────────────────────
  const [otherWeeklyCommitments, setOtherWeeklyCommitments] = useState<WeeklySchedule[]>([]);
  const [showAddOtherDialog, setShowAddOtherDialog] = useState(false);
  const [newOtherDay, setNewOtherDay] = useState("Monday");
  const [newOtherStart, setNewOtherStart] = useState("");
  const [newOtherEnd, setNewOtherEnd] = useState("");
  const [newOtherName, setNewOtherName] = useState("");

  // ── Student Busy Slots (one-time) ──────────────────────────────────────────
  const [studentBusySlots, setStudentBusySlots] = useState<StudentBusySlot[]>([]);
  const [showAddBusyDialog, setShowAddBusyDialog] = useState(false);
  const [newBusyDate, setNewBusyDate] = useState("");
  const [newBusyStart, setNewBusyStart] = useState("");
  const [newBusyEnd, setNewBusyEnd] = useState("");
  const [newBusyName, setNewBusyName] = useState("");
  const [newBusyNotes, setNewBusyNotes] = useState("");

  // ── Schedule Upload ───────────────────────────────────────────────────────
  const [showScheduleUploadDialog, setShowScheduleUploadDialog] = useState(false);
  const [scheduleUploadFile, setScheduleUploadFile] = useState<File | null>(null);

  // ── Past Appointments Filter ──────────────────────────────────────────────
  const [pastFilterMonth, setPastFilterMonth] = useState("");
  const [pastSortOrder, setPastSortOrder] = useState<"asc" | "desc">("desc");
  const [showCompletedOnly, setShowCompletedOnly] = useState(false);

  // ── Loading ───────────────────────────────────────────────────────────────
  const [loading, setLoading] = useState(false);

  // =================== LIFECYCLE ===================

  useEffect(() => {
    const runRsvpSync = () => {
      fetch(`${API_BASE}/advising/rsvp/sync/`, {
        method: "POST",
        headers: authHeaders(),
      })
        .then((r) => r.json())
        .then((d) => {
          if ((d.accepted || 0) > 0 || (d.declined || 0) > 0) {
            fetchAppointments();
          }
        })
        .catch(() => {});
    };

    fetchMyAdvisor();
    fetchPublicHolidays();
    fetchAppointments();
    fetchWeeklySchedules();
    fetchOtherWeeklyCommitments();
    fetchStudentBusySlots();

    // Keep RSVP-driven status and email actions near real-time.
    runRsvpSync();
    const rsvpSyncInterval = window.setInterval(runRsvpSync, 30000);

    return () => {
      window.clearInterval(rsvpSyncInterval);
    };
  }, []);

  useEffect(() => {
    const id = getEffectiveAdvisorId();
    if (selectedDate && id) fetchAvailableSlots(id);
  }, [selectedDate, duration, assignedAdvisor]);

  useEffect(() => {
    if (rescheduleDate && selectedAppointment) fetchRescheduleSlots();
  }, [rescheduleDate, rescheduleDuration]);

  // =================== HELPERS ===================

  const authHeaders = () => ({
    Authorization: `Bearer ${localStorage.getItem("access_token")}`,
  });

  const getEffectiveAdvisorId = (): number | null => {
    if (!assignedAdvisor) return null;
    if (assignedAdvisor.is_on_leave && assignedAdvisor.substitute_advisor) {
      return assignedAdvisor.substitute_advisor.id;
    }
    return assignedAdvisor.id;
  };
  const refreshSlotsForSelectedDate = async () => {
    const advisorId = getEffectiveAdvisorId();
    if (!selectedDate || !advisorId) return;
    await fetchAvailableSlots(advisorId);
  };

  const isHoliday = (date: Date) =>
    publicHolidays.some((h) => isSameDay(parseISO(h.date), date));

  const getHolidayLabel = (date: Date) =>
    publicHolidays.find((h) => isSameDay(parseISO(h.date), date))?.label;

  const isWithin15Min = (apt: Appointment) => {
    const apptDt = new Date(`${apt.date}T${apt.time}`);
    return differenceInMinutes(apptDt, new Date()) <= 15;
  };

  /** Strip seconds from Django's HH:MM:SS → HH:MM */
  const fmtTime = (t: string | undefined) => t ? t.slice(0, 5) : "--:--";

  // =================== FETCH ===================

  const fetchMyAdvisor = async () => {
    try {
      const res = await fetch(`${API_BASE}/advising/my-advisor/`, { headers: authHeaders() });
      if (res.ok) setAssignedAdvisor(await res.json());
    } catch (e) {
      console.error("Error fetching advisor:", e);
    }
  };

  const fetchPublicHolidays = async () => {
    try {
      const res = await fetch(`${API_BASE}/advising/public-holidays/`, { headers: authHeaders() });
      if (res.ok) setPublicHolidays(await res.json());
    } catch (e) {
      console.error("Error fetching holidays:", e);
    }
  };

  const fetchAppointments = async () => {
    try {
      const res = await fetch(`${API_BASE}/advising/appointments/my/`, { headers: authHeaders() });
      if (res.ok) setAppointments(await res.json());
    } catch (e) {
      console.error("Error fetching appointments:", e);
    }
  };

  const fetchAvailableSlots = async (advisorId: number) => {
    if (!selectedDate) return;
    setLoadingSlots(true);
    try {
      const dateStr = format(selectedDate, "yyyy-MM-dd");
      const res = await fetch(
        `${API_BASE}/advising/available-slots/?advisor_id=${advisorId}&date=${dateStr}&duration=${duration}`,
        { headers: authHeaders() }
      );
      if (res.ok) {
        const data = await res.json();
        const raw: string[] = data.slots || [];
        setAvailableSlots(raw.map((t) => ({ time: t, available: true })));
      }
    } catch (e) {
      console.error("Error fetching slots:", e);
    } finally {
      setLoadingSlots(false);
    }
  };

  const fetchRescheduleSlots = async () => {
    if (!rescheduleDate || !selectedAppointment) return;
    setLoadingSlots(true);
    try {
      const advisorId = selectedAppointment.advisor || selectedAppointment.advisor_id || assignedAdvisor?.id;
      const dateStr = format(rescheduleDate, "yyyy-MM-dd");
      const res = await fetch(
        `${API_BASE}/advising/available-slots/?advisor_id=${advisorId}&date=${dateStr}&duration=${rescheduleDuration}`,
        { headers: authHeaders() }
      );
      if (res.ok) {
        const data = await res.json();
        const raw: string[] = data.slots || [];
        setRescheduleSlots(raw.map((t) => ({ time: t, available: true })));
      }
    } catch (e) {
      console.error("Error fetching reschedule slots:", e);
    } finally {
      setLoadingSlots(false);
    }
  };

  const fetchWeeklySchedules = async () => {
    try {
      const res = await fetch(`${API_BASE}/advising/student-schedule/my/`, { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        setWeeklySchedules(data.filter((s: WeeklySchedule) => s.is_recurring && (!s.schedule_type || s.schedule_type === 'class')));
      }
    } catch (e) {
      console.error("Error fetching schedules:", e);
    }
  };

  const fetchOtherWeeklyCommitments = async () => {
    try {
      const res = await fetch(`${API_BASE}/advising/student-schedule/my/`, { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        setOtherWeeklyCommitments(data.filter((s: WeeklySchedule) => s.is_recurring && s.schedule_type === 'other'));
      }
    } catch (e) {
      console.error("Error fetching other commitments:", e);
    }
  };

  const fetchStudentBusySlots = async () => {
    try {
      const res = await fetch(`${API_BASE}/advising/student-busy-slots/`, { headers: authHeaders() });
      if (res.ok) setStudentBusySlots(await res.json());
    } catch (e) {
      console.error("Error fetching busy slots:", e);
    }
  };

  // =================== ACTIONS ===================

  const handleBookAppointment = async () => {
    if (!selectedDate || !selectedTime || !reason.trim()) {
      toast({ title: "Missing Information", description: "Please fill in all required fields", variant: "destructive" });
      return;
    }
    const advisorId = getEffectiveAdvisorId();
    if (!advisorId) {
      toast({ title: "No Advisor", description: "No advisor is assigned to your account", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("student_id", localStorage.getItem("user_id") || "");
      fd.append("advisor_id", advisorId.toString());
      fd.append("date", format(selectedDate, "yyyy-MM-dd"));
      fd.append("time", selectedTime);
      fd.append("duration", duration);
      fd.append("location", location === "in-person" ? "K-136, Building K" : "Microsoft Teams");
      fd.append("reason", reason);
      fd.append("booked_by", "Student Portal");
      fd.append("colleague_emails", JSON.stringify(colleagueEmails));

      const res = await fetch(`${API_BASE}/advising/appointments/book/`, {
        method: "POST",
        headers: authHeaders(),
        body: fd,
      });
      if (res.ok) {
        toast({ title: "Appointment Requested", description: "Your booking has been submitted and is awaiting confirmation." });
        setSelectedDate(undefined);
        setSelectedTime("");
        setReason("");
        setColleagueEmails([]);
        setAvailableSlots([]);
        fetchAppointments();
        refreshSlotsForSelectedDate();
      } else {
        let errMsg = "Unable to book";
        try {
          const err = await res.json();
          errMsg = err.error || err.message || errMsg;
        } catch { /* non-JSON response */ }
        toast({ title: "Booking Failed", description: errMsg, variant: "destructive" });
      }
    } catch (e) {
      console.error("Booking error:", e);
      toast({ title: "Error", description: "An error occurred while booking", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleCancelAppointment = async () => {
    if (!selectedAppointment) return;
    if (!cancelReason.trim()) {
      toast({ title: "Reason Required", description: "Please provide a cancellation reason", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/advising/appointments/${selectedAppointment.id}/cancel/`, {
        method: "PATCH",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ reason: cancelReason }),
      });
      if (res.ok) {
        toast({ title: "Cancelled", description: "Appointment cancelled successfully" });
        setShowCancelDialog(false);
        setCancelReason("");
        fetchAppointments();
        refreshSlotsForSelectedDate();
      } else {
        let errMsg = "Failed to cancel";
        try {
          const err = await res.json();
          errMsg = err.error || err.message || err.detail || errMsg;
        } catch { /* non-JSON response */ }
        toast({ title: "Cannot Cancel", description: errMsg, variant: "destructive" });
      }
    } catch (e) {
      console.error("Cancel error:", e);
      toast({ title: "Error", description: "An error occurred", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleRescheduleAppointment = async () => {
    if (!selectedAppointment || !rescheduleDate || !rescheduleTime || !rescheduleReason.trim()) {
      toast({ title: "Missing Information", description: "Please fill in all required fields", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/advising/appointments/${selectedAppointment.id}/reschedule/`, {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          date: format(rescheduleDate, "yyyy-MM-dd"),
          time: rescheduleTime,
          duration: parseInt(rescheduleDuration),
          location: rescheduleLocation === "in-person" ? "K-136, Building K" : "Microsoft Teams",
          reschedule_reason: rescheduleReason,
        }),
      });
      if (res.ok) {
        toast({ title: "Reschedule Requested", description: "Your reschedule request has been submitted!" });
        setShowRescheduleDialog(false);
        setRescheduleDate(undefined);
        setRescheduleTime("");
        setRescheduleReason("");
        setRescheduleSlots([]);
        fetchAppointments();
        refreshSlotsForSelectedDate();
      } else {
        const err = await res.json();
        toast({ title: "Reschedule Failed", description: err.error || err.message || "Cannot reschedule", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "An error occurred", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitFeedback = async () => {
    if (!selectedAppointment || feedbackRating === 0) {
      toast({ title: "Rating Required", description: "Please select a rating (1–5 stars)", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/advising/appointments/${selectedAppointment.id}/feedback/`, {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ rating: feedbackRating, comment: feedbackComment }),
      });
      if (res.ok) {
        toast({ title: "Feedback Submitted", description: "Thank you for your feedback!" });
        setShowFeedbackDialog(false);
        setFeedbackRating(0);
        setFeedbackComment("");
        fetchAppointments();
        refreshSlotsForSelectedDate();
      } else {
        const err = await res.json();
        toast({ title: "Error", description: err.message || "Failed to submit feedback", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "An error occurred", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadNotes = async (appointmentId: number) => {
    const res = await fetch(`${API_BASE}/advising/appointments/${appointmentId}/notes/download/`, { headers: authHeaders() });
    if (res.ok) {
      const data = await res.json();
      window.open(toBackendAssetUrl(data.file_url), "_blank");
    } else {
      toast({ title: "Not Available", description: "No meeting notes file is attached", variant: "destructive" });
    }
  };

  const handleAddColleagueEmail = () => {
    if (newColleagueEmail.trim() && newColleagueEmail.includes("@")) {
      setColleagueEmails([...colleagueEmails, newColleagueEmail.trim()]);
      setNewColleagueEmail("");
    } else {
      toast({ title: "Invalid Email", description: "Please enter a valid email address", variant: "destructive" });
    }
  };

  const handleAddWeeklySchedule = async () => {
    if (!newWeeklyStart || !newWeeklyEnd || !newWeeklyName.trim()) {
      toast({ title: "Missing Fields", description: "Please fill in all required fields", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/advising/student-schedule/`, {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          day_of_week: newWeeklyDay,
          start_time: newWeeklyStart,
          end_time: newWeeklyEnd,
          course_name: newWeeklyName,
          is_recurring: true,
          schedule_type: 'class',
        }),
      });
      if (res.ok) {
        toast({ title: "Added", description: "Weekly commitment added successfully" });
        setShowAddWeeklyDialog(false);
        setNewWeeklyDay("Monday");
        setNewWeeklyStart("");
        setNewWeeklyEnd("");
        setNewWeeklyName("");
        fetchWeeklySchedules();
        refreshSlotsForSelectedDate();
      } else {
        toast({ title: "Error", description: "Failed to add schedule", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "An error occurred", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteWeeklySchedule = async (id: number) => {
    try {
      const res = await fetch(`${API_BASE}/advising/student-schedule/${id}/`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      if (res.ok) {
        toast({ title: "Deleted", description: "Schedule entry removed" });
        fetchWeeklySchedules();
        refreshSlotsForSelectedDate();
      }
    } catch {
      toast({ title: "Error", description: "Failed to delete", variant: "destructive" });
    }
  };

  const handleAddOtherCommitment = async () => {
    if (!newOtherStart || !newOtherEnd || !newOtherName.trim()) {
      toast({ title: "Missing Fields", description: "Please fill in all required fields", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/advising/student-schedule/`, {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          day_of_week: newOtherDay,
          start_time: newOtherStart,
          end_time: newOtherEnd,
          course_name: newOtherName,
          is_recurring: true,
          schedule_type: 'other',
        }),
      });
      if (res.ok) {
        toast({ title: "Added", description: "Weekly commitment added successfully" });
        setShowAddOtherDialog(false);
        setNewOtherDay("Monday");
        setNewOtherStart("");
        setNewOtherEnd("");
        setNewOtherName("");
        fetchOtherWeeklyCommitments();
        refreshSlotsForSelectedDate();
      } else {
        toast({ title: "Error", description: "Failed to add commitment", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "An error occurred", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteOtherCommitment = async (id: number) => {
    try {
      const res = await fetch(`${API_BASE}/advising/student-schedule/${id}/`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      if (res.ok) {
        toast({ title: "Deleted", description: "Commitment removed" });
        fetchOtherWeeklyCommitments();
        refreshSlotsForSelectedDate();
      }
    } catch {
      toast({ title: "Error", description: "Failed to delete", variant: "destructive" });
    }
  };

  const handleAddBusySlot = async () => {
    if (!newBusyDate || !newBusyStart || !newBusyEnd || !newBusyName.trim()) {
      toast({ title: "Missing Fields", description: "Please fill in all required fields", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/advising/student-busy-slots/`, {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          date: newBusyDate,
          start_time: newBusyStart,
          end_time: newBusyEnd,
          event_name: newBusyName,
          notes: newBusyNotes,
        }),
      });
      if (res.ok) {
        toast({ title: "Added", description: "One-time event added successfully" });
        setShowAddBusyDialog(false);
        setNewBusyDate("");
        setNewBusyStart("");
        setNewBusyEnd("");
        setNewBusyName("");
        setNewBusyNotes("");
        fetchStudentBusySlots();
        refreshSlotsForSelectedDate();
      } else {
        toast({ title: "Error", description: "Failed to add event", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "An error occurred", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteBusySlot = async (id: number) => {
    try {
      const res = await fetch(`${API_BASE}/advising/student-busy-slots/${id}/`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      if (res.ok) {
        toast({ title: "Deleted", description: "Event removed" });
        fetchStudentBusySlots();
        refreshSlotsForSelectedDate();
      }
    } catch {
      toast({ title: "Error", description: "Failed to delete", variant: "destructive" });
    }
  };

  const handleUploadSchedule = async () => {
    if (!scheduleUploadFile) {
      toast({ title: "No File", description: "Please select a file to upload", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", scheduleUploadFile);
      const res = await fetch(`${API_BASE}/advising/student-schedule/upload/`, {
        method: "POST",
        headers: authHeaders(),
        body: fd,
      });
      if (res.ok) {
        const data = await res.json();
        toast({ title: "Uploaded", description: data.message || "Schedule uploaded successfully!" });
        setShowScheduleUploadDialog(false);
        setScheduleUploadFile(null);
        fetchWeeklySchedules();
        refreshSlotsForSelectedDate();
      } else {
        const err = await res.json();
        toast({ title: "Upload Failed", description: err.error || "Unable to upload", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "An error occurred", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  // =================== RENDER HELPERS ===================

  const getStatusBadge = (statusKey: string) => {
    const cfg = STATUS_CONFIG[statusKey] || STATUS_CONFIG.pending;
    return (
      <Badge className={`${cfg.bg} ${cfg.color} border text-xs font-semibold`}>
        {cfg.label}
      </Badge>
    );
  };

  // =================== COMPUTED VALUES ===================

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const upcomingAppointments = appointments
    .filter((a) => ["pending", "confirmed", "reschedule_pending"].includes(a.status))
    .filter((a) => new Date(a.date) >= today)
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));

  const filteredPastAppointments = appointments
    .filter((a) => ["completed", "cancelled", "absent", "no_show", "rejected"].includes(a.status))
    .filter((a) => !showCompletedOnly || a.status === "completed")
    .filter((a) => !pastFilterMonth || a.date.startsWith(pastFilterMonth))
    .sort((a, b) => {
      const cmp = `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`);
      return pastSortOrder === "asc" ? cmp : -cmp;
    });

  // Build calendar grid for the current calendar month
  const calendarDays = (() => {
    const start = startOfMonth(calendarMonth);
    const end = endOfMonth(calendarMonth);
    const days = eachDayOfInterval({ start, end });
    const startPadding = (getDay(start) + 6) % 7; // Monday-first grid
    return { days, startPadding };
  })();

  const getAppointmentsForDay = (date: Date) =>
    appointments.filter((a) => {
      if (["pending", "reschedule_pending"].includes(a.status) && new Date() >= new Date(`${a.date}T${a.time}`)) return false;
      return isSameDay(parseISO(a.date), date);
    });

  const getCalColor = (apt: { status: string; date: string; time: string }) => {
    if (apt.status === "confirmed" && new Date() >= new Date(`${apt.date}T${apt.time}`))
      return "bg-purple-500";
    return CAL_COLOR[apt.status] || "bg-gray-400";
  };

  // =================== JSX ===================

  return (
    <div className="p-6 space-y-6">
      {/* ── Page Heading ─────────────────────────────────────────────── */}
      <div>
        <h1 className="text-3xl font-display font-bold text-foreground">Advisor Booking</h1>
        <p className="text-muted-foreground mt-1">
          Book and manage appointments with your assigned advisor
        </p>
      </div>

      {/* ── Assigned Advisor Banner ───────────────────────────────────── */}
      {assignedAdvisor && (
        <Card
          className={
            assignedAdvisor.is_on_leave
              ? "border-amber-400 bg-amber-50"
              : "border-green-300 bg-green-50"
          }
        >
          <CardContent className="py-3 px-4">
            {assignedAdvisor.is_on_leave && assignedAdvisor.substitute_advisor ? (
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-amber-800">
                    Your advisor ({assignedAdvisor.original_advisor_name}) is currently on approved leave.
                  </p>
                  <p className="text-sm text-amber-700">
                    You have been redirected to substitute advisor:{" "}
                    <strong>{assignedAdvisor.substitute_advisor.name}</strong> —{" "}
                    {assignedAdvisor.substitute_advisor.department} •{" "}
                    {assignedAdvisor.substitute_advisor.office_location}
                  </p>
                </div>
              </div>
            ) : assignedAdvisor.is_on_leave ? (
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
                <p className="text-sm text-amber-800">
                  Your advisor is currently on leave and no substitute is available. Booking is temporarily
                  unavailable.
                </p>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <User className="w-5 h-5 text-green-700" />
                <p className="text-sm text-green-800">
                  Your assigned advisor:{" "}
                  <strong>{assignedAdvisor.name}</strong> — {assignedAdvisor.department} •{" "}
                  {assignedAdvisor.office_location}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── Tabs ─────────────────────────────────────────────────────── */}
      <Tabs defaultValue="book" className="w-full">
        <TabsList className="grid grid-cols-5 w-full">
          <TabsTrigger value="book">Book Appointment</TabsTrigger>
          <TabsTrigger value="appointments">My Appointments</TabsTrigger>
          <TabsTrigger value="calendar">Calendar View</TabsTrigger>
          <TabsTrigger value="schedule">My Schedule</TabsTrigger>
          <TabsTrigger value="past">Notes &amp; Feedback</TabsTrigger>
        </TabsList>

        {/* ══════════════════════════════════════════════════════════════
            TAB 1 — BOOK APPOINTMENT
        ══════════════════════════════════════════════════════════════ */}
        <TabsContent value="book" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarIcon className="w-5 h-5" />
                Book New Appointment
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {!assignedAdvisor ? (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    No advisor has been assigned to your account. Please contact the registrar's office.
                  </AlertDescription>
                </Alert>
              ) : assignedAdvisor.is_on_leave && !assignedAdvisor.substitute_advisor ? (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    Your advisor is on leave and no substitute is available. Please try again later.
                  </AlertDescription>
                </Alert>
              ) : (
                <>
                  <div className="grid md:grid-cols-[auto_1fr] gap-6">
                    {/* Date Picker */}
                    <div className="space-y-2">
                      <Label>Select Date</Label>
                      <Calendar
                        mode="single"
                        selected={selectedDate}
                        onSelect={(d) => {
                          setSelectedDate(d);
                          setSelectedTime("");
                          setAvailableSlots([]);
                        }}
                        disabled={(date) =>
                          date < new Date(new Date().setHours(0, 0, 0, 0)) ||
                          date.getDay() === 0 ||
                          date.getDay() === 6 ||
                          isHoliday(date)
                        }
                        modifiers={{ holiday: (date) => isHoliday(date) }}
                        modifiersStyles={{ holiday: { color: "#ef4444", fontWeight: "bold" } }}
                        className="rounded-md border"
                      />
                      {selectedDate && isHoliday(selectedDate) && (
                        <p className="text-xs text-red-500">
                          {getHolidayLabel(selectedDate)} — booking unavailable on this date.
                        </p>
                      )}
                    </div>

                    {/* Duration + Time Slots */}
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label>Duration</Label>
                        <Select
                          value={duration}
                          onValueChange={(v) => {
                            setDuration(v);
                            setSelectedTime("");
                            setAvailableSlots([]);
                          }}
                        >
                          <SelectTrigger className="w-36">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="15">15 minutes</SelectItem>
                            <SelectItem value="30">30 minutes</SelectItem>
                            <SelectItem value="45">45 minutes</SelectItem>
                            <SelectItem value="60">60 minutes</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label>Available Time Slots</Label>
                        {!selectedDate ? (
                          <p className="text-sm text-muted-foreground">Select a date to view available slots</p>
                        ) : loadingSlots ? (
                          <p className="text-sm text-muted-foreground animate-pulse">Loading slots…</p>
                        ) : availableSlots.length === 0 ? (
                          <p className="text-sm text-muted-foreground">No available slots for this date</p>
                        ) : (
                          <div className="grid grid-cols-2 gap-2 max-h-52 overflow-y-auto">
                            {availableSlots.map((slot) => (
                              <Button
                                key={slot.time}
                                variant={selectedTime === slot.time ? "default" : "outline"}
                                size="sm"
                                disabled={!slot.available}
                                onClick={() => setSelectedTime(slot.time)}
                                className="justify-start"
                              >
                                <Clock className="w-3 h-3 mr-1" />
                                {slot.time}
                              </Button>
                            ))}
                          </div>
                        )}
                      </div>

                      <Separator />

                      {/* Location */}
                      <div className="space-y-2">
                        <Label>Meeting Location</Label>
                        <Select value={location} onValueChange={setLocation}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="in-person">
                              <span className="flex items-center gap-2">
                                <MapPin className="w-4 h-4" />
                                In-Person (K-136, Building K)
                              </span>
                            </SelectItem>
                            <SelectItem value="online">
                              <span className="flex items-center gap-2">
                                <Info className="w-4 h-4" />
                                Online (Microsoft Teams)
                              </span>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Reason */}
                      <div className="space-y-2">
                        <Label>
                          Reason for Appointment <span className="text-red-500">*</span>
                        </Label>
                        <Textarea
                          placeholder="Describe the purpose of your appointment…"
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          rows={3}
                        />
                      </div>

                      {/* Colleague Emails */}
                      <div className="space-y-2">
                        <Label>Invite Colleagues (Optional)</Label>
                        <div className="flex gap-2">
                          <Input
                            type="email"
                            placeholder="colleague@aurak.ac.ae"
                            value={newColleagueEmail}
                            onChange={(e) => setNewColleagueEmail(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleAddColleagueEmail();
                              }
                            }}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={handleAddColleagueEmail}
                          >
                            <Plus className="w-4 h-4" />
                          </Button>
                        </div>
                        {colleagueEmails.length > 0 && (
                          <div className="flex flex-wrap gap-2 mt-2">
                            {colleagueEmails.map((email, i) => (
                              <Badge key={i} variant="secondary" className="gap-1 pr-1">
                                {email}
                                <button
                                  onClick={() =>
                                    setColleagueEmails(colleagueEmails.filter((_, j) => j !== i))
                                  }
                                  className="ml-1 hover:text-destructive"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>

                      <Button
                        onClick={handleBookAppointment}
                        disabled={loading || !selectedDate || !selectedTime || !reason.trim()}
                        className="w-full"
                        size="lg"
                      >
                        {loading ? "Booking…" : "Book Appointment"}
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ══════════════════════════════════════════════════════════════
            TAB 2 — MY APPOINTMENTS (List View)
        ══════════════════════════════════════════════════════════════ */}
        <TabsContent value="appointments" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ListCheck className="w-5 h-5" />
                My Upcoming Appointments
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Pending, confirmed, and reschedule-pending appointments — sorted chronologically
              </p>
            </CardHeader>
            <CardContent>
              {upcomingAppointments.length === 0 ? (
                <div className="text-center py-10 text-muted-foreground">
                  <CalendarIcon className="w-12 h-12 mx-auto mb-3 opacity-20" />
                  <p>No upcoming appointments</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {upcomingAppointments.map((apt) => {
                    const locked = isWithin15Min(apt);
                    const canAct = ["pending", "confirmed", "reschedule_pending"].includes(apt.status);
                    return (
                      <Card key={apt.id} className="border hover:shadow-sm transition-shadow">
                        <CardContent className="p-4 space-y-2">
                          <div className="flex items-start justify-between gap-4">
                            <div className="space-y-1 flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <User className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                                <span className="font-semibold text-sm">{apt.advisor_name}</span>
                                <span className="text-xs text-muted-foreground hidden sm:inline">
                                  ({apt.advisor_department})
                                </span>
                              </div>
                              <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                                <span className="flex items-center gap-1">
                                  <CalendarIcon className="w-3 h-3" />
                                  {format(parseISO(apt.date), "EEE, MMM dd, yyyy")}
                                </span>
                                <span className="flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {fmtTime(apt.time)} ({apt.duration} min)
                                </span>
                                <span className="flex items-center gap-1">
                                  <MapPin className="w-3 h-3" />
                                  {apt.location}
                                </span>
                              </div>
                              <p className="text-xs text-muted-foreground">
                                Booked by: <span className="font-medium">{apt.booked_by}</span>
                              </p>
                            </div>
                            <div className="flex flex-col items-end gap-2 flex-shrink-0">
                              {getStatusBadge(apt.status)}
                              <div className="flex gap-1 flex-wrap justify-end">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs"
                                  onClick={() => {
                                    setSelectedAppointment(apt);
                                    setShowDetailsDialog(true);
                                  }}
                                >
                                  Details
                                </Button>
                                {canAct && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-xs gap-1"
                                    disabled={locked}
                                    title={locked ? "Modifications locked within 15 min of meeting" : ""}
                                    onClick={() => {
                                      setSelectedAppointment(apt);
                                      setRescheduleDuration(apt.duration.toString());
                                      setRescheduleLocation(
                                        apt.location.toLowerCase().includes("teams") ? "online" : "in-person"
                                      );
                                      setShowRescheduleDialog(true);
                                    }}
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                    Reschedule
                                  </Button>
                                )}
                                {canAct && (
                                  <Button
                                    size="sm"
                                    variant="destructive"
                                    className="h-7 text-xs gap-1"
                                    disabled={locked}
                                    title={locked ? "Modifications locked within 15 min of meeting" : ""}
                                    onClick={() => {
                                      setSelectedAppointment(apt);
                                      setShowCancelDialog(true);
                                    }}
                                  >
                                    <XCircle className="w-3 h-3" />
                                    Cancel
                                  </Button>
                                )}
                              </div>
                              {locked && canAct && (
                                <p className="text-xs text-orange-500 text-right">
                                  Locked — within 15 min of meeting
                                </p>
                              )}
                            </div>
                          </div>
                          <Separator />
                          <p className="text-xs text-muted-foreground line-clamp-2">
                            <span className="font-medium">Reason: </span>
                            {apt.reason}
                          </p>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ══════════════════════════════════════════════════════════════
            TAB 3 — CALENDAR VIEW
        ══════════════════════════════════════════════════════════════ */}
        <TabsContent value="calendar" className="mt-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <CardTitle className="flex items-center gap-2">
                  <CalendarIcon className="w-5 h-5" />
                  Appointment Calendar
                </CardTitle>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setCalendarMonth(subMonths(calendarMonth, 1))}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <span className="font-semibold w-36 text-center text-sm">
                    {format(calendarMonth, "MMMM yyyy")}
                  </span>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setCalendarMonth(addMonths(calendarMonth, 1))}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
              {/* Legend */}
              <div className="flex flex-wrap gap-4 text-xs mt-2">
                {[
                  { label: "Pending / Reschedule Pending", dot: "bg-orange-400" },
                  { label: "Confirmed", dot: "bg-green-500" },
                  { label: "Pending Attendance", dot: "bg-purple-500" },
                  { label: "Completed", dot: "bg-blue-500" },
                  { label: "Cancelled / Rejected", dot: "bg-red-400" },
                  { label: "Absent / No Show", dot: "bg-rose-700" },
                  { label: "Public Holiday", dot: "bg-red-200 border border-red-400" },
                ].map((l) => (
                  <div key={l.label} className="flex items-center gap-1.5">
                    <div className={`w-3 h-3 rounded-full ${l.dot}`} />
                    <span className="text-muted-foreground">{l.label}</span>
                  </div>
                ))}
              </div>
            </CardHeader>
            <CardContent>
              {/* Day headers (Mon–Sun) */}
              <div className="grid grid-cols-7 gap-1 mb-1">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                  <div
                    key={d}
                    className="text-center text-xs font-semibold text-muted-foreground py-1"
                  >
                    {d}
                  </div>
                ))}
              </div>
              {/* Day cells */}
              <div className="grid grid-cols-7 gap-1">
                {/* Start-of-month padding */}
                {Array.from({ length: calendarDays.startPadding }).map((_, i) => (
                  <div key={`pad-${i}`} />
                ))}
                {calendarDays.days.map((day) => {
                  const dayApts = getAppointmentsForDay(day);
                  const isToday = isSameDay(day, new Date());
                  const holiday = publicHolidays.find((h) =>
                    isSameDay(parseISO(h.date), day)
                  );
                  const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                  return (
                    <div
                      key={day.toISOString()}
                      className={`min-h-[80px] p-1 rounded border text-xs
                        ${isToday ? "border-primary bg-primary/5" : "border-border"}
                        ${holiday ? "bg-red-50" : ""}
                        ${isWeekend ? "bg-muted/40" : ""}
                      `}
                    >
                      <div
                        className={`font-semibold text-right mb-0.5 ${
                          isToday ? "text-primary" : ""
                        }`}
                      >
                        {format(day, "d")}
                      </div>
                      {holiday && (
                        <div className="text-red-500 truncate text-[10px] leading-tight">
                          {holiday.label}
                        </div>
                      )}
                      <div className="space-y-0.5 mt-0.5">
                        {dayApts.map((apt) => (
                          <div
                            key={apt.id}
                            className={`${getCalColor(apt)} text-white rounded px-1 truncate cursor-pointer hover:opacity-80 transition-opacity`}
                            title={`${fmtTime(apt.time)} — ${apt.advisor_name} (${apt.status})`}
                            onClick={() => {
                              setSelectedAppointment(apt);
                              setShowDetailsDialog(true);
                            }}
                          >
                            {fmtTime(apt.time)} {apt.advisor_name.split(" ")[0]}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ══════════════════════════════════════════════════════════════
            TAB 4 — MY SCHEDULE
        ══════════════════════════════════════════════════════════════ */}
        <TabsContent value="schedule" className="mt-6 space-y-6">
          {/* Weekly Class Schedule */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <BookOpen className="w-5 h-5" />
                    Weekly Class Schedule
                  </CardTitle>
                  <p className="text-sm text-muted-foreground mt-1">
                    Recurring weekly commitments — used to avoid slot conflicts when booking
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowScheduleUploadDialog(true)}
                    className="gap-1"
                  >
                    <Upload className="w-4 h-4" />
                    Upload CSV/Excel
                  </Button>
                  <Button size="sm" onClick={() => setShowAddWeeklyDialog(true)} className="gap-1">
                    <Plus className="w-4 h-4" />
                    Add Entry
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {weeklySchedules.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">
                  No weekly schedule entries yet
                </p>
              ) : (
                <div className="space-y-3">
                  {DAYS_OF_WEEK.map((day) => {
                    const entries = weeklySchedules.filter((s) => s.day_of_week === day);
                    if (!entries.length) return null;
                    return (
                      <div key={day}>
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                          {day}
                        </p>
                        <div className="space-y-1 pl-3">
                          {entries.map((s) => (
                            <div
                              key={s.id}
                              className="flex items-center justify-between bg-muted/50 rounded-md p-2"
                            >
                              <div className="flex items-center gap-3 text-sm">
                                <Clock className="w-3 h-3 text-muted-foreground" />
                                <span>
                                  {s.start_time} – {s.end_time}
                                </span>
                                {s.course_name && (
                                  <Badge variant="outline" className="text-xs">
                                    {s.course_name}
                                  </Badge>
                                )}
                              </div>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7 text-destructive hover:bg-destructive/10"
                                onClick={() => handleDeleteWeeklySchedule(s.id)}
                              >
                                <Trash2 className="w-3 h-3" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* One-Time Busy Events */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <CalendarIcon className="w-5 h-5" />
                    One-Time Busy Events
                  </CardTitle>
                  <p className="text-sm text-muted-foreground mt-1">
                    Non-recurring events (e.g., club meetings) that block your availability
                  </p>
                </div>
                <Button size="sm" onClick={() => setShowAddBusyDialog(true)} className="gap-1">
                  <Plus className="w-4 h-4" />
                  Add Event
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {studentBusySlots.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">
                  No one-time events added yet
                </p>
              ) : (
                <div className="space-y-2">
                  {[...studentBusySlots]
                    .sort((a, b) => a.date.localeCompare(b.date))
                    .map((slot) => (
                      <div
                        key={slot.id}
                        className="flex items-center justify-between bg-muted/50 rounded-md p-3"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2 text-sm font-medium">
                            <CalendarIcon className="w-3 h-3 text-muted-foreground" />
                            {format(parseISO(slot.date), "EEE, MMM dd, yyyy")}
                          </div>
                          <div className="flex items-center gap-3 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {slot.start_time} – {slot.end_time}
                            </span>
                            <Badge variant="secondary" className="text-xs">
                              {slot.event_name}
                            </Badge>
                          </div>
                          {slot.notes && (
                            <p className="text-xs text-muted-foreground">{slot.notes}</p>
                          )}
                        </div>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-destructive hover:bg-destructive/10"
                          onClick={() => handleDeleteBusySlot(slot.id)}
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Other Weekly Commitments */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <ListCheck className="w-5 h-5" />
                    Other Weekly Commitments
                  </CardTitle>
                  <p className="text-sm text-muted-foreground mt-1">
                    Recurring non-class activities (e.g., Tutoring, Lab Duties) that block your availability
                  </p>
                </div>
                <Button size="sm" onClick={() => setShowAddOtherDialog(true)} className="gap-1">
                  <Plus className="w-4 h-4" />
                  Add Commitment
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {otherWeeklyCommitments.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">
                  No other weekly commitments added yet
                </p>
              ) : (
                <div className="space-y-3">
                  {DAYS_OF_WEEK.map((day) => {
                    const entries = otherWeeklyCommitments.filter((s) => s.day_of_week === day);
                    if (!entries.length) return null;
                    return (
                      <div key={day}>
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                          {day}
                        </p>
                        <div className="space-y-1 pl-3">
                          {entries.map((s) => (
                            <div
                              key={s.id}
                              className="flex items-center justify-between bg-muted/50 rounded-md p-2"
                            >
                              <div className="flex items-center gap-3 text-sm">
                                <Clock className="w-3 h-3 text-muted-foreground" />
                                <span>
                                  {s.start_time} – {s.end_time}
                                </span>
                                {s.course_name && (
                                  <Badge variant="outline" className="text-xs">
                                    {s.course_name}
                                  </Badge>
                                )}
                              </div>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7 text-destructive hover:bg-destructive/10"
                                onClick={() => handleDeleteOtherCommitment(s.id)}
                              >
                                <Trash2 className="w-3 h-3" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ══════════════════════════════════════════════════════════════
            TAB 5 — PAST APPOINTMENTS & FEEDBACK
        ══════════════════════════════════════════════════════════════ */}
        <TabsContent value="past" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Past Appointments &amp; Feedback
              </CardTitle>
              <div className="flex gap-3 mt-3 flex-wrap items-center">
                <div className="flex items-center gap-2">
                  <Label className="text-xs whitespace-nowrap">Filter by month:</Label>
                  <Input
                    type="month"
                    value={pastFilterMonth}
                    onChange={(e) => setPastFilterMonth(e.target.value)}
                    className="w-40 h-8 text-xs"
                  />
                  {pastFilterMonth && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 px-2"
                      onClick={() => setPastFilterMonth("")}
                    >
                      <X className="w-3 h-3" />
                    </Button>
                  )}
                </div>
                <Label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showCompletedOnly}
                    onChange={(e) => setShowCompletedOnly(e.target.checked)}
                    className="h-3.5 w-3.5"
                  />
                  Show Completed Appointments Only
                </Label>
                <Select
                  value={pastSortOrder}
                  onValueChange={(v: "asc" | "desc") => setPastSortOrder(v)}
                >
                  <SelectTrigger className="w-36 h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="desc">Newest First</SelectItem>
                    <SelectItem value="asc">Oldest First</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              {filteredPastAppointments.length === 0 ? (
                <div className="text-center py-10 text-muted-foreground">
                  <FileText className="w-12 h-12 mx-auto mb-3 opacity-20" />
                  <p>No past appointments found</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredPastAppointments.map((apt) => (
                    <Card key={apt.id} className="border">
                      <CardContent className="p-4 space-y-2">
                        <div className="flex items-start justify-between gap-4">
                          <div className="space-y-1 flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <User className="w-4 h-4 text-muted-foreground" />
                              <span className="font-semibold text-sm">{apt.advisor_name}</span>
                            </div>
                            <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <CalendarIcon className="w-3 h-3" />
                                {format(parseISO(apt.date), "EEE, MMM dd, yyyy")}
                              </span>
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {fmtTime(apt.time)} ({apt.duration} min)
                              </span>
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3 h-3" />
                                {apt.location}
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground line-clamp-2">
                              <span className="font-medium">Reason: </span>
                              {apt.reason}
                            </p>
                          </div>
                          <div className="flex flex-col items-end gap-2 flex-shrink-0">
                            {getStatusBadge(apt.status)}
                            <div className="flex gap-2 flex-wrap justify-end">
                              {apt.status === "completed" && apt.meeting_notes_file && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs gap-1"
                                  onClick={() => handleDownloadNotes(apt.id)}
                                >
                                  <Download className="w-3 h-3" />
                                  Notes
                                </Button>
                              )}
                              {apt.status === "completed" && apt.feedback_rating === 0 && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs gap-1"
                                  onClick={() => {
                                    setSelectedAppointment(apt);
                                    setFeedbackRating(0);
                                    setFeedbackComment("");
                                    setShowFeedbackDialog(true);
                                  }}
                                >
                                  <Star className="w-3 h-3" />
                                  Leave Feedback
                                </Button>
                              )}
                              {apt.status === "completed" && apt.feedback_rating > 0 && (
                                <div className="flex items-center gap-1 text-xs text-muted-foreground border rounded px-2 py-1">
                                  <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                                  <span>Rated {apt.feedback_rating}/5</span>
                                  <CheckCircle className="w-3 h-3 text-green-500" />
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                        {apt.advisor_meeting_notes && (
                          <>
                            <Separator />
                            <div>
                              <p className="text-xs font-medium mb-0.5">Meeting Notes:</p>
                              <p className="text-xs text-muted-foreground">{apt.advisor_meeting_notes}</p>
                            </div>
                          </>
                        )}
                        {apt.feedback_comment && apt.feedback_rating > 0 && (
                          <>
                            <Separator />
                            <div>
                              <p className="text-xs font-medium mb-0.5">Your Feedback:</p>
                              <p className="text-xs text-muted-foreground italic">"{apt.feedback_comment}"</p>
                            </div>
                          </>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ══════════════════════════════════════════════════════════════
          DIALOGS
      ══════════════════════════════════════════════════════════════ */}

      {/* Appointment Details Dialog */}
      <Dialog open={showDetailsDialog} onOpenChange={setShowDetailsDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Appointment Details</DialogTitle>
          </DialogHeader>
          {selectedAppointment && (
            <div className="space-y-3 text-sm">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Status</span>
                {getStatusBadge(selectedAppointment.status)}
              </div>
              <Separator />
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 text-muted-foreground" />
                  <span>{selectedAppointment.advisor_name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <CalendarIcon className="w-4 h-4 text-muted-foreground" />
                  <span>{format(parseISO(selectedAppointment.date), "MMMM dd, yyyy")}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-muted-foreground" />
                  <span>
                    {fmtTime(selectedAppointment.time)} ({selectedAppointment.duration} minutes)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-muted-foreground" />
                  <span>{selectedAppointment.location}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Info className="w-4 h-4 text-muted-foreground" />
                  <span className="text-muted-foreground">
                    Booked by: {selectedAppointment.booked_by}
                  </span>
                </div>
              </div>
              <Separator />
              <div>
                <p className="font-medium mb-1">Reason</p>
                <p className="text-muted-foreground">{selectedAppointment.reason}</p>
              </div>
              {selectedAppointment.advisor_meeting_notes && (
                <>
                  <Separator />
                  <div>
                    <p className="font-medium mb-1">Meeting Notes</p>
                    <p className="text-muted-foreground">{selectedAppointment.advisor_meeting_notes}</p>
                  </div>
                </>
              )}
              {selectedAppointment.colleague_emails &&
                selectedAppointment.colleague_emails.length > 0 && (
                  <>
                    <Separator />
                    <div>
                      <p className="font-medium mb-1">Invited Colleagues</p>
                      <div className="flex flex-wrap gap-1">
                        {selectedAppointment.colleague_emails.map((e, i) => (
                          <Badge key={i} variant="secondary" className="text-xs">
                            {e}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </>
                )}
            </div>
          )}
          <DialogFooter className="gap-2 flex-wrap">
            {selectedAppointment?.status === "completed" &&
              selectedAppointment?.meeting_notes_file && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDownloadNotes(selectedAppointment.id)}
                  className="gap-1"
                >
                  <Download className="w-4 h-4" />
                  Download Notes
                </Button>
              )}
            <Button variant="outline" onClick={() => setShowDetailsDialog(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Dialog */}
      <Dialog
        open={showCancelDialog}
        onOpenChange={(open) => {
          setShowCancelDialog(open);
          if (!open) setCancelReason("");
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Appointment</DialogTitle>
            <DialogDescription>
              Please provide a reason for cancellation. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>
              Cancellation Reason <span className="text-red-500">*</span>
            </Label>
            <Textarea
              placeholder="Explain why you need to cancel this appointment…"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowCancelDialog(false);
                setCancelReason("");
              }}
            >
              Keep Appointment
            </Button>
            <Button
              variant="destructive"
              onClick={handleCancelAppointment}
              disabled={loading || !cancelReason.trim()}
            >
              {loading ? "Cancelling…" : "Confirm Cancellation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reschedule Dialog */}
      <Dialog
        open={showRescheduleDialog}
        onOpenChange={(open) => {
          setShowRescheduleDialog(open);
          if (!open) {
            setRescheduleDate(undefined);
            setRescheduleTime("");
            setRescheduleReason("");
            setRescheduleSlots([]);
          }
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Reschedule Appointment</DialogTitle>
            <DialogDescription>
              Select a new date, time, duration, and location. A reason is required.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>New Duration</Label>
                <Select
                  value={rescheduleDuration}
                  onValueChange={(v) => {
                    setRescheduleDuration(v);
                    setRescheduleTime("");
                    setRescheduleSlots([]);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="15">15 minutes</SelectItem>
                    <SelectItem value="30">30 minutes</SelectItem>
                    <SelectItem value="45">45 minutes</SelectItem>
                    <SelectItem value="60">60 minutes</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>New Location</Label>
                <Select value={rescheduleLocation} onValueChange={setRescheduleLocation}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="in-person">In-Person (K-136, Building K)</SelectItem>
                    <SelectItem value="online">Online (Microsoft Teams)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>New Date</Label>
                <Calendar
                  mode="single"
                  selected={rescheduleDate}
                  onSelect={(d) => {
                    setRescheduleDate(d);
                    setRescheduleTime("");
                    setRescheduleSlots([]);
                  }}
                  disabled={(date) =>
                    date < new Date(new Date().setHours(0, 0, 0, 0)) ||
                    date.getDay() === 0 ||
                    date.getDay() === 6 ||
                    isHoliday(date)
                  }
                  className="rounded-md border"
                />
              </div>
              <div className="space-y-2">
                <Label>Available Slots</Label>
                {!rescheduleDate ? (
                  <p className="text-sm text-muted-foreground">Select a date first</p>
                ) : loadingSlots ? (
                  <p className="text-sm text-muted-foreground animate-pulse">Loading…</p>
                ) : rescheduleSlots.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No slots available</p>
                ) : (
                  <div className="grid grid-cols-2 gap-2 max-h-[280px] overflow-y-auto">
                    {rescheduleSlots.map((slot) => (
                      <Button
                        key={slot.time}
                        variant={rescheduleTime === slot.time ? "default" : "outline"}
                        size="sm"
                        disabled={!slot.available}
                        onClick={() => setRescheduleTime(slot.time)}
                      >
                        {slot.time}
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="space-y-2">
              <Label>
                Reason for Rescheduling <span className="text-red-500">*</span>
              </Label>
              <Textarea
                placeholder="Explain why you need to reschedule…"
                value={rescheduleReason}
                onChange={(e) => setRescheduleReason(e.target.value)}
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRescheduleDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleRescheduleAppointment}
              disabled={loading || !rescheduleDate || !rescheduleTime || !rescheduleReason.trim()}
            >
              {loading ? "Submitting…" : "Submit Reschedule Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Feedback Dialog */}
      <Dialog open={showFeedbackDialog} onOpenChange={setShowFeedbackDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Leave Feedback</DialogTitle>
            <DialogDescription>
              Rate your advising session to help us improve the service.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>
                Rating <span className="text-red-500">*</span>
              </Label>
              <div className="flex gap-2 justify-center py-3">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    onClick={() => setFeedbackRating(star)}
                    className="transition-transform hover:scale-110"
                  >
                    <Star
                      className={`w-9 h-9 ${
                        star <= feedbackRating
                          ? "fill-yellow-400 text-yellow-400"
                          : "text-gray-300"
                      }`}
                    />
                  </button>
                ))}
              </div>
              {feedbackRating > 0 && (
                <p className="text-sm text-center text-muted-foreground">
                  {["Poor", "Fair", "Good", "Very Good", "Excellent"][feedbackRating - 1]}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Comments (Optional)</Label>
              <Textarea
                placeholder="Share your experience with this advising session…"
                value={feedbackComment}
                onChange={(e) => setFeedbackComment(e.target.value)}
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowFeedbackDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSubmitFeedback}
              disabled={loading || feedbackRating === 0}
            >
              {loading ? "Submitting…" : "Submit Feedback"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Weekly Schedule Dialog */}
      <Dialog open={showAddWeeklyDialog} onOpenChange={setShowAddWeeklyDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Weekly Commitment</DialogTitle>
            <DialogDescription>
              Add a recurring weekly class or activity to block your availability.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Day of Week</Label>
              <Select value={newWeeklyDay} onValueChange={setNewWeeklyDay}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DAYS_OF_WEEK.map((d) => (
                    <SelectItem key={d} value={d}>
                      {d}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>
                  Start Time <span className="text-red-500">*</span>
                </Label>
                <Input
                  type="time"
                  value={newWeeklyStart}
                  onChange={(e) => setNewWeeklyStart(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>
                  End Time <span className="text-red-500">*</span>
                </Label>
                <Input
                  type="time"
                  value={newWeeklyEnd}
                  onChange={(e) => setNewWeeklyEnd(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>
                Activity / Course Name <span className="text-red-500">*</span>
              </Label>
              <Input
                placeholder="e.g., CS101 Lecture, Peer Tutoring"
                value={newWeeklyName}
                onChange={(e) => setNewWeeklyName(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddWeeklyDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddWeeklySchedule} disabled={loading}>
              Add
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add One-Time Busy Event Dialog */}
      <Dialog open={showAddBusyDialog} onOpenChange={setShowAddBusyDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add One-Time Event</DialogTitle>
            <DialogDescription>
              Block a specific date/time range for a non-recurring event.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>
                Date <span className="text-red-500">*</span>
              </Label>
              <Input
                type="date"
                value={newBusyDate}
                onChange={(e) => setNewBusyDate(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>
                  Start Time <span className="text-red-500">*</span>
                </Label>
                <Input
                  type="time"
                  value={newBusyStart}
                  onChange={(e) => setNewBusyStart(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>
                  End Time <span className="text-red-500">*</span>
                </Label>
                <Input
                  type="time"
                  value={newBusyEnd}
                  onChange={(e) => setNewBusyEnd(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>
                Event Name <span className="text-red-500">*</span>
              </Label>
              <Input
                placeholder="e.g., Club Meeting, Lab Session, Workshop"
                value={newBusyName}
                onChange={(e) => setNewBusyName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Notes (Optional)</Label>
              <Textarea
                placeholder="Any additional details…"
                value={newBusyNotes}
                onChange={(e) => setNewBusyNotes(e.target.value)}
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddBusyDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddBusySlot} disabled={loading}>
              Add Event
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Other Weekly Commitment Dialog */}
      <Dialog open={showAddOtherDialog} onOpenChange={setShowAddOtherDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Other Weekly Commitment</DialogTitle>
            <DialogDescription>
              Add a recurring weekly activity (e.g., Tutoring, Lab Duties) to block your availability.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Day of Week</Label>
              <Select value={newOtherDay} onValueChange={setNewOtherDay}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DAYS_OF_WEEK.map((d) => (
                    <SelectItem key={d} value={d}>
                      {d}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>
                  Start Time <span className="text-red-500">*</span>
                </Label>
                <Input
                  type="time"
                  value={newOtherStart}
                  onChange={(e) => setNewOtherStart(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>
                  End Time <span className="text-red-500">*</span>
                </Label>
                <Input
                  type="time"
                  value={newOtherEnd}
                  onChange={(e) => setNewOtherEnd(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>
                Activity Name <span className="text-red-500">*</span>
              </Label>
              <Input
                placeholder="e.g., Peer Tutoring, TA Session, Lab Duty"
                value={newOtherName}
                onChange={(e) => setNewOtherName(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddOtherDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddOtherCommitment} disabled={loading}>
              Add Commitment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Schedule Upload Dialog */}
      <Dialog
        open={showScheduleUploadDialog}
        onOpenChange={(open) => {
          setShowScheduleUploadDialog(open);
          if (!open) setScheduleUploadFile(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upload Class Schedule</DialogTitle>
            <DialogDescription>
              Upload your schedule as Excel (.xlsx, .xls) or CSV. Required columns: Day, Start Time,
              End Time. Optional: Course Name.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="border-2 border-dashed border-muted-foreground/30 rounded-lg p-8 text-center">
              <Input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => setScheduleUploadFile(e.target.files?.[0] || null)}
                className="hidden"
                id="schedule-file-upload"
              />
              <label
                htmlFor="schedule-file-upload"
                className="cursor-pointer flex flex-col items-center gap-2"
              >
                <Upload className="w-10 h-10 text-muted-foreground/50" />
                <p className="text-sm font-medium">
                  {scheduleUploadFile ? scheduleUploadFile.name : "Click to select file"}
                </p>
                <p className="text-xs text-muted-foreground">Excel (.xlsx, .xls) or CSV</p>
              </label>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs text-blue-800 space-y-1">
              <p className="font-semibold">Required columns:</p>
              <p>• Day — Monday, Tuesday, Wednesday, Thursday, Friday</p>
              <p>• Start Time — 09:00 (HH:MM format)</p>
              <p>• End Time — 10:30 (HH:MM format)</p>
              <p>• Course Name (optional)</p>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowScheduleUploadDialog(false);
                setScheduleUploadFile(null);
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleUploadSchedule}
              disabled={loading || !scheduleUploadFile}
            >
              {loading ? "Uploading…" : "Upload Schedule"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdvisorBooking;


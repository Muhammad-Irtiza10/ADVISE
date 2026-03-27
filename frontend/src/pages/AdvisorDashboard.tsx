import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  ClipboardList,
  Calendar as CalendarIcon,
  Clock,
  User,
  MapPin,
  FileText,
  Check,
  X,
  Upload,
  AlertCircle,
  CheckCircle,
  XCircle,
  UserPlus,
  Plane,
  Plus,
  Download,
  Trash2,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Star,
  Info,
  Lock,
  Unlock,
  UserCheck,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  format,
  parseISO,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  getDay,
  isSameDay,
  addMonths,
  subMonths,
} from "date-fns";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface Appointment {
  id: number;
  student_name: string;
  student_email: string;
  student_id_number: string;
  date: string;
  time: string;
  duration: number;
  status: string;
  reason: string;
  location: string;
  advisor_meeting_notes?: string;
  meeting_notes_file?: string;
  feedback_rating: number;
  rejection_reason?: string;
  booked_by: string;
  colleague_emails?: string[];
  created_at: string;
}

interface BusySlot {
  id: number;
  date: string;
  start_time: string;
  end_time: string;
  event_type: string;
  notes?: string;
}

interface WorkingHours {
  start_time: string;
  end_time: string;
  is_locked: boolean;
  week_number: number;
}

interface Leave {
  id: number;
  start_date: string;
  end_date: string;
  reason: string;
  status: string;
  total_days: number;
  substitute_name?: string;
}

interface AdvisorBasic {
  id: number;
  name: string;
  department: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<string, { label: string; bg: string; text: string; border: string }> = {
  pending:             { label: "Pending",             bg: "bg-orange-100",  text: "text-orange-800",  border: "border-orange-300"  },
  reschedule_pending:  { label: "Reschedule Pending",  bg: "bg-amber-100",   text: "text-amber-800",   border: "border-amber-300"   },
  confirmed:           { label: "Confirmed",           bg: "bg-green-100",   text: "text-green-800",   border: "border-green-300"   },
  pending_attendance:  { label: "Pending Attendance",  bg: "bg-purple-100",  text: "text-purple-800",  border: "border-purple-300"  },
  completed:           { label: "Completed",           bg: "bg-blue-100",    text: "text-blue-800",    border: "border-blue-300"    },
  absent:              { label: "Absent",              bg: "bg-red-100",     text: "text-red-800",     border: "border-red-300"     },
  cancelled:           { label: "Cancelled",           bg: "bg-gray-100",    text: "text-gray-600",    border: "border-gray-300"    },
  rejected:            { label: "Rejected",            bg: "bg-rose-100",    text: "text-rose-800",    border: "border-rose-300"    },
};

const CAL_COLOR: Record<string, string> = {
  pending:             "bg-orange-400",
  reschedule_pending:  "bg-amber-400",
  confirmed:           "bg-green-500",
  pending_attendance:  "bg-purple-500",
  completed:           "bg-blue-500",
  absent:              "bg-red-500",
  cancelled:           "bg-gray-400",
  rejected:            "bg-rose-400",
};

const ALL_STATUSES = Object.keys(STATUS_CONFIG);

// ─────────────────────────────────────────────────────────────────────────────
// BookSlotPicker – shows available time slots for a given date/duration
// ─────────────────────────────────────────────────────────────────────────────

interface BookSlotPickerProps {
  date: string;
  duration: number;
  studentEmail: string;
  selectedTime: string;
  onSelect: (time: string) => void;
  authHeaders: () => Record<string, string>;
  API_BASE: string;
  advisorId?: number | null;
}

const BookSlotPicker = ({
  date,
  duration,
  studentEmail,
  selectedTime,
  onSelect,
  authHeaders,
  API_BASE,
  advisorId,
}: BookSlotPickerProps) => {
  const [slots, setSlots] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!date || !advisorId) return;
    setLoading(true);
    setSlots([]);
    const params = new URLSearchParams({
      advisor_id: String(advisorId),
      date,
      duration: String(duration),
    });
    if (studentEmail) params.set("student_email", studentEmail);
    fetch(
      `${API_BASE}/advising/available-slots/?${params.toString()}`,
      { headers: authHeaders() }
    )
      .then((r) => (r.ok ? r.json() : Promise.reject(r)))
      .then((data) => setSlots(data.slots || []))
      .catch(() => setSlots([]))
      .finally(() => setLoading(false));
  }, [date, duration, advisorId, studentEmail]);

  if (!advisorId) return null;

  if (loading)
    return <p className="text-sm text-muted-foreground py-2">Loading available slots…</p>;

  if (slots.length === 0)
    return <p className="text-sm text-muted-foreground py-2">No available slots for this date.</p>;

  return (
    <div className="space-y-1.5">
      <label className="text-sm font-medium">Available Time Slots</label>
      <div className="flex flex-wrap gap-2">
        {slots.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => onSelect(t)}
            className={`px-3 py-1 rounded-md border text-sm transition-colors ${
              selectedTime === t
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background hover:bg-accent border-input"
            }`}
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

const AdvisorDashboard = () => {
  const { toast } = useToast();

  // ── data ──────────────────────────────────────────────────────────────────
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [busySlots, setBusySlots] = useState<BusySlot[]>([]);
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [allAdvisors, setAllAdvisors] = useState<AdvisorBasic[]>([]);
  const [weeklyHours, setWeeklyHours] = useState<WorkingHours>({
    start_time: "09:00",
    end_time: "16:00",
    is_locked: false,
    week_number: 0,
  });
  const [loadingData, setLoadingData] = useState(true);
  const [loading, setLoading] = useState(false);

  // ── filter / sort ──────────────────────────────────────────────────────────
  const [filterStatus, setFilterStatus] = useState("all");

  // ── selected appointment & dialogs ────────────────────────────────────────
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [showDetailsDialog,    setShowDetailsDialog]    = useState(false);
  const [showApproveDialog,    setShowApproveDialog]    = useState(false);
  const [showRejectDialog,     setShowRejectDialog]     = useState(false);
  const [showAttendanceDialog, setShowAttendanceDialog] = useState(false);
  const [showCancelDialog,     setShowCancelDialog]     = useState(false);

  const [rejectionReason,  setRejectionReason]  = useState("");
  const [attendanceStatus, setAttendanceStatus] = useState<"completed" | "absent">("completed");
  const [meetingNotes,     setMeetingNotes]     = useState("");
  const [notesFile,        setNotesFile]        = useState<File | null>(null);
  const [cancelReason,     setCancelReason]     = useState("");

  // ── book for student ──────────────────────────────────────────────────────
  const [bookStudentName,    setBookStudentName]    = useState("");
  const [bookStudentEmail,   setBookStudentEmail]   = useState("");
  const [bookStudentId,      setBookStudentId]      = useState("");
  const [bookDate,           setBookDate]           = useState("");
  const [bookTime,           setBookTime]           = useState("");
  const [bookDuration,       setBookDuration]       = useState("30");
  const [bookLocation,       setBookLocation]       = useState("K-136, Building K");
  const [bookReason,         setBookReason]         = useState("");
  const [additionalEmails,   setAdditionalEmails]   = useState<string[]>([]);
  const [newAdditionalEmail, setNewAdditionalEmail] = useState("");

  // ── working hours ─────────────────────────────────────────────────────────
  const [startTime,   setStartTime]   = useState("09:00");
  const [endTime,     setEndTime]     = useState("16:00");
  const [hoursLocked, setHoursLocked] = useState(false);
  const [savingHours, setSavingHours] = useState(false);

  // ── busy slot form ────────────────────────────────────────────────────────
  const [newBusyDate,      setNewBusyDate]      = useState("");
  const [newBusyStart,     setNewBusyStart]     = useState("");
  const [newBusyEnd,       setNewBusyEnd]       = useState("");
  const [newBusyEventType, setNewBusyEventType] = useState("");
  const [newBusyNotes,     setNewBusyNotes]     = useState("");

  // ── leave ─────────────────────────────────────────────────────────────────
  const [leaveStart,    setLeaveStart]    = useState("");
  const [leaveEnd,      setLeaveEnd]      = useState("");
  const [leaveReason,   setLeaveReason]   = useState("");
  const [substituteId,  setSubstituteId]  = useState("");

  // ── calendar ──────────────────────────────────────────────────────────────
  const [calMonth, setCalMonth] = useState(new Date());

  // ── notes filter ──────────────────────────────────────────────────────────
  const [notesMonthFilter,   setNotesMonthFilter]   = useState("");
  const [notesStudentFilter, setNotesStudentFilter] = useState("");
  const [notesSortAsc,       setNotesSortAsc]       = useState(false);
  const [leaveDaysUsed,      setLeaveDaysUsed]      = useState(0);

  const API_BASE = "http://localhost:8000/api";
  const authHeaders = useCallback(
    () => ({ Authorization: `Bearer ${localStorage.getItem("access_token")}` }),
    []
  );
  const fmtTime = (t?: string) => (t ? t.slice(0, 5) : "--:--");

  // ─────────────────────────────────────────────────────────────────────────
  // Lifecycle
  // ─────────────────────────────────────────────────────────────────────────

  useEffect(() => {
    const runRsvpSync = () => {
      fetch(`${API_BASE}/advising/rsvp/sync/`, {
        method: "POST",
        headers: authHeaders(),
      })
        .then((r) => r.json())
        .then((d) => {
          console.log(
            `[RSVP] processed=${d.processed} accepted=${d.accepted} declined=${d.declined}`
          );
          if ((d.accepted || 0) > 0 || (d.declined || 0) > 0) {
            fetchAppointments().catch(() => {});
          }
        })
        .catch(() => {});
    };

    Promise.all([
      fetchAppointments(),
      fetchWorkingHours(),
      fetchBusySlots(),
      fetchLeaves(),
      fetchAllAdvisors(),
    ]).finally(() => setLoadingData(false));

    // Trigger automated reminder emails for upcoming confirmed appointments
    fetch(`${API_BASE}/advising/reminders/trigger/`, {
      method: "POST",
      headers: authHeaders(),
    })
      .then((r) => r.json())
      .then((d) => console.log("[Reminders]", d.message))
      .catch(() => {});

    // Initial and periodic RSVP sync so Outlook responses are applied quickly.
    runRsvpSync();
    const rsvpSyncInterval = window.setInterval(runRsvpSync, 30000);

    return () => {
      window.clearInterval(rsvpSyncInterval);
    };
  }, [authHeaders]);

  // ─────────────────────────────────────────────────────────────────────────
  // Fetch helpers
  // ─────────────────────────────────────────────────────────────────────────

  const fetchAppointments = async () => {
    try {
      const res = await fetch(`${API_BASE}/advising/advisor/appointments/`, {
        headers: authHeaders(),
      });
      if (res.ok) setAppointments(await res.json());
    } catch (e) {
      console.error("fetchAppointments:", e);
    }
  };

  const fetchWorkingHours = async () => {
    try {
      const res = await fetch(`${API_BASE}/advising/advisor/settings/`, {
        headers: authHeaders(),
      });
      if (res.ok) {
        const d = await res.json();
        setStartTime(d.start_time?.slice(0, 5) || "09:00");
        setEndTime(d.end_time?.slice(0, 5) || "16:00");
        setHoursLocked(d.is_locked || false);
        setWeeklyHours(d);
      }
    } catch (e) {
      console.error("fetchWorkingHours:", e);
    }
  };

  const fetchBusySlots = async () => {
    try {
      const res = await fetch(`${API_BASE}/advising/advisor/busy-slots/list/`, {
        headers: authHeaders(),
      });
      if (res.ok) setBusySlots(await res.json());
    } catch (e) {
      console.error("fetchBusySlots:", e);
    }
  };

  const fetchLeaves = async () => {
    try {
      const res = await fetch(`${API_BASE}/advising/advisor/leaves/`, {
        headers: authHeaders(),
      });
      if (res.ok) {
        const data: Leave[] = await res.json();
        setLeaves(data);
        const year = new Date().getFullYear().toString();
        const used = data
          .filter((l) => ["approved", "pending"].includes(l.status) && l.start_date?.startsWith(year))
          .reduce((sum, l) => sum + (l.total_days || 0), 0);
        setLeaveDaysUsed(used);
      }
    } catch (e) {
      console.error("fetchLeaves:", e);
    }
  };

  const fetchAllAdvisors = async () => {
    try {
      const res = await fetch(`${API_BASE}/advising/advisors/`, { headers: authHeaders() });
      if (res.ok) setAllAdvisors(await res.json());
    } catch (e) {
      console.error("fetchAllAdvisors:", e);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Computed values
  // ─────────────────────────────────────────────────────────────────────────

  const todayStr = new Date().toISOString().split("T")[0];
  const isPastTime = (apt: Appointment) => new Date() >= new Date(`${apt.date}T${apt.time}`);

  const pendingCount = appointments.filter((a) =>
    ["pending", "reschedule_pending"].includes(a.status) && !isPastTime(a)
  ).length;
  const todayCount = appointments.filter(
    (a) => a.date === todayStr && a.status === "confirmed"
  ).length;
  const pendingAttendanceCount = appointments.filter(
    (a) => a.status === "pending_attendance"
  ).length;

  // Requests tab: only pending/reschedule_pending where the appointment datetime has not yet passed
  const pendingRequests = appointments.filter((a) =>
    ["pending", "reschedule_pending"].includes(a.status) && !isPastTime(a)
  );
  const filteredRequests = filterStatus && filterStatus !== "all"
    ? pendingRequests.filter((a) => a.status === filterStatus)
    : pendingRequests;

  const upcomingConfirmed = appointments
    .filter((a) => a.status === "confirmed" && !isPastTime(a))
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));

  const attendanceRequired = appointments
    .filter((a) => a.status === "confirmed" && isPastTime(a))
    .sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));

  const completedWithNotes = appointments.filter((a) => a.status === "completed");
  const filteredNotes = completedWithNotes
    .filter(
      (a) =>
        !notesStudentFilter ||
        a.student_name.toLowerCase().includes(notesStudentFilter.toLowerCase())
    )
    .filter((a) => !notesMonthFilter || a.date.startsWith(notesMonthFilter))
    .sort((a, b) =>
      notesSortAsc ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)
    );

  const calDays = eachDayOfInterval({
    start: startOfMonth(calMonth),
    end: endOfMonth(calMonth),
  });
  const calStartPad = (getDay(startOfMonth(calMonth)) + 6) % 7;
  const getAptsForDay = (d: Date) =>
    appointments.filter((a) => {
      if (["pending", "reschedule_pending"].includes(a.status) && isPastTime(a)) return false;
      return isSameDay(parseISO(a.date), d);
    });

  const newLeaveDays =
    leaveStart && leaveEnd
      ? Math.max(
          0,
          Math.floor(
            (new Date(leaveEnd).getTime() - new Date(leaveStart).getTime()) / 86400000
          ) + 1
        )
      : 0;
  const leaveDaysRemaining = 14 - leaveDaysUsed;

  // ─────────────────────────────────────────────────────────────────────────
  // Actions
  // ─────────────────────────────────────────────────────────────────────────

  const handleApprove = async () => {
    if (!selectedAppointment) return;
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}/advising/advisor/appointments/${selectedAppointment.id}/approve/`,
        { method: "PATCH", headers: authHeaders() }
      );
      if (res.ok) {
        toast({ title: "Approved", description: "Appointment confirmed — student notified." });
        setShowApproveDialog(false);
        fetchAppointments();
      } else {
        const err = await res.json();
        toast({ title: "Error", description: err.message || "Failed to approve", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Network error", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async () => {
    if (!selectedAppointment) return;
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}/advising/advisor/appointments/${selectedAppointment.id}/reject/`,
        {
          method: "PATCH",
          headers: { ...authHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify({ reason: rejectionReason }),
        }
      );
      if (res.ok) {
        toast({ title: "Rejected", description: "Student notified of rejection." });
        setShowRejectDialog(false);
        setRejectionReason("");
        fetchAppointments();
      } else {
        const err = await res.json();
        toast({ title: "Error", description: err.message || "Failed to reject", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Network error", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAttendance = async () => {
    if (!selectedAppointment) return;
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("status", attendanceStatus);
      fd.append("notes", meetingNotes);
      if (notesFile) fd.append("notes_file", notesFile);

      const res = await fetch(
        `${API_BASE}/advising/advisor/appointments/${selectedAppointment.id}/mark-attendance/`,
        { method: "POST", headers: authHeaders(), body: fd }
      );
      if (res.ok) {
        toast({
          title: attendanceStatus === "completed" ? "Marked Completed" : "Marked Absent",
          description: attendanceStatus === "completed" ? "Meeting notes saved." : "Student marked absent.",
        });
        setShowAttendanceDialog(false);
        setMeetingNotes("");
        setNotesFile(null);
        fetchAppointments();
      } else {
        const err = await res.json();
        toast({ title: "Error", description: err.error || "Failed", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Network error", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleCancelAppointment = async () => {
    if (!selectedAppointment || !cancelReason.trim()) {
      toast({ title: "Reason Required", description: "Please provide a cancellation reason.", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}/advising/advisor/appointments/${selectedAppointment.id}/cancel/`,
        {
          method: "POST",
          headers: { ...authHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify({ reason: cancelReason }),
        }
      );
      if (res.ok) {
        toast({ title: "Cancelled", description: "Appointment cancelled — student notified." });
        setShowCancelDialog(false);
        setCancelReason("");
        fetchAppointments();
      } else {
        const err = await res.json();
        toast({ title: "Error", description: err.error || "Failed", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Network error", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleBookForStudent = async () => {
    if (!bookStudentEmail || !bookDate || !bookTime || !bookReason.trim()) {
      toast({ title: "Missing Fields", description: "Please fill in all required fields.", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/advising/advisor/book-for-student/`, {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          student_name: bookStudentName,
          student_id: bookStudentId,
          student_email: bookStudentEmail,
          date: bookDate,
          time: bookTime,
          duration: parseInt(bookDuration),
          location: bookLocation,
          reason: bookReason,
          additional_students: additionalEmails,
        }),
      });
      if (res.ok) {
        toast({ title: "Booked!", description: "Appointment created and student notified." });
        setBookStudentName(""); setBookStudentEmail(""); setBookStudentId("");
        setBookDate(""); setBookTime(""); setBookReason("");
        setAdditionalEmails([]);
        // Fetch appointments asynchronously, don't let errors propagate
        fetchAppointments().catch(err => console.error("Failed to refresh appointments:", err));
      } else {
        const err = await res.json();
        toast({ title: "Booking Failed", description: err.error || "Unable to book", variant: "destructive" });
      }
    } catch (error) {
      console.error("Booking error:", error);
      toast({ title: "Error", description: "Network error", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveWorkingHours = async () => {
    setSavingHours(true);
    try {
      const res = await fetch(`${API_BASE}/advising/advisor/settings/`, {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ start_time: startTime, end_time: endTime, lock: hoursLocked }),
      });
      if (res.ok) {
        toast({ title: "Saved", description: "Working hours updated." });
        fetchWorkingHours();
      } else {
        const err = await res.json();
        toast({ title: "Error", description: err.error || "Failed to save", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Network error", variant: "destructive" });
    } finally {
      setSavingHours(false);
    }
  };

  const handleAddBusySlot = async () => {
    if (!newBusyDate || !newBusyStart || !newBusyEnd || !newBusyEventType.trim()) {
      toast({ title: "Missing Fields", description: "Date, start time, end time and event type are required.", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/advising/advisor/busy-slots/`, {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          date: newBusyDate,
          start_time: newBusyStart,
          end_time: newBusyEnd,
          event_type: newBusyEventType,
          notes: newBusyNotes,
        }),
      });
      if (res.ok) {
        toast({ title: "Added", description: "Busy slot blocked." });
        setNewBusyDate(""); setNewBusyStart(""); setNewBusyEnd("");
        setNewBusyEventType(""); setNewBusyNotes("");
        fetchBusySlots();
      } else {
        const err = await res.json();
        toast({ title: "Error", description: err.error || "Failed", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Network error", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteBusySlot = async (slotId: number) => {
    try {
      const res = await fetch(`${API_BASE}/advising/advisor/busy-slots/${slotId}/`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      if (res.ok) {
        toast({ title: "Deleted", description: "Busy slot removed." });
        fetchBusySlots();
      } else {
        toast({ title: "Error", description: "Failed to delete", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Network error", variant: "destructive" });
    }
  };

  const handleApplyLeave = async () => {
    if (!leaveStart || !leaveEnd) {
      toast({ title: "Missing Fields", description: "Start date, end date and reason are required.", variant: "destructive" });
      return;
    }
    if (newLeaveDays > leaveDaysRemaining) {
      toast({
        title: "Leave Cap Exceeded",
        description: `Requesting ${newLeaveDays} days but only ${leaveDaysRemaining} remaining from the 14-day annual cap.`,
        variant: "destructive",
      });
      return;
    }
    setLoading(true);
    try {
      const body: Record<string, string> = {
        start_date: leaveStart,
        end_date: leaveEnd,
        reason: leaveReason,
      };
      if (substituteId && substituteId !== "none") body.substitute_advisor_id = substituteId;

      const res = await fetch(`${API_BASE}/advising/advisor/leaves/`, {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        toast({ title: "Submitted", description: "Leave application recorded." });
        setLeaveStart(""); setLeaveEnd(""); setLeaveReason(""); setSubstituteId("");
        fetchLeaves();
      } else {
        const err = await res.json();
        toast({ title: "Error", description: err.error || "Failed", variant: "destructive" });
      }
    } catch {
      toast({ title: "Error", description: "Network error", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadNotes = async (appointmentId: number) => {
    const url = `${API_BASE}/advising/appointments/${appointmentId}/notes/download/`;
    try {
      const res = await fetch(url, { headers: authHeaders() });
      const data = await res.json();

      if (!res.ok) {
        toast({
          title: "Download Failed",
          description: data.error || "Unable to download meeting notes.",
          variant: "destructive",
        });
        return;
      }

      const fileUrlRaw = data.file_url as string | undefined;
      if (!fileUrlRaw) {
        toast({
          title: "Download Failed",
          description: "No file URL returned for this meeting note.",
          variant: "destructive",
        });
        return;
      }

      const apiOrigin = new URL(API_BASE).origin;
      const finalUrl = fileUrlRaw.startsWith("http")
        ? fileUrlRaw
        : `${apiOrigin}${fileUrlRaw}`;

      window.open(finalUrl, "_blank", "noopener,noreferrer");
    } catch {
      toast({ title: "Error", description: "Failed to download notes", variant: "destructive" });
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Render helpers
  // ─────────────────────────────────────────────────────────────────────────

  const getStatusBadge = (statusKey: string) => {
    const cfg = STATUS_CONFIG[statusKey] || STATUS_CONFIG.pending;
    return (
      <Badge className={`text-xs border font-normal ${cfg.bg} ${cfg.text} ${cfg.border}`}>
        {cfg.label}
      </Badge>
    );
  };

  const leftBorderColor: Record<string, string> = {
    pending:            "border-l-orange-400",
    reschedule_pending: "border-l-amber-400",
    confirmed:          "border-l-green-500",
    pending_attendance: "border-l-purple-500",
    completed:          "border-l-blue-500",
    absent:             "border-l-red-500",
    cancelled:          "border-l-gray-400",
    rejected:           "border-l-rose-400",
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Appointment request card (used in Requests tab)
  // ─────────────────────────────────────────────────────────────────────────

  const AppointmentCard = ({ apt }: { apt: Appointment }) => {
    const canMark = isPastTime(apt) && ["confirmed", "pending_attendance"].includes(apt.status);
    const isActionable = ["pending", "reschedule_pending"].includes(apt.status);
    const isCancellable = ["confirmed", "pending", "reschedule_pending"].includes(apt.status);
    return (
      <Card className={`border-l-4 ${leftBorderColor[apt.status] || "border-l-gray-300"}`}>
        <CardContent className="p-4 space-y-3">
          {/* Header row */}
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <User className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <span className="font-semibold text-sm">{apt.student_name}</span>
                {getStatusBadge(apt.status)}
              </div>
              <p className="text-xs text-muted-foreground ml-6">{apt.student_email}</p>
              {apt.student_id_number && (
                <p className="text-xs text-muted-foreground ml-6">ID: {apt.student_id_number}</p>
              )}
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="text-xs h-7"
              onClick={() => { setSelectedAppointment(apt); setShowDetailsDialog(true); }}
            >
              <Info className="w-3 h-3 mr-1" />
              Details
            </Button>
          </div>

          <Separator />

          {/* Date / time / location / reason */}
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-muted-foreground">
                <CalendarIcon className="w-3.5 h-3.5" />
                {format(parseISO(apt.date), "EEE, MMM dd, yyyy")}
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Clock className="w-3.5 h-3.5" />
                {fmtTime(apt.time)} · {apt.duration} min
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <MapPin className="w-3.5 h-3.5" />
                {apt.location}
              </div>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-0.5">Reason</p>
              <p className="text-sm line-clamp-3">{apt.reason}</p>
              <p className="text-xs text-muted-foreground mt-1">
                Booked by: <span className="font-medium">{apt.booked_by}</span>
              </p>
            </div>
          </div>

          <Separator />

          {/* Actions */}
          <div className="flex flex-wrap gap-2">
            {isActionable && (
              <>
                <Button
                  size="sm"
                  className="gap-1"
                  onClick={() => { setSelectedAppointment(apt); setShowApproveDialog(true); }}
                >
                  <Check className="w-3.5 h-3.5" />
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  className="gap-1"
                  onClick={() => { setSelectedAppointment(apt); setRejectionReason(""); setShowRejectDialog(true); }}
                >
                  <X className="w-3.5 h-3.5" />
                  Reject
                </Button>
              </>
            )}
            {canMark && (
              <Button
                size="sm"
                variant="outline"
                className="gap-1 border-purple-400 text-purple-700 hover:bg-purple-50"
                onClick={() => {
                  setSelectedAppointment(apt);
                  setAttendanceStatus("completed");
                  setMeetingNotes("");
                  setNotesFile(null);
                  setShowAttendanceDialog(true);
                }}
              >
                <CheckCircle className="w-3.5 h-3.5" />
                Mark Attendance
              </Button>
            )}
            {isCancellable && !isActionable && (
              <Button
                size="sm"
                variant="outline"
                className="gap-1 border-red-400 text-red-600 hover:bg-red-50"
                onClick={() => { setSelectedAppointment(apt); setCancelReason(""); setShowCancelDialog(true); }}
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </Button>
            )}
            {isActionable && (
              <Button
                size="sm"
                variant="outline"
                className="gap-1 border-red-400 text-red-600 hover:bg-red-50"
                onClick={() => { setSelectedAppointment(apt); setCancelReason(""); setShowCancelDialog(true); }}
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────────────────

  if (loadingData) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Page header */}
      <div>
        <h1 className="text-3xl font-display font-bold text-foreground">Advisor Dashboard</h1>
        <p className="text-muted-foreground mt-1">
          Manage student appointments, schedule, leaves and meeting notes
        </p>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {[
          { label: "Pending Requests",      value: pendingCount,             icon: AlertCircle,  color: "text-orange-500" },
          { label: "Today's Appointments",  value: todayCount,               icon: CalendarIcon, color: "text-green-500"  },
          { label: "Pending Attendance",    value: attendanceRequired.length, icon: Clock,        color: "text-purple-500" },
        ].map(({ label, value, icon: Icon, color }) => (
          <Card key={label}>
            <CardContent className="p-4 flex items-center gap-3">
              <Icon className={`w-8 h-8 flex-shrink-0 ${color}`} />
              <div>
                <p className="text-2xl font-bold">{value}</p>
                <p className="text-xs text-muted-foreground">{label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* ──────────────────────────────────────────────────────────────────── */}
      {/* Tabs                                                                 */}
      {/* ──────────────────────────────────────────────────────────────────── */}
      <Tabs defaultValue="requests" className="w-full">
        <TabsList className="flex flex-wrap h-auto gap-1 mb-2">
          <TabsTrigger value="requests">
            Requests {pendingCount > 0 && <span className="ml-1 bg-orange-500 text-white text-xs rounded-full px-1.5">{pendingCount}</span>}
          </TabsTrigger>
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="attendance">
            Attendance {attendanceRequired.length > 0 && <span className="ml-1 bg-blue-500 text-white text-xs rounded-full px-1.5">{attendanceRequired.length}</span>}
          </TabsTrigger>
          <TabsTrigger value="book">Book Student</TabsTrigger>
          <TabsTrigger value="calendar">Calendar</TabsTrigger>
          <TabsTrigger value="schedule">Schedule</TabsTrigger>
          <TabsTrigger value="notes">Notes</TabsTrigger>
          <TabsTrigger value="leave">Leave</TabsTrigger>
        </TabsList>

        {/* ████████████████████ REQUEST MANAGEMENT ████████████████████ */}
        <TabsContent value="requests" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <CardTitle className="flex items-center gap-2">
                  <ClipboardList className="w-5 h-5" />
                  Pending Requests
                </CardTitle>
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                  <SelectTrigger className="w-48">
                    <SelectValue placeholder="All pending" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All pending</SelectItem>
                    <SelectItem value="pending">{STATUS_CONFIG["pending"].label}</SelectItem>
                    <SelectItem value="reschedule_pending">{STATUS_CONFIG["reschedule_pending"].label}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              {filteredRequests.length === 0 ? (
                <p className="text-muted-foreground text-sm">No pending requests.</p>
              ) : (
                <div className="space-y-4">
                  {filteredRequests.map((apt) => (
                    <AppointmentCard key={apt.id} apt={apt} />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ████████████████████ UPCOMING ████████████████████ */}
        <TabsContent value="upcoming" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarIcon className="w-5 h-5" />
                Upcoming Confirmed Appointments
              </CardTitle>
            </CardHeader>
            <CardContent>
              {upcomingConfirmed.length === 0 ? (
                <p className="text-muted-foreground text-sm">No upcoming confirmed appointments.</p>
              ) : (
                <div className="space-y-3">
                  {upcomingConfirmed.map((apt) => (
                    <Card key={apt.id} className="border-l-4 border-l-green-500">
                      <CardContent className="p-4 space-y-3">
                        {/* Student info */}
                        <div className="flex items-start justify-between flex-wrap gap-3">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <User className="w-4 h-4 text-muted-foreground" />
                              <span className="font-semibold text-sm">{apt.student_name}</span>
                              {getStatusBadge(apt.status)}
                            </div>
                            <p className="text-xs text-muted-foreground ml-6">{apt.student_email}</p>
                            {apt.student_id_number && (
                              <p className="text-xs text-muted-foreground ml-6">ID: {apt.student_id_number}</p>
                            )}
                          </div>
                        </div>

                        <Separator />

                        <div className="grid sm:grid-cols-2 gap-3 text-sm">
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <CalendarIcon className="w-3.5 h-3.5" />
                              {format(parseISO(apt.date), "EEEE, MMM dd, yyyy")}
                            </div>
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <Clock className="w-3.5 h-3.5" />
                              {fmtTime(apt.time)} · {apt.duration} min
                            </div>
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <MapPin className="w-3.5 h-3.5" />
                              {apt.location}
                            </div>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <BookOpen className="w-3 h-3" />
                              Booked by: {apt.booked_by}
                            </div>
                          </div>
                          <div>
                            <p className="text-xs font-medium text-muted-foreground mb-0.5">Reason</p>
                            <p className="text-sm">{apt.reason}</p>
                            {apt.colleague_emails && apt.colleague_emails.length > 0 && (
                              <p className="text-xs text-muted-foreground mt-1">
                                +{apt.colleague_emails.length} additional attendee(s)
                              </p>
                            )}
                          </div>
                        </div>

                        <Separator />

                        <div className="flex flex-wrap gap-2">
                          {isPastTime(apt) && (
                            <Button
                              size="sm"
                              className="gap-1"
                              onClick={() => {
                                setSelectedAppointment(apt);
                                setAttendanceStatus("completed");
                                setMeetingNotes("");
                                setNotesFile(null);
                                setShowAttendanceDialog(true);
                              }}
                            >
                              <CheckCircle className="w-3.5 h-3.5" />
                              Mark Attendance
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1 border-red-400 text-red-600 hover:bg-red-50"
                            onClick={() => { setSelectedAppointment(apt); setCancelReason(""); setShowCancelDialog(true); }}
                          >
                            <X className="w-3.5 h-3.5" />
                            Cancel
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ████████████████████ ATTENDANCE ████████████████████ */}
        <TabsContent value="attendance" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserCheck className="w-5 h-5" />
                Attendance
              </CardTitle>
            </CardHeader>
            <CardContent>
              {attendanceRequired.length === 0 ? (
                <p className="text-muted-foreground text-sm">No appointments awaiting attendance.</p>
              ) : (
                <div className="space-y-3">
                  {attendanceRequired.map((apt) => (
                    <Card key={apt.id} className="border-l-4 border-l-blue-500">
                      <CardContent className="p-4 space-y-3">
                        <div className="flex items-start justify-between flex-wrap gap-3">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <User className="w-4 h-4 text-muted-foreground" />
                              <span className="font-semibold text-sm">{apt.student_name}</span>
                              {getStatusBadge(apt.status)}
                            </div>
                            <p className="text-xs text-muted-foreground ml-6">{apt.student_email}</p>
                            {apt.student_id_number && (
                              <p className="text-xs text-muted-foreground ml-6">ID: {apt.student_id_number}</p>
                            )}
                          </div>
                        </div>

                        <Separator />

                        <div className="grid sm:grid-cols-2 gap-3 text-sm">
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <CalendarIcon className="w-3.5 h-3.5" />
                              {format(parseISO(apt.date), "EEEE, MMM dd, yyyy")}
                            </div>
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <Clock className="w-3.5 h-3.5" />
                              {fmtTime(apt.time)} · {apt.duration} min
                            </div>
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <MapPin className="w-3.5 h-3.5" />
                              {apt.location}
                            </div>
                          </div>
                          <div>
                            <p className="text-xs font-medium text-muted-foreground mb-0.5">Reason</p>
                            <p className="text-sm">{apt.reason}</p>
                          </div>
                        </div>

                        <Separator />

                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            className="gap-1"
                            onClick={() => {
                              setSelectedAppointment(apt);
                              setAttendanceStatus("completed");
                              setMeetingNotes("");
                              setNotesFile(null);
                              setShowAttendanceDialog(true);
                            }}
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            Mark Present
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1 border-red-400 text-red-600 hover:bg-red-50"
                            onClick={() => {
                              setSelectedAppointment(apt);
                              setAttendanceStatus("absent");
                              setMeetingNotes("");
                              setNotesFile(null);
                              setShowAttendanceDialog(true);
                            }}
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Mark Absent
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ████████████████████ BOOK FOR STUDENT ████████████████████ */}
        <TabsContent value="book" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserPlus className="w-5 h-5" />
                Book Appointment for Student
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4 max-w-2xl">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Student Name *</Label>
                    <Input placeholder="Full name" value={bookStudentName} onChange={(e) => setBookStudentName(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Student ID</Label>
                    <Input placeholder="e.g. 2023001234" value={bookStudentId} onChange={(e) => setBookStudentId(e.target.value)} />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Student Email *</Label>
                  <Input type="email" placeholder="student@aurak.ac.ae" value={bookStudentEmail} onChange={(e) => setBookStudentEmail(e.target.value)} />
                </div>

                <div className="space-y-1.5">
                  <Label>Date *</Label>
                  <Input
                    type="date"
                    value={bookDate}
                    onChange={(e) => {
                      setBookDate(e.target.value);
                      setBookTime("");
                    }}
                  />
                </div>

                {/* Slot picker — fetches when date + student email are both set */}
                {bookDate && (() => {
                  const advisorId = (appointments[0] as any)?.advisor_id ||
                    (appointments[0] as any)?.advisor ||
                    null;
                  return (
                    <BookSlotPicker
                      date={bookDate}
                      duration={parseInt(bookDuration)}
                      studentEmail={bookStudentEmail}
                      selectedTime={bookTime}
                      onSelect={setBookTime}
                      authHeaders={authHeaders}
                      API_BASE={API_BASE}
                      advisorId={advisorId}
                    />
                  );
                })()}

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Duration (minutes)</Label>
                    <Select value={bookDuration} onValueChange={setBookDuration}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {["15","30","45","60"].map((d) => (
                          <SelectItem key={d} value={d}>{d} minutes</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Location</Label>
                    <Select value={bookLocation} onValueChange={setBookLocation}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="K-136, Building K">K-136, Building K</SelectItem>
                        <SelectItem value="Microsoft Teams">Microsoft Teams</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Reason *</Label>
                  <Textarea placeholder="Academic planning, course selection…" value={bookReason} onChange={(e) => setBookReason(e.target.value)} rows={3} />
                </div>

                {/* Additional student emails */}
                <div className="space-y-1.5">
                  <Label>Additional Students (Optional)</Label>
                  <div className="flex gap-2">
                    <Input
                      type="email"
                      placeholder="colleague@aurak.ac.ae"
                      value={newAdditionalEmail}
                      onChange={(e) => setNewAdditionalEmail(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          if (newAdditionalEmail.includes("@")) {
                            setAdditionalEmails((prev) => [...prev, newAdditionalEmail.trim()]);
                            setNewAdditionalEmail("");
                          }
                        }
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => {
                        if (newAdditionalEmail.includes("@")) {
                          setAdditionalEmails((prev) => [...prev, newAdditionalEmail.trim()]);
                          setNewAdditionalEmail("");
                        }
                      }}
                    >
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>
                  {additionalEmails.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-1">
                      {additionalEmails.map((email, i) => (
                        <Badge key={i} variant="secondary" className="gap-1">
                          {email}
                          <button onClick={() => setAdditionalEmails((prev) => prev.filter((_, idx) => idx !== i))}>
                            <X className="w-3 h-3 ml-1" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                <Button
                  onClick={handleBookForStudent}
                  disabled={loading || !bookStudentEmail || !bookDate || !bookTime || !bookReason.trim()}
                  className="w-full"
                  size="lg"
                >
                  {loading ? "Booking…" : "Book Appointment (Confirmed)"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ████████████████████ CALENDAR ████████████████████ */}
        <TabsContent value="calendar" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <CalendarIcon className="w-5 h-5" />
                  {format(calMonth, "MMMM yyyy")}
                </CardTitle>
                <div className="flex gap-2">
                  <Button variant="outline" size="icon" onClick={() => setCalMonth((m) => subMonths(m, 1))}>
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <Button variant="outline" size="icon" onClick={() => setCalMonth((m) => addMonths(m, 1))}>
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {/* Legend */}
              <div className="flex flex-wrap gap-3 mb-4 text-xs">
                {ALL_STATUSES.map((s) => (
                  <div key={s} className="flex items-center gap-1">
                    <div className={`w-2.5 h-2.5 rounded-full ${CAL_COLOR[s]}`} />
                    <span className="text-muted-foreground">{STATUS_CONFIG[s].label}</span>
                  </div>
                ))}
              </div>

              {/* Grid */}
              <div className="grid grid-cols-7 text-xs font-medium text-center text-muted-foreground mb-1">
                {["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map((d) => (
                  <div key={d} className="py-1">{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-px bg-border rounded-lg overflow-hidden">
                {Array.from({ length: calStartPad }).map((_, i) => (
                  <div key={`pad-${i}`} className="min-h-[80px] bg-background/50" />
                ))}
                {calDays.map((day) => {
                  const dayApts = getAptsForDay(day);
                  const isToday = isSameDay(day, new Date());
                  return (
                    <div
                      key={day.toISOString()}
                      className={`min-h-[80px] bg-card p-1 ${isToday ? "ring-2 ring-inset ring-primary" : ""}`}
                    >
                      <p className={`text-xs font-medium mb-0.5 ${isToday ? "text-primary" : "text-muted-foreground"}`}>
                        {format(day, "d")}
                      </p>
                      <div className="space-y-0.5">
                        {dayApts.slice(0, 3).map((apt) => (
                          <div
                            key={apt.id}
                            className={`${CAL_COLOR[apt.status] || "bg-gray-400"} text-white rounded px-1 text-[10px] truncate cursor-pointer hover:opacity-80`}
                            title={`${fmtTime(apt.time)} — ${apt.student_name} (${apt.status})`}
                            onClick={() => { setSelectedAppointment(apt); setShowDetailsDialog(true); }}
                          >
                            {fmtTime(apt.time)} {apt.student_name.split(" ")[0]}
                          </div>
                        ))}
                        {dayApts.length > 3 && (
                          <p className="text-[10px] text-muted-foreground">+{dayApts.length - 3} more</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ████████████████████ SCHEDULE ████████████████████ */}
        <TabsContent value="schedule" className="space-y-6">
          {/* Working hours */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="w-5 h-5" />
                Weekly Working Hours
                {hoursLocked && (
                  <Badge className="ml-2 bg-red-100 text-red-700 border-red-300 border text-xs">
                    <Lock className="w-3 h-3 mr-1" />
                    Locked for this week
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4 max-w-lg">
                <p className="text-sm text-muted-foreground">
                  Set your daily working hours for this week (Week {weeklyHours.week_number || new Date().toISOString().split("T")[0]}).
                  Once locked, hours cannot be modified for the current week.
                </p>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Start Time</Label>
                    <Input
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      disabled={hoursLocked}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>End Time</Label>
                    <Input
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      disabled={hoursLocked}
                    />
                  </div>
                </div>

                {!hoursLocked && (
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      className="w-4 h-4 rounded"
                      checked={hoursLocked}
                      onChange={(e) => setHoursLocked(e.target.checked)}
                    />
                    <span className="text-sm flex items-center gap-1">
                      <Lock className="w-3.5 h-3.5" />
                      Lock hours for this week (prevents further changes)
                    </span>
                  </label>
                )}

                <Button
                  onClick={handleSaveWorkingHours}
                  disabled={savingHours || hoursLocked}
                  className="w-full sm:w-auto"
                >
                  {savingHours ? "Saving…" : "Save Working Hours"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Busy slots */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <XCircle className="w-5 h-5" />
                One-Time Busy Events
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Add form */}
              <div className="space-y-3 max-w-2xl">
                <p className="text-sm text-muted-foreground">
                  Block a specific date/time range so no student appointments can be booked.
                </p>
                <div className="grid sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label>Date *</Label>
                    <Input type="date" value={newBusyDate} onChange={(e) => setNewBusyDate(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Start Time *</Label>
                    <Input type="time" value={newBusyStart} onChange={(e) => setNewBusyStart(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>End Time *</Label>
                    <Input type="time" value={newBusyEnd} onChange={(e) => setNewBusyEnd(e.target.value)} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Event Type *</Label>
                  <Input
                    placeholder="e.g. Research Meeting, Medical Appointment, Conference"
                    value={newBusyEventType}
                    onChange={(e) => setNewBusyEventType(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Notes (optional)</Label>
                  <Input placeholder="Additional details…" value={newBusyNotes} onChange={(e) => setNewBusyNotes(e.target.value)} />
                </div>
                <Button
                  onClick={handleAddBusySlot}
                  disabled={loading}
                  className="gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Block Time Slot
                </Button>
              </div>

              <Separator />

              {/* List */}
              <div>
                <h4 className="font-medium mb-3">Upcoming Blocked Slots</h4>
                {busySlots.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No busy slots scheduled.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b text-muted-foreground text-xs font-medium">
                          <th className="text-left py-2 pr-4">Date</th>
                          <th className="text-left py-2 pr-4">Time</th>
                          <th className="text-left py-2 pr-4">Event</th>
                          <th className="text-left py-2 pr-4">Notes</th>
                          <th className="text-right py-2">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {busySlots.map((slot) => (
                          <tr key={slot.id} className="border-b hover:bg-muted/30">
                            <td className="py-2 pr-4">{format(parseISO(slot.date), "EEE, MMM dd")}</td>
                            <td className="py-2 pr-4">{fmtTime(slot.start_time)} – {fmtTime(slot.end_time)}</td>
                            <td className="py-2 pr-4 font-medium">{slot.event_type}</td>
                            <td className="py-2 pr-4 text-muted-foreground">{slot.notes || "—"}</td>
                            <td className="py-2 text-right">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-red-500 hover:text-red-700 hover:bg-red-50 h-7 w-7 p-0"
                                onClick={() => handleDeleteBusySlot(slot.id)}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ████████████████████ MEETING NOTES ████████████████████ */}
        <TabsContent value="notes" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between flex-wrap gap-3">
                <CardTitle className="flex items-center gap-2">
                  <FileText className="w-5 h-5" />
                  Meeting Notes Repository
                </CardTitle>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1"
                  onClick={() => setNotesSortAsc((v) => !v)}
                >
                  Sort: {notesSortAsc ? "Oldest first" : "Newest first"}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Filters */}
              <div className="flex flex-wrap gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Filter by Month</Label>
                  <Input
                    type="month"
                    value={notesMonthFilter}
                    onChange={(e) => setNotesMonthFilter(e.target.value)}
                    className="w-40"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Filter by Student</Label>
                  <Input
                    placeholder="Name or email…"
                    value={notesStudentFilter}
                    onChange={(e) => setNotesStudentFilter(e.target.value)}
                    className="w-52"
                  />
                </div>
                {(notesMonthFilter || notesStudentFilter) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="self-end"
                    onClick={() => { setNotesMonthFilter(""); setNotesStudentFilter(""); }}
                  >
                    <X className="w-3.5 h-3.5 mr-1" />
                    Clear
                  </Button>
                )}
              </div>

              {/* Table */}
              {filteredNotes.length === 0 ? (
                <p className="text-sm text-muted-foreground">No completed sessions match the filter.</p>
              ) : (
                <div className="space-y-3">
                  {filteredNotes.map((apt) => (
                    <Card key={apt.id}>
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-4 flex-wrap">
                          <div className="space-y-1 flex-1">
                            <div className="flex items-center gap-2">
                              <User className="w-4 h-4 text-muted-foreground" />
                              <span className="font-medium text-sm">{apt.student_name}</span>
                              <span className="text-xs text-muted-foreground">{apt.student_id_number}</span>
                            </div>
                            <p className="text-xs text-muted-foreground ml-6">
                              {format(parseISO(apt.date), "MMMM dd, yyyy")} · {fmtTime(apt.time)} · {apt.duration} min
                            </p>
                            <p className="text-xs text-muted-foreground ml-6 line-clamp-2">{apt.reason}</p>
                            {apt.advisor_meeting_notes && (
                              <div className="ml-6 mt-2 p-2 bg-muted rounded text-xs">
                                <p className="font-medium mb-0.5">Meeting Notes:</p>
                                <p className="text-muted-foreground">{apt.advisor_meeting_notes}</p>
                              </div>
                            )}
                            {apt.feedback_rating > 0 && (
                              <div className="ml-6 mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                                <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                                Student rated {apt.feedback_rating}/5
                              </div>
                            )}
                          </div>
                          {apt.meeting_notes_file && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="gap-1 self-start"
                              onClick={() => handleDownloadNotes(apt.id)}
                            >
                              <Download className="w-3.5 h-3.5" />
                              Download
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ████████████████████ LEAVE ████████████████████ */}
        <TabsContent value="leave" className="space-y-4">
            {/* Application form */}
          <Card>
            <CardHeader>
              <CardTitle>Apply for Leave</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4 max-w-lg">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Start Date *</Label>
                    <Input type="date" value={leaveStart} onChange={(e) => setLeaveStart(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>End Date *</Label>
                    <Input type="date" value={leaveEnd} onChange={(e) => setLeaveEnd(e.target.value)} />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Substitute Advisor</Label>
                  <Select value={substituteId} onValueChange={setSubstituteId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select substitute (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No substitute</SelectItem>
                      {allAdvisors.map((a) => (
                        <SelectItem key={a.id} value={a.id.toString()}>
                          {a.name} — {a.department}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <Button
                  onClick={handleApplyLeave}
                  disabled={loading || !leaveStart || !leaveEnd}
                  className="w-full"
                >
                  {loading ? "Submitting…" : "Submit Leave Application"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Leave history */}
          <Card>
            <CardHeader>
              <CardTitle>Leave History</CardTitle>
            </CardHeader>
            <CardContent>
              {leaves.length === 0 ? (
                <p className="text-sm text-muted-foreground">No leave applications.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-xs font-medium text-muted-foreground">
                        <th className="text-left py-2 pr-4">Period</th>
                        <th className="text-left py-2 pr-4">Days</th>
                        <th className="text-left py-2 pr-4">Reason</th>
                        <th className="text-left py-2 pr-4">Substitute</th>
                        <th className="text-left py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaves.map((lv) => (
                        <tr key={lv.id} className="border-b hover:bg-muted/30">
                          <td className="py-2 pr-4 whitespace-nowrap">
                            {format(parseISO(lv.start_date), "MMM dd")} – {format(parseISO(lv.end_date), "MMM dd, yyyy")}
                          </td>
                          <td className="py-2 pr-4">{lv.total_days}</td>
                          <td className="py-2 pr-4 max-w-[200px] truncate">{lv.reason}</td>
                          <td className="py-2 pr-4 text-muted-foreground">{lv.substitute_name || "—"}</td>
                          <td className="py-2">
                            <Badge
                              className={
                                lv.status === "approved"
                                  ? "bg-green-100 text-green-700 border-green-300 border text-xs"
                                  : lv.status === "pending"
                                  ? "bg-orange-100 text-orange-700 border-orange-300 border text-xs"
                                  : "bg-red-100 text-red-700 border-red-300 border text-xs"
                              }
                            >
                              {lv.status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ══════════════════════════════════════════════════════════════
          DIALOGS
      ══════════════════════════════════════════════════════════════ */}

      {/* Details dialog */}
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
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 text-muted-foreground" />
                  <span>{selectedAppointment.student_name}</span>
                  <span className="text-xs text-muted-foreground">({selectedAppointment.student_id_number})</span>
                </div>
                <div className="flex items-center gap-2">
                  <CalendarIcon className="w-4 h-4 text-muted-foreground" />
                  <span>{format(parseISO(selectedAppointment.date), "MMMM dd, yyyy")}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-muted-foreground" />
                  <span>{fmtTime(selectedAppointment.time)} · {selectedAppointment.duration} min</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-muted-foreground" />
                  <span>{selectedAppointment.location}</span>
                </div>
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">Booked by: {selectedAppointment.booked_by}</span>
                </div>
              </div>
              <Separator />
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1">Reason</p>
                <p>{selectedAppointment.reason}</p>
              </div>
              {selectedAppointment.rejection_reason && (
                <>
                  <Separator />
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-1">Rejection / Cancellation Reason</p>
                    <p className="text-muted-foreground">{selectedAppointment.rejection_reason}</p>
                  </div>
                </>
              )}
              {selectedAppointment.advisor_meeting_notes && (
                <>
                  <Separator />
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-1">Meeting Notes</p>
                    <p className="text-muted-foreground">{selectedAppointment.advisor_meeting_notes}</p>
                  </div>
                </>
              )}
              {selectedAppointment.feedback_rating > 0 && (
                <>
                  <Separator />
                  <div className="flex items-center gap-2">
                    <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                    <span>Student rating: {selectedAppointment.feedback_rating}/5</span>
                  </div>
                </>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDetailsDialog(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Approve dialog */}
      <Dialog open={showApproveDialog} onOpenChange={setShowApproveDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approve Appointment?</DialogTitle>
            <DialogDescription>
              This will confirm the appointment and send an email confirmation to the student.
            </DialogDescription>
          </DialogHeader>
          {selectedAppointment && (
            <div className="py-3 space-y-1 text-sm">
              <p><strong>Student:</strong> {selectedAppointment.student_name}</p>
              <p><strong>Date:</strong> {format(parseISO(selectedAppointment.date), "MMM dd, yyyy")}</p>
              <p><strong>Time:</strong> {fmtTime(selectedAppointment.time)}</p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowApproveDialog(false)}>Cancel</Button>
            <Button onClick={handleApprove} disabled={loading}>
              {loading ? "Approving…" : "Approve & Confirm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject dialog */}
      <Dialog open={showRejectDialog} onOpenChange={setShowRejectDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Appointment</DialogTitle>
            <DialogDescription>
              Provide an optional reason for rejecting this request.
            </DialogDescription>
          </DialogHeader>
          <div className="py-3 space-y-2">
            <Label>Reason (optional)</Label>
            <Textarea
              placeholder="e.g. Please reschedule to the following week…"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              rows={4}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRejectDialog(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleReject} disabled={loading}>
              {loading ? "Rejecting…" : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Attendance dialog */}
      <Dialog open={showAttendanceDialog} onOpenChange={setShowAttendanceDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Mark Attendance</DialogTitle>
            <DialogDescription>
              Record whether the student attended, and optionally add meeting notes.
            </DialogDescription>
          </DialogHeader>
          <div className="py-3 space-y-4">
            <div className="flex gap-3">
              <Button
                variant={attendanceStatus === "completed" ? "default" : "outline"}
                className="flex-1 gap-2"
                onClick={() => setAttendanceStatus("completed")}
              >
                <CheckCircle className="w-4 h-4" />
                Completed
              </Button>
              <Button
                variant={attendanceStatus === "absent" ? "destructive" : "outline"}
                className="flex-1 gap-2"
                onClick={() => setAttendanceStatus("absent")}
              >
                <XCircle className="w-4 h-4" />
                Absent
              </Button>
            </div>

            {attendanceStatus === "completed" && (
              <>
                <div className="space-y-1.5">
                  <Label>Meeting Notes (Typed)</Label>
                  <Textarea
                    placeholder="Summary of discussion, action items, next steps…"
                    value={meetingNotes}
                    onChange={(e) => setMeetingNotes(e.target.value)}
                    rows={5}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Upload Minutes File (PDF or DOCX)</Label>
                  <div className="flex items-center gap-2">
                    <input
                      id="notes-file-input"
                      type="file"
                      accept=".pdf,.doc,.docx"
                      className="hidden"
                      onChange={(e) => setNotesFile(e.target.files?.[0] || null)}
                    />
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={() => document.getElementById("notes-file-input")?.click()}
                    >
                      <Upload className="w-4 h-4 mr-2" />
                      {notesFile ? notesFile.name : "Choose file"}
                    </Button>
                    {notesFile && (
                      <Button variant="ghost" size="icon" onClick={() => setNotesFile(null)}>
                        <X className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAttendanceDialog(false)}>Cancel</Button>
            <Button
              onClick={handleMarkAttendance}
              disabled={loading}
              variant={attendanceStatus === "absent" ? "destructive" : "default"}
            >
              {loading ? "Saving…" : `Mark as ${attendanceStatus === "completed" ? "Completed" : "Absent"}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel dialog */}
      <Dialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Appointment</DialogTitle>
            <DialogDescription>
              Provide a reason for cancelling. The student will be notified by email.
            </DialogDescription>
          </DialogHeader>
          <div className="py-3 space-y-2">
            <Label>Reason *</Label>
            <Textarea
              placeholder="e.g. Emergency cancellation — please rebook…"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCancelDialog(false)}>Keep Appointment</Button>
            <Button
              variant="destructive"
              onClick={handleCancelAppointment}
              disabled={loading || !cancelReason.trim()}
            >
              {loading ? "Cancelling…" : "Cancel Appointment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdvisorDashboard;

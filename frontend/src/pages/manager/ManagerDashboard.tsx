import { useState, useEffect, useCallback } from "react";
import {
  BarChart2,
  Users,
  Calendar,
  FileText,
  Database,
  TrendingUp,
  Star,
  Download,
  Trash2,
  Plus,
  Search,
  Filter,
  ChevronDown,
  AlertTriangle,
  CheckCircle,
  Clock,
  BookOpen,
  Award,
  Activity,
  Loader2,
  RefreshCw,
  Printer,
  CalendarX,
  MessageSquare,
  UserCheck,
  Eye,
  UserPlus,
  Upload,
  Building,
  MapPin,
  Shield,
  GraduationCap,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { toast } from "sonner";

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const API = "http://localhost:8000/api/advising/manager";

const authHeaders = () => ({
  "Content-Type": "application/json",
  Authorization: `Bearer ${localStorage.getItem("access_token") || ""}`,
});

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface Leave {
  advisor_name: string;
  start_date: string;
  end_date: string;
  substitute: string;
  reason: string;
}
interface FeedbackSummary {
  advisor_name: string;
  avg_rating: number;
  total_reviews: number;
}
interface FeedbackDetail {
  advisor_name: string;
  student_name: string;
  rating: number;
  comment: string;
  date: string;
}
interface Stats {
  total_sessions: number;
  completed: number;
  confirmed: number;
  cancelled: number;
  active_advisors: number;
  completion_rate: number;
  top_performers: { name: string; count: number }[];
}
interface OverviewData {
  stats: Stats;
  active_leaves: Leave[];
  feedback_summary: FeedbackSummary[];
  feedback_details: FeedbackDetail[];
}

interface Note {
  id: number;
  date: string;
  time: string;
  advisor_name: string;
  advisor_id: number;
  student_name: string;
  student_id: number;
  student_university_id: string;
  reason: string;
  advisor_notes: string;
  has_file: boolean;
  file_url: string | null;
}
interface NotesData {
  notes: Note[];
  total: number;
  advisors: { id: number; name: string }[];
  students: { id: number; name: string }[];
  months: string[];
}

interface Holiday {
  id: number;
  date: string;
  label: string;
}

interface RawAppointment {
  id: number;
  student_name: string;
  student_email: string;
  student_id: string;
  advisor_name: string;
  date: string;
  time: string;
  duration: number;
  status: string;
  reason: string;
  location: string;
  feedback_rating: number;
  feedback_comment: string;
  booked_by: string;
  created_at: string;
}

interface SummaryReport {
  period: string;
  total_sessions: number;
  completed: number;
  confirmed: number;
  cancelled: number;
  active_advisors: number;
  completion_rate: number;
  top_performers: { name: string; count: number }[];
}

interface SemesterRow {
  advisor_name: string;
  total_sessions: number;
  completed: number;
  avg_rating: number;
  completion_rate: number;
}

interface StudentOption {
  id: number;
  name: string;
  email: string;
  student_id: string;
  bookings: number;
}

interface StudentReport {
  student: { name: string; id: string; email: string; program: string };
  stats: {
    total_bookings: number;
    completed: number;
    attendance_rate: number;
    student_cancellations: number;
    advisor_cancellations: number;
  };
  top_advisors: { name: string; count: number }[];
  reviews: { advisor: string; rating: number; comment: string; date: string }[];
}

interface AdvisorOption {
  id: number;
  name: string;
  email: string;
  department: string;
}

interface AdvisorReport {
  advisor: { name: string; email: string; department: string };
  stats: {
    total_sessions: number;
    unique_students: number;
    avg_rating: number;
    completion_rate: number;
  };
  reviews: { student: string; rating: number; comment: string; date: string }[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

const StarRating = ({ rating }: { rating: number }) => (
  <div className="flex items-center gap-0.5">
    {[1, 2, 3, 4, 5].map((s) => (
      <Star
        key={s}
        className={`w-3.5 h-3.5 ${
          s <= rating ? "text-amber-400 fill-amber-400" : "text-slate-600"
        }`}
      />
    ))}
    <span className="ml-1 text-xs text-slate-400">{rating}/5</span>
  </div>
);

const StatusBadge = ({ status }: { status: string }) => {
  const map: Record<string, string> = {
    completed: "bg-emerald-900/40 text-emerald-400 border-emerald-800/40",
    confirmed: "bg-blue-900/40 text-blue-400 border-blue-800/40",
    pending: "bg-amber-900/40 text-amber-400 border-amber-800/40",
    cancelled: "bg-red-900/40 text-red-400 border-red-800/40",
    rejected: "bg-red-900/40 text-red-400 border-red-800/40",
    absent: "bg-slate-800 text-slate-400 border-slate-700",
  };
  const cls = map[status] || "bg-slate-800 text-slate-400 border-slate-700";
  return (
    <span
      className={`px-2 py-0.5 rounded-full text-[11px] font-medium border capitalize ${cls}`}
    >
      {status.replace("_", " ")}
    </span>
  );
};

const SectionTitle = ({
  icon: Icon,
  title,
  count,
}: {
  icon: React.ElementType;
  title: string;
  count?: number;
}) => (
  <div className="flex items-center gap-2 mb-4">
    <div className="p-1.5 rounded-lg bg-red-900/30 border border-red-800/40">
      <Icon className="w-4 h-4 text-red-400" />
    </div>
    <h3 className="text-white font-semibold text-base">{title}</h3>
    {count !== undefined && (
      <span className="ml-auto text-xs text-slate-500 bg-slate-800 px-2 py-0.5 rounded-full border border-slate-700">
        {count} records
      </span>
    )}
  </div>
);

const exportCsv = (rows: Record<string, unknown>[], filename: string) => {
  if (!rows.length) return;
  const keys = Object.keys(rows[0]);
  const csv =
    [keys.join(","), ...rows.map((r) => keys.map((k) => `"${r[k] ?? ""}"`).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────

const ManagerDashboard = () => {
  const [activeTab, setActiveTab] = useState("overview");

  // ── Tab 1 ─────────────────────────────────────────────────────────────────
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);

  // ── Tab 2 ─────────────────────────────────────────────────────────────────
  const [notesData, setNotesData] = useState<NotesData | null>(null);
  const [notesLoading, setNotesLoading] = useState(false);
  const [noteAdvisor, setNoteAdvisor] = useState("all");
  const [noteStudent, setNoteStudent] = useState("all");
  const [noteMonth, setNoteMonth] = useState("all");
  const [noteSort, setNoteSort] = useState("newest");

  // ── Tab 3 ─────────────────────────────────────────────────────────────────
  const [reportPeriod, setReportPeriod] = useState("");
  const [summaryData, setSummaryData] = useState<SummaryReport | null>(null);
  const [semesterData, setSemesterData] = useState<SemesterRow[] | null>(null);
  const [studentList, setStudentList] = useState<StudentOption[]>([]);
  const [selectedStudent, setSelectedStudent] = useState("");
  const [studentReport, setStudentReport] = useState<StudentReport | null>(null);
  const [advisorList, setAdvisorList] = useState<AdvisorOption[]>([]);
  const [selectedAdvisor, setSelectedAdvisor] = useState("");
  const [advisorReport, setAdvisorReport] = useState<AdvisorReport | null>(null);
  const [reportsLoading, setReportsLoading] = useState(false);

  // ── Tab 4 ─────────────────────────────────────────────────────────────────
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [holidayDate, setHolidayDate] = useState("");
  const [holidayLabel, setHolidayLabel] = useState("");
  const [holidaysLoading, setHolidaysLoading] = useState(false);

  // ── Tab 5 ─────────────────────────────────────────────────────────────────
  const [rawData, setRawData] = useState<RawAppointment[]>([]);
  const [rawLoading, setRawLoading] = useState(false);
  const [rawSearch, setRawSearch] = useState("");

  // ── Tab 6 — Manage ────────────────────────────────────────────────────────
  // Advisor creation
  const [advisorForm, setAdvisorForm] = useState({
    first_name: "",
    last_name: "",
    email: "",
    password: "",
    department: "",
    office_location: "",
    bio: "",
    assigned_majors: [] as string[],
  });
  const [creatingAdvisor, setCreatingAdvisor] = useState(false);

  // Schedule upload
  const [schedAcademicYear, setSchedAcademicYear] = useState("");
  const [schedMajor, setSchedMajor] = useState("");
  const [schedFile, setSchedFile] = useState<File | null>(null);
  const [uploadingSchedule, setUploadingSchedule] = useState(false);

  // Manage tab — which sub-section is visible
  const [manageSection, setManageSection] = useState("advisor");

  // Add / Update Program
  const [programForm, setProgramForm] = useState({ code: "", name: "" });
  const [addingProgram, setAddingProgram] = useState(false);

  // Load Prerequisites & Corequisites
  const [loadingPrereqs, setLoadingPrereqs] = useState(false);
  const [prereqFile, setPrereqFile] = useState<File | null>(null);
  const [prereqResult, setPrereqResult] = useState<{ message: string; prereqs_created: number; coreqs_created: number } | null>(null);

  const handleCreateAdvisor = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingAdvisor(true);
    try {
      const res = await fetch(`${API}/create-advisor/`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify(advisorForm),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Advisor Created", { description: data.message });
        setAdvisorForm({
          first_name: "", last_name: "", email: "", password: "",
          department: "", office_location: "", bio: "", assigned_majors: [],
        });
      } else {
        toast.error("Error", { description: data.error || "Failed to create advisor." });
      }
    } catch (err) {
      toast.error("Network error", { description: String(err) });
    } finally {
      setCreatingAdvisor(false);
    }
  };

  const handleUploadSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedFile) { toast.error("Please select a .docx file."); return; }
    setUploadingSchedule(true);
    try {
      const fd = new FormData();
      fd.append("academic_year", schedAcademicYear);
      fd.append("major", schedMajor);
      fd.append("docx_file", schedFile);
      const res = await fetch(`${API}/upload-schedule/`, {
        method: "POST",
        headers: { Authorization: `Bearer ${localStorage.getItem("access_token") || ""}` },
        body: fd,
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Schedule Uploaded", { description: data.message });
        setSchedAcademicYear("");
        setSchedMajor("");
        setSchedFile(null);
      } else {
        toast.error("Error", { description: data.error || "Upload failed." });
      }
    } catch (err) {
      toast.error("Network error", { description: String(err) });
    } finally {
      setUploadingSchedule(false);
    }
  };

  const handleAddProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingProgram(true);
    try {
      const res = await fetch(`${API}/add-program/`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ code: programForm.code.toUpperCase(), name: programForm.name }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success("Program Saved", { description: data.message });
        setProgramForm({ code: "", name: "" });
      } else {
        toast.error("Error", { description: data.error || "Failed to save program." });
      }
    } catch (err) {
      toast.error("Network error", { description: String(err) });
    } finally {
      setAddingProgram(false);
    }
  };

  const handleLoadPrereqs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prereqFile) { toast.error("Please select COURSE DESCRIPTIONS.docx."); return; }
    setLoadingPrereqs(true);
    setPrereqResult(null);
    try {
      const fd = new FormData();
      fd.append("docx_file", prereqFile);
      const res = await fetch(`${API}/load-prereqs/`, {
        method: "POST",
        headers: { Authorization: `Bearer ${localStorage.getItem("access_token") || ""}` },
        body: fd,
      });
      const data = await res.json();
      if (res.ok) {
        setPrereqResult(data);
        setPrereqFile(null);
        toast.success("Done", { description: data.message });
      } else {
        toast.error("Error", { description: data.error || "Failed to load prerequisites." });
      }
    } catch (err) {
      toast.error("Network error", { description: String(err) });
    } finally {
      setLoadingPrereqs(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Data fetchers
  // ─────────────────────────────────────────────────────────────────────────

  const fetchOverview = useCallback(async () => {
    setOverviewLoading(true);
    try {
      const r = await fetch(`${API}/overview/`, { headers: authHeaders() });
      if (!r.ok) throw new Error("Failed to load overview");
      setOverview(await r.json());
    } catch (e: unknown) {
      toast.error("Error", { description: (e as Error).message });
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  const fetchNotes = useCallback(async () => {
    setNotesLoading(true);
    const params = new URLSearchParams();
    if (noteAdvisor !== "all") params.append("advisor", noteAdvisor);
    if (noteStudent !== "all") params.append("student", noteStudent);
    if (noteMonth !== "all") params.append("month", noteMonth);
    params.append("sort", noteSort);
    try {
      const r = await fetch(`${API}/meeting-notes/?${params}`, { headers: authHeaders() });
      if (!r.ok) throw new Error("Failed to load notes");
      setNotesData(await r.json());
    } catch (e: unknown) {
      toast.error("Error", { description: (e as Error).message });
    } finally {
      setNotesLoading(false);
    }
  }, [noteAdvisor, noteStudent, noteMonth, noteSort]);

  const fetchHolidays = useCallback(async () => {
    setHolidaysLoading(true);
    try {
      const r = await fetch(`${API}/public-holidays/`, { headers: authHeaders() });
      if (!r.ok) throw new Error("Failed to load holidays");
      setHolidays(await r.json());
    } catch (e: unknown) {
      toast.error("Error", { description: (e as Error).message });
    } finally {
      setHolidaysLoading(false);
    }
  }, []);

  const fetchRawData = useCallback(async () => {
    setRawLoading(true);
    try {
      const r = await fetch(`${API}/appointments/`, { headers: authHeaders() });
      if (!r.ok) throw new Error("Failed to load appointments");
      const d = await r.json();
      setRawData(d.appointments);
    } catch (e: unknown) {
      toast.error("Error", { description: (e as Error).message });
    } finally {
      setRawLoading(false);
    }
  }, []);

  const fetchStudentList = useCallback(async () => {
    try {
      const r = await fetch(`${API}/reports/student/`, { headers: authHeaders() });
      if (r.ok) setStudentList((await r.json()).students);
    } catch {}
  }, []);

  const fetchAdvisorList = useCallback(async () => {
    try {
      const r = await fetch(`${API}/reports/advisor/`, { headers: authHeaders() });
      if (r.ok) setAdvisorList((await r.json()).advisors);
    } catch {}
  }, []);

  // Load on tab switch
  useEffect(() => {
    if (activeTab === "overview" && !overview) fetchOverview();
    if (activeTab === "notes") fetchNotes();
    if (activeTab === "reports" && !studentList.length) {
      fetchStudentList();
      fetchAdvisorList();
    }
    if (activeTab === "holidays") fetchHolidays();
    if (activeTab === "raw" && !rawData.length) fetchRawData();
  }, [activeTab]); // eslint-disable-line react-hooks/exhaustive-deps

  // Refetch notes when filters change
  useEffect(() => {
    if (activeTab === "notes") fetchNotes();
  }, [noteAdvisor, noteStudent, noteMonth, noteSort, fetchNotes, activeTab]);

  // ── Reports fetchers ────────────────────────────────────────────────────
  const generateSummary = async () => {
    setReportsLoading(true);
    setSummaryData(null);
    try {
      const r = await fetch(
        `${API}/reports/summary/${reportPeriod ? `?period=${reportPeriod}` : ""}`,
        { headers: authHeaders() }
      );
      if (!r.ok) throw new Error("Failed to generate report");
      setSummaryData(await r.json());
    } catch (e: unknown) {
      toast.error("Error", { description: (e as Error).message });
    } finally {
      setReportsLoading(false);
    }
  };

  const generateSemester = async () => {
    setReportsLoading(true);
    setSemesterData(null);
    try {
      const r = await fetch(`${API}/reports/semester/`, { headers: authHeaders() });
      if (!r.ok) throw new Error("Failed to generate report");
      setSemesterData((await r.json()).advisors);
    } catch (e: unknown) {
      toast.error("Error", { description: (e as Error).message });
    } finally {
      setReportsLoading(false);
    }
  };

  const generateStudentReport = async () => {
    if (!selectedStudent) return;
    setReportsLoading(true);
    setStudentReport(null);
    try {
      const r = await fetch(`${API}/reports/student/?student_id=${selectedStudent}`, {
        headers: authHeaders(),
      });
      if (!r.ok) throw new Error("Failed to generate student report");
      setStudentReport(await r.json());
    } catch (e: unknown) {
      toast.error("Error", { description: (e as Error).message });
    } finally {
      setReportsLoading(false);
    }
  };

  const generateAdvisorReport = async () => {
    if (!selectedAdvisor) return;
    setReportsLoading(true);
    setAdvisorReport(null);
    try {
      const r = await fetch(`${API}/reports/advisor/?advisor_id=${selectedAdvisor}`, {
        headers: authHeaders(),
      });
      if (!r.ok) throw new Error("Failed to generate advisor report");
      setAdvisorReport(await r.json());
    } catch (e: unknown) {
      toast.error("Error", { description: (e as Error).message });
    } finally {
      setReportsLoading(false);
    }
  };

  // ── Holiday CRUD ────────────────────────────────────────────────────────
  const addHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!holidayDate || !holidayLabel.trim()) {
      toast.error("Both date and label are required.");
      return;
    }
    try {
      const r = await fetch(`${API}/public-holidays/`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ date: holidayDate, label: holidayLabel.trim() }),
      });
      if (!r.ok) {
        const d = await r.json();
        toast.error(d.error || "Failed to add holiday");
        return;
      }
      const h = await r.json();
      setHolidays((prev) => [...prev, h].sort((a, b) => a.date.localeCompare(b.date)));
      setHolidayDate("");
      setHolidayLabel("");
      toast.success(`Holiday added: ${h.label} on ${h.date}`);
    } catch {
      toast.error("Failed to add holiday");
    }
  };

  const deleteHoliday = async (id: number) => {
    try {
      const r = await fetch(`${API}/public-holidays/${id}/`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      if (!r.ok) throw new Error("Failed to delete");
      setHolidays((prev) => prev.filter((h) => h.id !== id));
      toast.success("Holiday deleted");
    } catch {
      toast.error("Failed to delete holiday");
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Render helpers
  // ─────────────────────────────────────────────────────────────────────────

  const StatCard = ({
    icon: Icon,
    label,
    value,
    sub,
    color = "red",
  }: {
    icon: React.ElementType;
    label: string;
    value: string | number;
    sub?: string;
    color?: "red" | "emerald" | "blue" | "amber";
  }) => {
    const colorMap = {
      red: "bg-red-900/30 border-red-800/40 text-red-400",
      emerald: "bg-emerald-900/30 border-emerald-800/40 text-emerald-400",
      blue: "bg-blue-900/30 border-blue-800/40 text-blue-400",
      amber: "bg-amber-900/30 border-amber-800/40 text-amber-400",
    };
    return (
      <div className="glass rounded-xl p-4 border border-slate-800/60 hover:border-red-900/40 transition-all bento-card">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-slate-400 text-xs mb-1">{label}</p>
            <p className="text-white text-2xl font-bold">{value}</p>
            {sub && <p className="text-slate-500 text-xs mt-1">{sub}</p>}
          </div>
          <div className={`p-2 rounded-lg border ${colorMap[color]}`}>
            <Icon className="w-5 h-5" />
          </div>
        </div>
      </div>
    );
  };

  // Filtered raw data
  const filteredRaw = rawSearch
    ? rawData.filter(
        (a) =>
          a.student_name.toLowerCase().includes(rawSearch.toLowerCase()) ||
          a.advisor_name.toLowerCase().includes(rawSearch.toLowerCase()) ||
          a.status.toLowerCase().includes(rawSearch.toLowerCase()) ||
          a.student_id.toLowerCase().includes(rawSearch.toLowerCase())
      )
    : rawData;

  // ─────────────────────────────────────────────────────────────────────────
  // JSX
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen p-6 max-w-screen-2xl mx-auto">
      {/* Page header */}
      <div className="mb-6">
        <h1
          className="text-2xl font-bold text-white glitch-text mb-1"
          data-text="Manager Dashboard"
        >
          Manager Dashboard
        </h1>
        <p className="text-slate-400 text-sm">
          Centralized view of all advising operations — sessions, notes, leaves, reports, and holidays.
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        {/* ── Tab Bar ──────────────────────────────────────────────────── */}
        <TabsList className="bg-[#0d0203]/80 border border-red-900/30 p-1 h-auto rounded-xl flex-wrap gap-1">
          {[
            { value: "overview", icon: BarChart2, label: "Dashboard Overview" },
            { value: "notes", icon: BookOpen, label: "Meeting Notes" },
            { value: "reports", icon: FileText, label: "Reports" },
            { value: "holidays", icon: CalendarX, label: "Public Holidays" },
            { value: "raw", icon: Database, label: "Raw Data" },
            { value: "manage", icon: Shield, label: "Manage" },
          ].map(({ value, icon: Icon, label }) => (
            <TabsTrigger
              key={value}
              value={value}
              className="data-[state=active]:bg-red-700 data-[state=active]:text-white
                         text-slate-400 hover:text-slate-200 px-4 py-2 rounded-lg
                         flex items-center gap-2 text-sm transition-all"
            >
              <Icon className="w-4 h-4" />
              {label}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* ══════════════════════════════════════════════════════════════════
            TAB 1 — DASHBOARD OVERVIEW
            ══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="overview" className="space-y-6">
          <div className="flex items-center justify-between">
            <p className="text-slate-400 text-sm">Live operational overview</p>
            <button
              onClick={fetchOverview}
              disabled={overviewLoading}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm text-slate-400
                         hover:text-white hover:bg-red-900/30 border border-red-900/30 transition-all"
            >
              <RefreshCw className={`w-4 h-4 ${overviewLoading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>

          {overviewLoading ? (
            <div className="flex justify-center py-20">
              <Loader2 className="w-8 h-8 text-red-500 animate-spin" />
            </div>
          ) : overview ? (
            <>
              {/* Stats row */}
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
                <StatCard icon={Activity} label="Total Sessions" value={overview.stats.total_sessions} color="red" />
                <StatCard icon={CheckCircle} label="Completed" value={overview.stats.completed} color="emerald" />
                <StatCard icon={Clock} label="Confirmed" value={overview.stats.confirmed} color="blue" />
                <StatCard icon={AlertTriangle} label="Cancelled" value={overview.stats.cancelled} color="amber" />
                <StatCard icon={Users} label="Active Advisors" value={overview.stats.active_advisors} color="red" />
                <StatCard
                  icon={TrendingUp}
                  label="Completion Rate"
                  value={`${overview.stats.completion_rate}%`}
                  color="emerald"
                />
              </div>

              {/* Top performers */}
              {overview.stats.top_performers.length > 0 && (
                <div className="glass rounded-xl p-5 border border-slate-800/60">
                  <SectionTitle icon={Award} title="Top 5 Advisors by Completed Sessions" />
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={overview.stats.top_performers} margin={{ top: 0, right: 16, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(220,38,38,0.08)" />
                        <XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 11 }} tickLine={false} />
                        <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} tickLine={false} axisLine={false} />
                        <Tooltip
                          contentStyle={{ background: "#1a0507", border: "1px solid rgba(220,38,38,0.3)", borderRadius: 8 }}
                          labelStyle={{ color: "#fff" }}
                          itemStyle={{ color: "#f87171" }}
                        />
                        <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                          {overview.stats.top_performers.map((_, i) => (
                            <Cell key={i} fill={`rgba(220,38,38,${0.5 + i * 0.08})`} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {/* Advisors on leave */}
              <div className="glass rounded-xl p-5 border border-slate-800/60">
                <SectionTitle
                  icon={Calendar}
                  title="Advisors on Leave Today"
                  count={overview.active_leaves.length}
                />
                {overview.active_leaves.length === 0 ? (
                  <p className="text-slate-500 text-sm py-4 text-center">
                    No advisors are on leave today.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {overview.active_leaves.map((l, i) => (
                      <div
                        key={i}
                        className="flex items-start justify-between p-3 rounded-lg bg-red-950/20 border border-red-900/30"
                      >
                        <div>
                          <p className="text-white font-medium">{l.advisor_name}</p>
                          <p className="text-slate-400 text-xs mt-0.5">
                            {l.start_date} → {l.end_date}
                          </p>
                          <p className="text-slate-500 text-xs mt-0.5 italic">{l.reason}</p>
                        </div>
                        <div className="text-right flex-shrink-0 ml-4">
                          <p className="text-xs text-slate-400">Substitute</p>
                          <p className="text-red-300 text-sm font-medium">{l.substitute}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Feedback overview */}
              <div className="grid xl:grid-cols-2 gap-6">
                {/* Average ratings table */}
                <div className="glass rounded-xl p-5 border border-slate-800/60">
                  <SectionTitle icon={Star} title="Average Ratings by Advisor" />
                  {overview.feedback_summary.length === 0 ? (
                    <p className="text-slate-500 text-sm py-4 text-center">No feedback yet.</p>
                  ) : (
                    <>
                      {/* Bar chart */}
                      <div className="h-44 mb-4">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={overview.feedback_summary}
                            margin={{ top: 0, right: 16, left: -20, bottom: 0 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(220,38,38,0.08)" />
                            <XAxis dataKey="advisor_name" tick={{ fill: "#94a3b8", fontSize: 10 }} tickLine={false} />
                            <YAxis domain={[0, 5]} tick={{ fill: "#94a3b8", fontSize: 11 }} tickLine={false} axisLine={false} />
                            <Tooltip
                              contentStyle={{ background: "#1a0507", border: "1px solid rgba(220,38,38,0.3)", borderRadius: 8 }}
                              labelStyle={{ color: "#fff" }}
                              itemStyle={{ color: "#fbbf24" }}
                              formatter={(v: number) => [`${v} / 5`, "Avg Rating"]}
                            />
                            <Bar dataKey="avg_rating" radius={[4, 4, 0, 0]} fill="#dc2626" />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-slate-800">
                            <th className="text-left text-slate-400 font-medium pb-2">Advisor</th>
                            <th className="text-right text-slate-400 font-medium pb-2">Avg Rating</th>
                            <th className="text-right text-slate-400 font-medium pb-2">Reviews</th>
                          </tr>
                        </thead>
                        <tbody>
                          {overview.feedback_summary.map((row, i) => (
                            <tr key={i} className="border-b border-slate-800/50">
                              <td className="py-2 text-white">{row.advisor_name}</td>
                              <td className="py-2 text-right">
                                <StarRating rating={Math.round(row.avg_rating)} />
                              </td>
                              <td className="py-2 text-right text-slate-400">{row.total_reviews}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </>
                  )}
                </div>

                {/* Detailed feedback */}
                <div className="glass rounded-xl p-5 border border-slate-800/60">
                  <SectionTitle
                    icon={MessageSquare}
                    title="Individual Feedback Comments"
                    count={overview.feedback_details.length}
                  />
                  <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                    {overview.feedback_details.length === 0 ? (
                      <p className="text-slate-500 text-sm py-4 text-center">No feedback yet.</p>
                    ) : (
                      overview.feedback_details.map((f, i) => (
                        <div
                          key={i}
                          className="p-3 rounded-lg bg-slate-900/60 border border-slate-800/60"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-white text-sm font-medium">{f.student_name}</p>
                              <p className="text-slate-400 text-xs">→ {f.advisor_name}</p>
                            </div>
                            <div className="flex-shrink-0">
                              <StarRating rating={f.rating} />
                              <p className="text-slate-500 text-xs text-right mt-0.5">{f.date}</p>
                            </div>
                          </div>
                          {f.comment && (
                            <p className="text-slate-300 text-xs mt-2 italic">"{f.comment}"</p>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="text-center py-20 text-slate-500">
              <BarChart2 className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>Click Refresh to load the dashboard data.</p>
            </div>
          )}
        </TabsContent>

        {/* ══════════════════════════════════════════════════════════════════
            TAB 2 — MEETING NOTES REPOSITORY
            ══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="notes" className="space-y-5">
          <div>
            <h2 className="text-white font-semibold mb-1">Meeting Notes Repository</h2>
            <p className="text-slate-400 text-sm">
              View and download meeting notes across all advisors and students.
            </p>
          </div>

          {/* Filters */}
          <div className="glass rounded-xl p-4 border border-slate-800/60">
            <div className="flex items-center gap-2 mb-3">
              <Filter className="w-4 h-4 text-red-400" />
              <span className="text-white text-sm font-medium">Filters</span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <Label className="text-slate-400 text-xs mb-1">Advisor</Label>
                <Select value={noteAdvisor} onValueChange={setNoteAdvisor}>
                  <SelectTrigger className="h-9 bg-slate-900 border-slate-700 text-white text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1a0507] border-red-900/40">
                    <SelectItem value="all">All Advisors</SelectItem>
                    {notesData?.advisors.map((a) => (
                      <SelectItem key={a.id} value={String(a.id)}>
                        {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-slate-400 text-xs mb-1">Student</Label>
                <Select value={noteStudent} onValueChange={setNoteStudent}>
                  <SelectTrigger className="h-9 bg-slate-900 border-slate-700 text-white text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1a0507] border-red-900/40">
                    <SelectItem value="all">All Students</SelectItem>
                    {notesData?.students.map((s) => (
                      <SelectItem key={s.id} value={String(s.id)}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-slate-400 text-xs mb-1">Month</Label>
                <Select value={noteMonth} onValueChange={setNoteMonth}>
                  <SelectTrigger className="h-9 bg-slate-900 border-slate-700 text-white text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1a0507] border-red-900/40">
                    <SelectItem value="all">All Months</SelectItem>
                    {notesData?.months.map((m) => (
                      <SelectItem key={m} value={m}>
                        {new Date(m + "-01").toLocaleDateString("en-US", {
                          month: "long",
                          year: "numeric",
                        })}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-slate-400 text-xs mb-1">Sort by Date</Label>
                <Select value={noteSort} onValueChange={setNoteSort}>
                  <SelectTrigger className="h-9 bg-slate-900 border-slate-700 text-white text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1a0507] border-red-900/40">
                    <SelectItem value="newest">Newest First</SelectItem>
                    <SelectItem value="oldest">Oldest First</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Results */}
          <div className="flex items-center justify-between">
            <span className="text-slate-400 text-sm">
              {notesData ? `${notesData.total} records found` : ""}
            </span>
            {notesLoading && (
              <div className="flex items-center gap-2 text-slate-400 text-sm">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading…
              </div>
            )}
          </div>

          {notesData && notesData.notes.length === 0 ? (
            <div className="text-center py-16 text-slate-500">
              <BookOpen className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p>No notes match the selected filters.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {(notesData?.notes || []).map((note) => (
                <div
                  key={note.id}
                  className="glass rounded-xl p-4 border border-slate-800/60 hover:border-red-900/40 transition-all"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="text-white font-medium">{note.date}</span>
                        <span className="text-slate-500 text-sm">@ {note.time}</span>
                        <Badge variant="outline" className="text-xs border-red-900/40 text-red-400">
                          {note.advisor_name}
                        </Badge>
                      </div>
                      <p className="text-slate-300 text-sm">
                        <span className="text-slate-400">Student:</span>{" "}
                        <span className="font-medium">{note.student_name}</span>
                        {note.student_university_id && (
                          <span className="text-slate-500"> ({note.student_university_id})</span>
                        )}
                      </p>
                      <p className="text-slate-400 text-sm mt-1">
                        <span className="text-slate-500">Topic:</span> {note.reason}
                      </p>
                      {note.advisor_notes && (
                        <p className="text-slate-400 text-sm mt-1">
                          <span className="text-slate-500">Advisor Notes:</span> {note.advisor_notes}
                        </p>
                      )}
                    </div>
                    <div className="flex-shrink-0">
                      {note.has_file && note.file_url ? (
                        <a
                          href={note.file_url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-white
                                     bg-red-700/80 hover:bg-red-600 border border-red-600/40 transition-all"
                        >
                          <Download className="w-4 h-4" />
                          Download
                        </a>
                      ) : (
                        <span className="text-xs text-slate-500 italic">No file attached</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ══════════════════════════════════════════════════════════════════
            TAB 3 — GENERATE REPORTS
            ══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="reports" className="space-y-6">
          <div>
            <h2 className="text-white font-semibold mb-1">Generate Reports</h2>
            <p className="text-slate-400 text-sm">
              Generate and download performance reports. Use the period filter to scope results.
            </p>
          </div>

          {/* Period selector */}
          <div className="glass rounded-xl p-4 border border-slate-800/60 flex items-end gap-4 flex-wrap">
            <div>
              <Label className="text-slate-400 text-xs mb-1">
                Report Period (optional)
              </Label>
              <Input
                type="month"
                value={reportPeriod}
                onChange={(e) => setReportPeriod(e.target.value)}
                className="h-9 w-48 bg-slate-900 border-slate-700 text-white"
              />
              <p className="text-slate-500 text-xs mt-1">Leave blank for all-time data</p>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {/* General Reports */}
            <div className="glass rounded-xl p-5 border border-slate-800/60 space-y-4">
              <SectionTitle icon={BarChart2} title="General Reports" />

              {/* Overall Summary */}
              <div className="p-4 rounded-lg bg-red-950/20 border border-red-900/30 space-y-3">
                <div>
                  <h4 className="text-white font-medium text-sm">Overall Summary Report</h4>
                  <p className="text-slate-500 text-xs mt-0.5">
                    Total sessions, completion rate, active advisors, and top 5 performers.
                  </p>
                </div>
                <button
                  onClick={generateSummary}
                  disabled={reportsLoading}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm text-white
                             bg-red-700/80 hover:bg-red-600 border border-red-600/40 transition-all disabled:opacity-60"
                >
                  {reportsLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4" />}
                  Generate
                </button>

                {summaryData && (
                  <div className="space-y-3 mt-2">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 text-xs font-medium uppercase tracking-wide">
                        Period: {summaryData.period}
                      </span>
                      <button
                        onClick={() =>
                          exportCsv(
                            [
                              {
                                Period: summaryData.period,
                                Total_Sessions: summaryData.total_sessions,
                                Completed: summaryData.completed,
                                Confirmed: summaryData.confirmed,
                                Cancelled: summaryData.cancelled,
                                Active_Advisors: summaryData.active_advisors,
                                Completion_Rate: `${summaryData.completion_rate}%`,
                              },
                            ],
                            `summary_report_${summaryData.period}.csv`
                          )
                        }
                        className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        CSV
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        ["Total", summaryData.total_sessions],
                        ["Completed", summaryData.completed],
                        ["Confirmed", summaryData.confirmed],
                        ["Cancelled", summaryData.cancelled],
                        ["Advisors", summaryData.active_advisors],
                        ["Rate", `${summaryData.completion_rate}%`],
                      ].map(([k, v]) => (
                        <div key={k} className="text-center p-2 rounded bg-slate-900/60">
                          <p className="text-white font-bold text-lg">{v}</p>
                          <p className="text-slate-500 text-xs">{k}</p>
                        </div>
                      ))}
                    </div>
                    {summaryData.top_performers.length > 0 && (
                      <div>
                        <p className="text-slate-400 text-xs font-medium mb-2">Top Performers</p>
                        {summaryData.top_performers.map((p, i) => (
                          <div key={i} className="flex items-center justify-between py-1">
                            <span className="text-slate-300 text-sm">{p.name}</span>
                            <span className="text-red-400 text-sm font-medium">{p.count} sessions</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Semester Comparison */}
              <div className="p-4 rounded-lg bg-red-950/20 border border-red-900/30 space-y-3">
                <div>
                  <h4 className="text-white font-medium text-sm">Semester Comparison Report</h4>
                  <p className="text-slate-500 text-xs mt-0.5">
                    Side-by-side: all advisors' total sessions, completion rate, and rating.
                  </p>
                </div>
                <button
                  onClick={generateSemester}
                  disabled={reportsLoading}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm text-white
                             bg-red-700/80 hover:bg-red-600 border border-red-600/40 transition-all disabled:opacity-60"
                >
                  {reportsLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4" />}
                  Generate
                </button>

                {semesterData && (
                  <div className="space-y-2 mt-2">
                    <div className="flex justify-end">
                      <button
                        onClick={() =>
                          exportCsv(
                            semesterData.map((r) => ({
                              Advisor: r.advisor_name,
                              Total: r.total_sessions,
                              Completed: r.completed,
                              Avg_Rating: r.avg_rating,
                              Completion_Rate: `${r.completion_rate}%`,
                            })),
                            "semester_comparison.csv"
                          )
                        }
                        className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        CSV
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-slate-800">
                            {["Advisor", "Total", "Completed", "Avg Rating", "Rate%"].map((h) => (
                              <th key={h} className="text-left text-slate-400 text-xs font-medium pb-2 pr-3">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {semesterData.map((row, i) => (
                            <tr key={i} className="border-b border-slate-800/40">
                              <td className="py-1.5 pr-3 text-white">{row.advisor_name}</td>
                              <td className="py-1.5 pr-3 text-slate-300">{row.total_sessions}</td>
                              <td className="py-1.5 pr-3 text-emerald-400">{row.completed}</td>
                              <td className="py-1.5 pr-3 text-amber-400">{row.avg_rating}</td>
                              <td className="py-1.5 text-blue-400">{row.completion_rate}%</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Specific Reports */}
            <div className="glass rounded-xl p-5 border border-slate-800/60 space-y-4">
              <SectionTitle icon={UserCheck} title="Specific Reports" />

              {/* Student Report */}
              <div className="p-4 rounded-lg bg-slate-900/60 border border-slate-800/60 space-y-3">
                <div>
                  <h4 className="text-white font-medium text-sm">Student Report</h4>
                  <p className="text-slate-500 text-xs mt-0.5">
                    Bookings, attendance rate, cancellations, and reviews for a student.
                  </p>
                </div>
                <Select value={selectedStudent} onValueChange={setSelectedStudent}>
                  <SelectTrigger className="h-9 bg-slate-900 border-slate-700 text-white text-sm">
                    <SelectValue placeholder="Select a student…" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1a0507] border-red-900/40">
                    {studentList.map((s) => (
                      <SelectItem key={s.id} value={String(s.id)}>
                        {s.name} {s.student_id ? `(${s.student_id})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <button
                  onClick={generateStudentReport}
                  disabled={!selectedStudent || reportsLoading}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm text-white
                             bg-red-700/80 hover:bg-red-600 border border-red-600/40 transition-all disabled:opacity-60"
                >
                  {reportsLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4" />}
                  Generate
                </button>

                {studentReport && (
                  <div className="space-y-3 mt-1">
                    <div className="flex justify-end">
                      <button
                        onClick={() =>
                          exportCsv(
                            [
                              {
                                Name: studentReport.student.name,
                                ID: studentReport.student.id,
                                Email: studentReport.student.email,
                                Program: studentReport.student.program,
                                Total_Bookings: studentReport.stats.total_bookings,
                                Attendance_Rate: `${studentReport.stats.attendance_rate}%`,
                                Student_Cancellations: studentReport.stats.student_cancellations,
                                Advisor_Cancellations: studentReport.stats.advisor_cancellations,
                              },
                            ],
                            `student_report_${studentReport.student.id}.csv`
                          )
                        }
                        className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        CSV
                      </button>
                    </div>
                    <div className="p-3 rounded-lg bg-red-950/20 border border-red-900/20">
                      <p className="text-white font-semibold">{studentReport.student.name}</p>
                      <p className="text-slate-400 text-xs">{studentReport.student.email}</p>
                      <p className="text-slate-400 text-xs">{studentReport.student.program}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        ["Total Bookings", studentReport.stats.total_bookings],
                        ["Attendance Rate", `${studentReport.stats.attendance_rate}%`],
                        ["Student Cancels", studentReport.stats.student_cancellations],
                        ["Advisor Cancels", studentReport.stats.advisor_cancellations],
                      ].map(([k, v]) => (
                        <div key={k} className="text-center p-2 rounded bg-slate-900/60">
                          <p className="text-white font-bold">{v}</p>
                          <p className="text-slate-500 text-xs">{k}</p>
                        </div>
                      ))}
                    </div>
                    {studentReport.top_advisors.length > 0 && (
                      <div>
                        <p className="text-slate-400 text-xs font-medium mb-1">Top Booked Advisors</p>
                        {studentReport.top_advisors.map((a, i) => (
                          <div key={i} className="flex justify-between text-sm py-0.5">
                            <span className="text-slate-300">{a.name}</span>
                            <span className="text-red-400">{a.count}×</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {studentReport.reviews.length > 0 && (
                      <div>
                        <p className="text-slate-400 text-xs font-medium mb-2">Recent Feedback Written</p>
                        {studentReport.reviews.slice(0, 3).map((r, i) => (
                          <div key={i} className="p-2 rounded bg-slate-900/60 mb-1">
                            <div className="flex items-center justify-between">
                              <span className="text-slate-300 text-xs font-medium">{r.advisor}</span>
                              <StarRating rating={r.rating} />
                            </div>
                            {r.comment && (
                              <p className="text-slate-500 text-xs italic mt-0.5">"{r.comment}"</p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Advisor Report */}
              <div className="p-4 rounded-lg bg-slate-900/60 border border-slate-800/60 space-y-3">
                <div>
                  <h4 className="text-white font-medium text-sm">Advisor Performance Report</h4>
                  <p className="text-slate-500 text-xs mt-0.5">
                    Unique students seen, avg rating, completion rate, and reviews received.
                  </p>
                </div>
                <Select value={selectedAdvisor} onValueChange={setSelectedAdvisor}>
                  <SelectTrigger className="h-9 bg-slate-900 border-slate-700 text-white text-sm">
                    <SelectValue placeholder="Select an advisor…" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1a0507] border-red-900/40">
                    {advisorList.map((a) => (
                      <SelectItem key={a.id} value={String(a.id)}>
                        {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <button
                  onClick={generateAdvisorReport}
                  disabled={!selectedAdvisor || reportsLoading}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm text-white
                             bg-red-700/80 hover:bg-red-600 border border-red-600/40 transition-all disabled:opacity-60"
                >
                  {reportsLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4" />}
                  Generate
                </button>

                {advisorReport && (
                  <div className="space-y-3 mt-1">
                    <div className="flex justify-end">
                      <button
                        onClick={() =>
                          exportCsv(
                            [
                              {
                                Name: advisorReport.advisor.name,
                                Email: advisorReport.advisor.email,
                                Department: advisorReport.advisor.department,
                                Total_Sessions: advisorReport.stats.total_sessions,
                                Unique_Students: advisorReport.stats.unique_students,
                                Avg_Rating: advisorReport.stats.avg_rating,
                                Completion_Rate: `${advisorReport.stats.completion_rate}%`,
                              },
                            ],
                            `advisor_report_${advisorReport.advisor.name.replace(/ /g, "_")}.csv`
                          )
                        }
                        className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        CSV
                      </button>
                    </div>
                    <div className="p-3 rounded-lg bg-red-950/20 border border-red-900/20">
                      <p className="text-white font-semibold">{advisorReport.advisor.name}</p>
                      <p className="text-slate-400 text-xs">{advisorReport.advisor.email}</p>
                      <p className="text-slate-400 text-xs">{advisorReport.advisor.department}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        ["Total Sessions", advisorReport.stats.total_sessions],
                        ["Unique Students", advisorReport.stats.unique_students],
                        ["Avg Rating", advisorReport.stats.avg_rating + " / 5"],
                        ["Completion Rate", `${advisorReport.stats.completion_rate}%`],
                      ].map(([k, v]) => (
                        <div key={k} className="text-center p-2 rounded bg-slate-900/60">
                          <p className="text-white font-bold">{v}</p>
                          <p className="text-slate-500 text-xs">{k}</p>
                        </div>
                      ))}
                    </div>
                    {advisorReport.reviews.length > 0 && (
                      <div>
                        <p className="text-slate-400 text-xs font-medium mb-2">Recent Reviews Received</p>
                        {advisorReport.reviews.slice(0, 3).map((r, i) => (
                          <div key={i} className="p-2 rounded bg-slate-900/60 mb-1">
                            <div className="flex items-center justify-between">
                              <span className="text-slate-300 text-xs font-medium">{r.student}</span>
                              <StarRating rating={r.rating} />
                            </div>
                            {r.comment && (
                              <p className="text-slate-500 text-xs italic mt-0.5">"{r.comment}"</p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Print hint */}
          <div className="flex items-center gap-2 p-3 rounded-lg bg-slate-900/60 border border-slate-700/40 text-slate-400 text-xs">
            <Printer className="w-4 h-4 flex-shrink-0" />
            Tip: Use your browser's Print (Ctrl+P) and select "Save as PDF" to export any report as a PDF document.
          </div>
        </TabsContent>

        {/* ══════════════════════════════════════════════════════════════════
            TAB 4 — PUBLIC HOLIDAYS
            ══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="holidays" className="space-y-6">
          <div>
            <h2 className="text-white font-semibold mb-1">Manage Public Holidays</h2>
            <p className="text-slate-400 text-sm">
              Define public holidays here. Booking slots on these dates will be blocked system-wide.
            </p>
          </div>

          {/* Add form */}
          <div className="glass rounded-xl p-5 border border-slate-800/60">
            <SectionTitle icon={Plus} title="Add New Holiday" />
            <form onSubmit={addHoliday} className="flex flex-wrap items-end gap-4">
              <div>
                <Label className="text-slate-400 text-xs mb-1">Date</Label>
                <Input
                  type="date"
                  value={holidayDate}
                  onChange={(e) => setHolidayDate(e.target.value)}
                  required
                  className="h-10 bg-slate-900 border-slate-700 text-white w-44"
                />
              </div>
              <div className="flex-1 min-w-48">
                <Label className="text-slate-400 text-xs mb-1">Label</Label>
                <Input
                  type="text"
                  value={holidayLabel}
                  onChange={(e) => setHolidayLabel(e.target.value)}
                  placeholder="e.g. National Day"
                  required
                  className="h-10 bg-slate-900 border-slate-700 text-white"
                />
              </div>
              <button
                type="submit"
                className="flex items-center gap-2 h-10 px-5 rounded-lg text-sm text-white
                           bg-red-700 hover:bg-red-600 border border-red-600/40 transition-all ripple"
              >
                <Plus className="w-4 h-4" />
                Add Holiday
              </button>
            </form>
          </div>

          {/* Existing holidays */}
          <div className="glass rounded-xl p-5 border border-slate-800/60">
            <SectionTitle icon={CalendarX} title="Existing Public Holidays" count={holidays.length} />

            {holidaysLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-6 h-6 text-red-500 animate-spin" />
              </div>
            ) : holidays.length === 0 ? (
              <p className="text-slate-500 text-sm py-6 text-center">
                No public holidays defined yet.
              </p>
            ) : (
              <div className="space-y-2">
                {holidays.map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-slate-900/60 border border-slate-800/60
                               hover:border-red-900/40 transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-1.5 rounded-lg bg-red-900/30 border border-red-800/40">
                        <CalendarX className="w-4 h-4 text-red-400" />
                      </div>
                      <div>
                        <p className="text-white font-medium">{h.label}</p>
                        <p className="text-slate-400 text-xs">{h.date}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => deleteHoliday(h.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-red-400
                                 hover:text-white hover:bg-red-700 border border-red-900/40 hover:border-red-600/40
                                 transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        {/* ══════════════════════════════════════════════════════════════════
            TAB 5 — RAW DATA
            ══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="raw" className="space-y-5">
          <div className="flex items-start justify-between flex-wrap gap-4">
            <div>
              <h2 className="text-white font-semibold mb-1">Raw Appointments Data</h2>
              <p className="text-slate-400 text-sm">
                Full read-only view of the entire appointments dataset.
              </p>
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <button
                onClick={fetchRawData}
                disabled={rawLoading}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm text-slate-400
                           hover:text-white hover:bg-red-900/30 border border-red-900/30 transition-all"
              >
                <RefreshCw className={`w-4 h-4 ${rawLoading ? "animate-spin" : ""}`} />
                Refresh
              </button>
              <button
                onClick={() =>
                  exportCsv(
                    filteredRaw.map((a) => ({
                      ID: a.id,
                      Student: a.student_name,
                      Student_ID: a.student_id,
                      Student_Email: a.student_email,
                      Advisor: a.advisor_name,
                      Date: a.date,
                      Time: a.time,
                      Duration_min: a.duration,
                      Status: a.status,
                      Reason: a.reason,
                      Location: a.location,
                      Rating: a.feedback_rating || "",
                      Comment: a.feedback_comment,
                      Booked_By: a.booked_by,
                      Created: a.created_at,
                    })),
                    "appointments_raw.csv"
                  )
                }
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm text-white
                           bg-red-700/80 hover:bg-red-600 border border-red-600/40 transition-all"
              >
                <Download className="w-4 h-4" />
                Export CSV
              </button>
            </div>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <Input
              type="text"
              placeholder="Search by student, advisor, status, or ID…"
              value={rawSearch}
              onChange={(e) => setRawSearch(e.target.value)}
              className="pl-9 h-10 bg-slate-900 border-slate-700 text-white"
            />
          </div>

          {rawLoading ? (
            <div className="flex justify-center py-20">
              <Loader2 className="w-8 h-8 text-red-500 animate-spin" />
            </div>
          ) : (
            <div className="glass rounded-xl border border-slate-800/60 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-900/60">
                      {[
                        "#", "Student", "ID", "Advisor", "Date", "Time",
                        "Status", "Rating", "Reason",
                      ].map((h) => (
                        <th
                          key={h}
                          className="text-left text-slate-400 text-xs font-medium px-4 py-3 whitespace-nowrap"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRaw.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="text-center text-slate-500 py-12">
                          {rawData.length === 0
                            ? "Click Refresh to load data."
                            : "No results match your search."}
                        </td>
                      </tr>
                    ) : (
                      filteredRaw.map((apt) => (
                        <tr
                          key={apt.id}
                          className="border-b border-slate-800/50 hover:bg-red-950/10 transition-colors"
                        >
                          <td className="px-4 py-2.5 text-slate-500 text-xs">{apt.id}</td>
                          <td className="px-4 py-2.5">
                            <div>
                              <p className="text-white font-medium">{apt.student_name}</p>
                              <p className="text-slate-500 text-xs">{apt.student_email}</p>
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-slate-400 text-xs">{apt.student_id || "—"}</td>
                          <td className="px-4 py-2.5 text-slate-300">{apt.advisor_name}</td>
                          <td className="px-4 py-2.5 text-slate-300 whitespace-nowrap">{apt.date}</td>
                          <td className="px-4 py-2.5 text-slate-400">{apt.time}</td>
                          <td className="px-4 py-2.5">
                            <StatusBadge status={apt.status} />
                          </td>
                          <td className="px-4 py-2.5">
                            {apt.feedback_rating > 0 ? (
                              <StarRating rating={apt.feedback_rating} />
                            ) : (
                              <span className="text-slate-600 text-xs">—</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-slate-400 text-xs max-w-[200px] truncate">
                            {apt.reason}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              {filteredRaw.length > 0 && (
                <div className="px-4 py-2 border-t border-slate-800/60 text-xs text-slate-500">
                  Showing {filteredRaw.length} of {rawData.length} records
                </div>
              )}
            </div>
          )}
        </TabsContent>

        {/* ══════════════════════════════════════════════════════════════════
            TAB 6 — MANAGE
            ══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="manage" className="space-y-6">

          {/* ── Section selector dropdown ────────────────────────────────── */}
          <div className="glass rounded-2xl border border-slate-800/60 p-5">
            <Label className="text-slate-300 text-xs mb-2 block flex items-center gap-1.5">
              <ChevronDown className="w-3.5 h-3.5" /> What would you like to do?
            </Label>
            <Select value={manageSection} onValueChange={setManageSection}>
              <SelectTrigger className="bg-[#0d0203]/60 border-slate-700/60 text-white text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="advisor">Create Advisor Account</SelectItem>
                <SelectItem value="schedule">Upload Schedule File</SelectItem>
                <SelectItem value="program">Add / Update Program</SelectItem>
                <SelectItem value="prereqs">Load Prerequisites &amp; Corequisites</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* ── Section A: Create Advisor ────────────────────────────────── */}
          {manageSection === "advisor" && (
          <div className="glass rounded-2xl border border-slate-800/60 p-6">
            <SectionTitle icon={UserPlus} title="Create Advisor Account" />
            <p className="text-slate-400 text-sm mb-5">
              Advisor accounts created here are immediately active — no email verification step.
              The advisor can log in straight away with the credentials you set.
            </p>

            <form onSubmit={handleCreateAdvisor} className="space-y-5">
              {/* Name row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label className="text-slate-300 text-xs mb-1.5 block">First Name *</Label>
                  <input
                    required
                    value={advisorForm.first_name}
                    onChange={(e) => setAdvisorForm({ ...advisorForm, first_name: e.target.value })}
                    placeholder="e.g. Sarah"
                    className="w-full bg-[#0d0203]/60 border border-slate-700/60 text-white
                               rounded-lg px-3 py-2 text-sm focus:outline-none
                               focus:border-red-700/60 placeholder:text-slate-600"
                  />
                </div>
                <div>
                  <Label className="text-slate-300 text-xs mb-1.5 block">Last Name *</Label>
                  <input
                    required
                    value={advisorForm.last_name}
                    onChange={(e) => setAdvisorForm({ ...advisorForm, last_name: e.target.value })}
                    placeholder="e.g. Johnson"
                    className="w-full bg-[#0d0203]/60 border border-slate-700/60 text-white
                               rounded-lg px-3 py-2 text-sm focus:outline-none
                               focus:border-red-700/60 placeholder:text-slate-600"
                  />
                </div>
              </div>

              {/* Email + Password row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label className="text-slate-300 text-xs mb-1.5 block">University Email *</Label>
                  <input
                    required
                    type="email"
                    value={advisorForm.email}
                    onChange={(e) => setAdvisorForm({ ...advisorForm, email: e.target.value })}
                    placeholder="advisor@aurak.ac.ae"
                    className="w-full bg-[#0d0203]/60 border border-slate-700/60 text-white
                               rounded-lg px-3 py-2 text-sm focus:outline-none
                               focus:border-red-700/60 placeholder:text-slate-600"
                  />
                </div>
                <div>
                  <Label className="text-slate-300 text-xs mb-1.5 block">Password *</Label>
                  <input
                    required
                    type="password"
                    value={advisorForm.password}
                    onChange={(e) => setAdvisorForm({ ...advisorForm, password: e.target.value })}
                    placeholder="Set a strong password"
                    className="w-full bg-[#0d0203]/60 border border-slate-700/60 text-white
                               rounded-lg px-3 py-2 text-sm focus:outline-none
                               focus:border-red-700/60 placeholder:text-slate-600"
                  />
                </div>
              </div>

              {/* Department */}
              <div>
                <Label className="text-slate-300 text-xs mb-1.5 block flex items-center gap-1.5">
                  <Building className="w-3.5 h-3.5" /> Department *
                </Label>
                <input
                  required
                  value={advisorForm.department}
                  onChange={(e) => setAdvisorForm({ ...advisorForm, department: e.target.value })}
                  placeholder="e.g. Computer Science & Engineering"
                  className="w-full bg-[#0d0203]/60 border border-slate-700/60 text-white
                             rounded-lg px-3 py-2 text-sm focus:outline-none
                             focus:border-red-700/60 placeholder:text-slate-600"
                />
              </div>

              {/* Office + Assigned Majors row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label className="text-slate-300 text-xs mb-1.5 block flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" /> Office Location
                  </Label>
                  <input
                    value={advisorForm.office_location}
                    onChange={(e) => setAdvisorForm({ ...advisorForm, office_location: e.target.value })}
                    placeholder="K-136, Building K"
                    className="w-full bg-[#0d0203]/60 border border-slate-700/60 text-white
                               rounded-lg px-3 py-2 text-sm focus:outline-none
                               focus:border-red-700/60 placeholder:text-slate-600"
                  />
                </div>
                <div>
                  <Label className="text-slate-300 text-xs mb-1.5 block flex items-center gap-1.5">
                    <GraduationCap className="w-3.5 h-3.5" /> Assigned Majors
                  </Label>
                  <Select
                    value={advisorForm.assigned_majors[0] || ""}
                    onValueChange={(val) =>
                      setAdvisorForm({
                        ...advisorForm,
                        assigned_majors: advisorForm.assigned_majors.includes(val)
                          ? advisorForm.assigned_majors.filter((m) => m !== val)
                          : [...advisorForm.assigned_majors, val],
                      })
                    }
                  >
                    <SelectTrigger className="bg-[#0d0203]/60 border-slate-700/60 text-white">
                      <SelectValue placeholder="Select major(s)" />
                    </SelectTrigger>
                    <SelectContent>
                      {["Computer Science","Computer Engineering","Software Engineering",
                        "Electrical Engineering","Civil Engineering","Architecture"].map((m) => (
                        <SelectItem key={m} value={m}>{m}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {advisorForm.assigned_majors.length > 0 && (
                    <p className="text-xs text-slate-500 mt-1">
                      Selected: {advisorForm.assigned_majors.join(", ")}
                    </p>
                  )}
                </div>
              </div>

              {/* Bio */}
              <div>
                <Label className="text-slate-300 text-xs mb-1.5 block">Bio (optional)</Label>
                <textarea
                  rows={2}
                  value={advisorForm.bio}
                  onChange={(e) => setAdvisorForm({ ...advisorForm, bio: e.target.value })}
                  placeholder="A short description shown on the advisor's profile…"
                  className="w-full bg-[#0d0203]/60 border border-slate-700/60 text-white
                             rounded-lg px-3 py-2 text-sm focus:outline-none
                             focus:border-red-700/60 placeholder:text-slate-600 resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={creatingAdvisor}
                className="flex items-center gap-2 px-5 py-2.5 bg-red-700 hover:bg-red-600
                           disabled:opacity-50 text-white rounded-lg text-sm font-medium
                           transition-colors"
              >
                {creatingAdvisor ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Creating Advisor…</>
                ) : (
                  <><UserPlus className="w-4 h-4" /> Create Advisor Account</>
                )}
              </button>
            </form>
          </div>
          )}

          {/* ── Section B: Upload Schedule File ──────────────────────────── */}
          {manageSection === "schedule" && (
          <div className="glass rounded-2xl border border-slate-800/60 p-6">
            <SectionTitle icon={Upload} title="Upload Schedule File" />
            <p className="text-slate-400 text-sm mb-5">
              Upload a <span className="text-white font-medium">.docx</span> schedule file.
              It will be saved and automatically parsed — courses will be extracted exactly
              as when added through Django Admin.
            </p>

            <form onSubmit={handleUploadSchedule} className="space-y-5">
              {/* Academic Year */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label className="text-slate-300 text-xs mb-1.5 block">Academic Year *</Label>
                  <input
                    required
                    value={schedAcademicYear}
                    onChange={(e) => setSchedAcademicYear(e.target.value)}
                    placeholder="e.g. 2024-2025"
                    className="w-full bg-[#0d0203]/60 border border-slate-700/60 text-white
                               rounded-lg px-3 py-2 text-sm focus:outline-none
                               focus:border-red-700/60 placeholder:text-slate-600"
                  />
                  <p className="text-xs text-slate-600 mt-1">Format: 2021-2022 (Fall 2021 to Spring 2022)</p>
                </div>

                {/* Major */}
                <div>
                  <Label className="text-slate-300 text-xs mb-1.5 block">Major *</Label>
                  <Select value={schedMajor} onValueChange={setSchedMajor}>
                    <SelectTrigger className="bg-[#0d0203]/60 border-slate-700/60 text-white">
                      <SelectValue placeholder="Select major" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CS">Computer Science</SelectItem>
                      <SelectItem value="CE">Computer Engineering</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* File upload */}
              <div>
                <Label className="text-slate-300 text-xs mb-1.5 block">DOCX File *</Label>
                <label
                  className="flex items-center gap-3 w-full cursor-pointer
                             bg-[#0d0203]/60 border border-dashed border-slate-700/60
                             hover:border-red-700/50 rounded-lg px-4 py-5 transition-colors"
                >
                  <Upload className="w-5 h-5 text-slate-400 flex-shrink-0" />
                  <span className="text-sm text-slate-400">
                    {schedFile ? schedFile.name : "Click to choose a .docx file…"}
                  </span>
                  <input
                    type="file"
                    accept=".docx"
                    className="hidden"
                    onChange={(e) => setSchedFile(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={uploadingSchedule || !schedMajor}
                className="flex items-center gap-2 px-5 py-2.5 bg-red-700 hover:bg-red-600
                           disabled:opacity-50 text-white rounded-lg text-sm font-medium
                           transition-colors"
              >
                {uploadingSchedule ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Uploading &amp; Parsing…</>
                ) : (
                  <><Upload className="w-4 h-4" /> Upload Schedule</>
                )}
              </button>
            </form>
          </div>
          )}

          {/* ── Section C: Add / Update Program ─────────────────────── */}
          {manageSection === "program" && (
          <div className="glass rounded-2xl border border-slate-800/60 p-6">
            <SectionTitle icon={GraduationCap} title="Add / Update Program" />
            <p className="text-slate-400 text-sm mb-5">
              Add a new academic program or update an existing one. Programs link
              students to their degree plans and course flowcharts.
            </p>

            <form onSubmit={handleAddProgram} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label className="text-slate-300 text-xs mb-1.5 block">Program Code *</Label>
                  <input
                    required
                    value={programForm.code}
                    onChange={(e) => setProgramForm({ ...programForm, code: e.target.value.toUpperCase() })}
                    placeholder="e.g. CS, CE, SE"
                    maxLength={10}
                    className="w-full bg-[#0d0203]/60 border border-slate-700/60 text-white
                               rounded-lg px-3 py-2 text-sm focus:outline-none
                               focus:border-red-700/60 placeholder:text-slate-600"
                  />
                  <p className="text-xs text-slate-600 mt-1">Short unique code, max 10 chars — stored uppercase</p>
                </div>
                <div>
                  <Label className="text-slate-300 text-xs mb-1.5 block">Program Full Name *</Label>
                  <input
                    required
                    value={programForm.name}
                    onChange={(e) => setProgramForm({ ...programForm, name: e.target.value })}
                    placeholder="e.g. Computer Science"
                    maxLength={100}
                    className="w-full bg-[#0d0203]/60 border border-slate-700/60 text-white
                               rounded-lg px-3 py-2 text-sm focus:outline-none
                               focus:border-red-700/60 placeholder:text-slate-600"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={addingProgram}
                className="flex items-center gap-2 px-5 py-2.5 bg-red-700 hover:bg-red-600
                           disabled:opacity-50 text-white rounded-lg text-sm font-medium
                           transition-colors"
              >
                {addingProgram ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Saving Program…</>
                ) : (
                  <><GraduationCap className="w-4 h-4" /> Save Program</>
                )}
              </button>
            </form>
          </div>
          )}

          {/* ── Section D: Load Prerequisites & Corequisites ───────────── */}
          {manageSection === "prereqs" && (
          <div className="glass rounded-2xl border border-slate-800/60 p-6">
            <SectionTitle icon={BookOpen} title="Load Prerequisites &amp; Corequisites" />
            <p className="text-slate-400 text-sm mb-5">
              Upload <span className="text-white font-medium">COURSE DESCRIPTIONS.docx</span> to
              rebuild all prerequisite and corequisite arrows in the database.
              This is the same as running{" "}
              <code className="text-red-400 text-xs bg-slate-800 px-1 py-0.5 rounded">load_all_prereqs_coreqs.py</code>{" "}
              from the terminal — but the file is sent directly, no server path needed.
            </p>
            <p className="text-slate-500 text-xs mb-1">When to use this:</p>
            <ul className="text-slate-400 text-xs list-disc list-inside mb-6 space-y-1">
              <li>After uploading a new schedule (if auto-load failed or was skipped)</li>
              <li>Any time course-flow arrows are missing</li>
              <li>After COURSE DESCRIPTIONS.docx is updated with new courses</li>
            </ul>

            {prereqResult && (
              <div className="mb-5 p-4 rounded-lg bg-emerald-950/40 border border-emerald-800/40 text-sm">
                <p className="text-emerald-400 font-medium mb-1">✅ Loaded successfully</p>
                <p className="text-slate-300">{prereqResult.prereqs_created} prerequisite records</p>
                <p className="text-slate-300">{prereqResult.coreqs_created} corequisite records</p>
              </div>
            )}

            <form onSubmit={handleLoadPrereqs} className="space-y-5">
              <div>
                <Label className="text-slate-300 text-xs mb-1.5 block">COURSE DESCRIPTIONS.docx *</Label>
                <label
                  className="flex items-center gap-3 w-full cursor-pointer
                             bg-[#0d0203]/60 border border-dashed border-slate-700/60
                             hover:border-red-700/50 rounded-lg px-4 py-5 transition-colors"
                >
                  <BookOpen className="w-5 h-5 text-slate-400 flex-shrink-0" />
                  <span className="text-sm text-slate-400">
                    {prereqFile ? prereqFile.name : "Click to choose COURSE DESCRIPTIONS.docx…"}
                  </span>
                  <input
                    type="file"
                    accept=".docx"
                    className="hidden"
                    onChange={(e) => { setPrereqFile(e.target.files?.[0] ?? null); setPrereqResult(null); }}
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={loadingPrereqs || !prereqFile}
                className="flex items-center gap-2 px-5 py-2.5 bg-red-700 hover:bg-red-600
                           disabled:opacity-50 text-white rounded-lg text-sm font-medium
                           transition-colors"
              >
                {loadingPrereqs ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Loading… (this may take a moment)</>
                ) : (
                  <><BookOpen className="w-4 h-4" /> Run Prereq / Coreq Loader</>
                )}
              </button>
            </form>
          </div>
          )}

        </TabsContent>
      </Tabs>
    </div>
  );
};

export default ManagerDashboard;

import { useState, useEffect, useRef } from "react";
import { Upload, FileText, Search, Filter, ArrowRight, CheckCircle2, Clock, Circle, Users, UserCheck, X, LogOut, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import axios from "axios";

interface Course {
  id: number;
  course_code: string;
  course_title: string;
  credits: number;
  grade: string;
  quality_points: number | null;
  status: "completed" | "in_progress" | "failed" | "withdrawn" | "pending";
  term: string;
  r_flag: string;
}

interface FlowchartCourse {
  code: string;
  title: string;
  credits: number;
  year: string;
  semester: string;
  status?: string;
  grade?: string;
}

interface StudentSearchResult {
  id: number;
  first_name: string;
  last_name: string;
  student_id: string;
  program: string;
  has_transcript: boolean;
}

interface TranscriptData {
  id: number;
  student_name: string;
  school: string;
  program_name: string;
  admitted_term: string;
  level_standing: string;
  nationality: string;
  filename: string;
  uploaded_at: string;
  updated_at: string;
  courses: Course[];
  stats: {
    completed: number;
    in_progress: number;
    pending: number;
    credits_earned: number;
  };
}

const API_BASE_URL = "http://localhost:8000/api";

const Transcript = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<TranscriptData | null>(null);
  const [flowchartData, setFlowchartData] = useState<FlowchartCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [flowchartWarning, setFlowchartWarning] = useState<string | null>(null);
  const [userType, setUserType] = useState<string | null>(null);
  const [currentStudentId, setCurrentStudentId] = useState<string | null>(null);

  // Advisor student session state
  const [studentQuery, setStudentQuery] = useState("");
  const [studentResults, setStudentResults] = useState<StudentSearchResult[]>([]);
  const [studentSearchLoading, setStudentSearchLoading] = useState(false);
  const [showResults, setShowResults] = useState(false);
  // sessionType: 'loaded' = loaded from existing student account, 'uploaded' = advisor uploaded CSV
  const [sessionType, setSessionType] = useState<'loaded' | 'uploaded' | null>(null);
  const [currentStudentName, setCurrentStudentName] = useState<string | null>(null);

  useEffect(() => {
    const storedUserType = localStorage.getItem("user_type");
    const storedStudentId = localStorage.getItem("current_student_id");
    const storedSessionType = localStorage.getItem("advisor_session_type") as 'loaded' | 'uploaded' | null;
    const storedStudentName = localStorage.getItem("current_student_name");
    setUserType(storedUserType);
    setCurrentStudentId(storedStudentId);
    setSessionType(storedSessionType);
    setCurrentStudentName(storedStudentName);
    
    fetchTranscript();
    fetchFlowchartData();
  }, []);

  const fetchTranscript = async () => {
    try {
      setLoading(true);
      setError(null);
      const token = localStorage.getItem("access_token");
      const userType = localStorage.getItem("user_type");
      const currentStudentId = localStorage.getItem("current_student_id");
      
      // Build query params for advisor
      const queryParams = (userType === 'advisor' && currentStudentId) 
        ? `?student_id=${currentStudentId}` 
        : '';
      
      const response = await axios.get(`${API_BASE_URL}/transcript/${queryParams}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      
      setTranscript(response.data);
    } catch (err: any) {
      if (err.response?.status === 404) {
        // No transcript uploaded yet - not an error
        setTranscript(null);
      } else {
        console.error("Error fetching transcript:", err);
        setError("Failed to load transcript");
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchFlowchartData = async () => {
    try {
      const token = localStorage.getItem("access_token");
      const userType = localStorage.getItem("user_type");
      const currentStudentId = localStorage.getItem("current_student_id");
      
      // Build query params for advisor
      const queryParams = (userType === 'advisor' && currentStudentId) 
        ? `?student_id=${currentStudentId}` 
        : '';
        
      const response = await axios.get(`${API_BASE_URL}/flowchart/${queryParams}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      
      // Extract courses with status
      if (response.data && response.data.courses) {
        setFlowchartData(response.data.courses);
        setFlowchartWarning(null);
      }
    } catch (err: any) {
      console.error("Error fetching flowchart data:", err);
      const backendMessage =
        err?.response?.data?.error ||
        err?.response?.data?.detail ||
        err?.message ||
        "Unable to load course flow data.";
      setFlowchartWarning(
        `Course flow data could not be loaded (${backendMessage}). Pending count may be incomplete until this is resolved.`
      );
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.name.endsWith('.csv')) {
      setError("Please upload a CSV file");
      setSuccessMessage(null);
      return;
    }

    try {
      setUploading(true);
      setError(null);
      setSuccessMessage(null);
      const token = localStorage.getItem("access_token");
      
      if (!token) {
        setError("You must be logged in to upload a transcript");
        setUploading(false);
        return;
      }

      const formData = new FormData();
      formData.append("file", file);

      const response = await axios.post(
        `${API_BASE_URL}/transcript/upload/`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "multipart/form-data",
          },
        }
      );

      setTranscript(response.data.data);
      setSuccessMessage(`Transcript uploaded successfully! ${response.data.data.courses.length} courses loaded.`);
      
      // Log semester GPAs for debugging
      console.log("[TRANSCRIPT] Upload successful");
      console.log("[TRANSCRIPT] Semester GPAs saved:", response.data.data.meta?.semester_gpas);
      if (response.data.data.meta?.semester_gpas) {
        Object.entries(response.data.data.meta.semester_gpas).forEach(([semester, data]: [string, any]) => {
          console.log(`[TRANSCRIPT] ${semester}: GPA = ${data.gpa}, CGPA = ${data.cgpa}`);
        });
      } else {
        console.warn("[TRANSCRIPT] WARNING: No semester_gpas found in uploaded transcript!");
      }
      
      // For advisors, store the current student context
      const userType = localStorage.getItem("user_type");
      if (userType === 'advisor' && response.data.student_id) {
        localStorage.setItem("current_student_id", response.data.student_id);
        localStorage.setItem("advisor_session_type", "uploaded");
        if (response.data.student_name) {
          localStorage.setItem("current_student_name", response.data.student_name);
          setCurrentStudentName(response.data.student_name);
        }
        setCurrentStudentId(response.data.student_id);
        setSessionType("uploaded");
        // Clear any cached schedule data and temporary major selection when switching students
        sessionStorage.removeItem("scheduleResults");
        sessionStorage.removeItem("advisor_temp_major");
        console.log("[TRANSCRIPT] Cleared cached schedule data and major selection for new student");
      } else if (userType === 'student') {
        // Clear schedule cache for students too when uploading new transcript
        sessionStorage.removeItem("scheduleResults");
        console.log("[TRANSCRIPT] Cleared cached schedule data for new transcript");
      }
      
      fetchFlowchartData(); // Refresh flowchart data to update pending courses
      console.log("Upload successful:", response.data.message);
      console.log("Rules applied:", response.data.rules_applied);
    } catch (err: any) {
      console.error("Error uploading transcript:", err);
      console.error("Error response:", err.response?.data);
      
      if (err.response?.status === 401) {
        setError("Authentication failed. Please log in again.");
      } else if (err.response?.data?.error) {
        setError(err.response.data.error);
      } else if (err.message) {
        setError(`Upload failed: ${err.message}`);
      } else {
        setError("Failed to upload transcript. Please try again.");
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      const fakeEvent = {
        target: {
          files: [file],
        },
      } as any;
      handleFileUpload(fakeEvent);
    }
  };

  const handleReset = async () => {
    // Show confirmation dialog
    const confirmed = window.confirm(
      "Are you sure you want to reset this transcript? This will permanently delete the uploaded transcript data from the database."
    );
    
    if (!confirmed) return;
    
    try {
      setLoading(true);
      setError(null);
      const token = localStorage.getItem("access_token");
      const studentId = localStorage.getItem("current_student_id");
      
      console.log("Reset attempt - Student ID:", studentId);
      
      if (!studentId) {
        setError("No student context found.");
        setLoading(false);
        return;
      }
      
      // Delete the transcript from DB
      console.log("Calling DELETE API with student_id:", studentId);
      const response = await axios.delete(`${API_BASE_URL}/transcript/delete/?student_id=${studentId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      
      console.log("Delete successful:", response.data);
      
      // Clear localStorage
      localStorage.removeItem("current_student_id");
      localStorage.removeItem("current_student_name");
      localStorage.removeItem("advisor_session_type");
      
      // Clear any cached schedule data and temporary major selection
      sessionStorage.removeItem("scheduleResults");
      sessionStorage.removeItem("advisor_temp_major");
      
      // Clear state
      setTranscript(null);
      setCurrentStudentId(null);
      setCurrentStudentName(null);
      setSessionType(null);
      setSuccessMessage("Transcript deleted successfully. You can now upload a new transcript or load a student by account.");
      
      // Refresh the page after a short delay
      setTimeout(() => {
        window.location.href = "/dashboard";
      }, 1500);
    } catch (err: any) {
      console.error("Error resetting transcript:", err);
      setError(err.response?.data?.error || "Failed to reset transcript. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Search students by name or ID (advisor only)
  const searchStudents = async (query: string) => {
    if (query.length < 2) {
      setStudentResults([]);
      setShowResults(false);
      return;
    }
    try {
      setStudentSearchLoading(true);
      const token = localStorage.getItem("access_token");
      const response = await axios.get(`${API_BASE_URL}/auth/students/search/?q=${encodeURIComponent(query)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setStudentResults(response.data);
      setShowResults(true);
    } catch (err) {
      console.error("Error searching students:", err);
      setStudentResults([]);
    } finally {
      setStudentSearchLoading(false);
    }
  };

  // Load an existing student's data into the advisor session (no DB changes)
  const handleLoadStudent = async (student: StudentSearchResult) => {
    if (!student.has_transcript) {
      setError(`${student.first_name} ${student.last_name} does not have a transcript uploaded yet.`);
      setShowResults(false);
      setStudentQuery("");
      return;
    }
    setShowResults(false);
    setStudentQuery("");
    setError(null);

    // Store student context in localStorage
    localStorage.setItem("current_student_id", student.student_id);
    localStorage.setItem("current_student_name", `${student.first_name} ${student.last_name}`);
    localStorage.setItem("advisor_session_type", "loaded");
    sessionStorage.removeItem("scheduleResults");
    sessionStorage.removeItem("advisor_temp_major");

    setCurrentStudentId(student.student_id);
    setCurrentStudentName(`${student.first_name} ${student.last_name}`);
    setSessionType("loaded");

    // Fetch their transcript
    await fetchTranscript();
    await fetchFlowchartData();
    setSuccessMessage(`Session started for ${student.first_name} ${student.last_name} (${student.student_id})`);
  };

  // End advisor session for a student loaded by account - NO database deletion
  const handleEndSession = () => {
    const confirmed = window.confirm(
      `End session for ${currentStudentName || currentStudentId}? Their data will NOT be deleted from the database.`
    );
    if (!confirmed) return;

    // Clear advisor session state only - no DB delete
    localStorage.removeItem("current_student_id");
    localStorage.removeItem("current_student_name");
    localStorage.removeItem("advisor_session_type");
    sessionStorage.removeItem("scheduleResults");
    sessionStorage.removeItem("advisor_temp_major");

    setTranscript(null);
    setCurrentStudentId(null);
    setCurrentStudentName(null);
    setSessionType(null);
    setSuccessMessage("Session ended. Student data is safe in the database.");

    setTimeout(() => {
      window.location.href = "/dashboard";
    }, 1500);
  };

  const courses = transcript?.courses || [];
  
  // Extract pending courses from flowchart data
  const pendingCourses: Course[] = flowchartData
    .filter(fc => fc.status === "pending")
    .map((fc, index) => ({
      id: -(index + 1), // Negative ID to distinguish from transcript courses
      course_code: fc.code,
      course_title: fc.title,
      credits: fc.credits || 0,
      grade: "",
      quality_points: null,
      status: "pending" as const,
      term: `${fc.year} ${fc.semester}`,
      r_flag: ""
    }));
  
  // Combine transcript courses with pending courses
  const allCourses = [...courses, ...pendingCourses];
  
  const filteredCourses = allCourses.filter((course) => {
    const matchesSearch = 
      course.course_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      course.course_title.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = !filterStatus || course.status === filterStatus.toLowerCase().replace(" ", "_");
    return matchesSearch && matchesFilter;
  });

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckCircle2 className="w-4 h-4 text-status-completed" />;
      case "in_progress":
        return <Clock className="w-4 h-4 text-status-in-progress" />;
      default:
        return <Circle className="w-4 h-4 text-status-pending" />;
    }
  };

  const getStatusClass = (status: string) => {
    switch (status) {
      case "completed":
        return "status-completed";
      case "in_progress":
        return "status-in-progress";
      default:
        return "status-pending";
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "completed":
        return "Completed";
      case "in_progress":
        return "In Progress";
      case "failed":
        return "Failed";
      case "withdrawn":
        return "Withdrawn";
      case "pending":
        return "Pending";
      default:
        return status;
    }
  };

  // Parse semester from term (e.g., "Fall 2023" -> "Fall")
  const parseSemester = (term: string): string => {
    if (!term) return "—";
    const match = term.match(/^(Fall|Spring|Summer)/i);
    return match ? match[1] : term;
  };

  // Parse year from term (e.g., "Fall 2023" -> "2023")
  const parseYear = (term: string): string => {
    if (!term) return "—";
    const match = term.match(/\d{4}/);
    return match ? match[0] : "—";
  };

  const stats = {
    completed: transcript?.stats?.completed || 0,
    in_progress: transcript?.stats?.in_progress || 0,
    pending: pendingCourses.length, // Dynamic count from flowchart
    credits_earned: transcript?.stats?.credits_earned || 0,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold font-display text-slate-100 mb-1">Academic Transcript</h1>
        <p className="text-sm text-slate-500">Upload and view your course records</p>
      </div>

      {/* Error Message */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4">
          <p className="text-red-400 text-sm">{error}</p>
        </div>
      )}

      {/* Success Message */}
      {successMessage && (
        <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4">
          <p className="text-emerald-400 text-sm">{successMessage}</p>
        </div>
      )}

      {flowchartWarning && (
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-amber-400 mt-0.5" />
          <p className="text-amber-300 text-sm">{flowchartWarning}</p>
        </div>
      )}

      {/* Advisor: Find Student by Account (only when no active session) */}
      {userType === 'advisor' && !currentStudentId && (
        <div className="bg-slate-900/30 backdrop-blur-sm border border-cyan-500/20 rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-3">
            <Users className="w-5 h-5 text-cyan-400" />
            <h3 className="text-base font-display font-semibold text-slate-100">Find Student by Account</h3>
          </div>
          <p className="text-sm text-slate-500 mb-4">
            Search for a student who already has an account to load their transcript and data for this session. 
            Their data will <strong className="text-slate-400">not</strong> be modified or deleted.
          </p>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600 z-10" />
            <Input
              placeholder="Search by student name or ID..."
              value={studentQuery}
              onChange={(e) => {
                setStudentQuery(e.target.value);
                searchStudents(e.target.value);
              }}
              onFocus={() => studentResults.length > 0 && setShowResults(true)}
              className="pl-10 bg-slate-800/40 border-white/[0.06] text-slate-200 placeholder:text-slate-600 focus:border-cyan-500/30"
            />
            {studentSearchLoading && (
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">Searching...</span>
            )}
            {/* Search Results Dropdown */}
            {showResults && studentResults.length > 0 && (
              <div className="absolute z-50 w-full mt-1 bg-slate-900/95 backdrop-blur-sm border border-white/[0.08] rounded-xl shadow-[0_0_40px_rgba(0,0,0,0.5)] max-h-64 overflow-y-auto">
                {studentResults.map((student) => (
                  <button
                    key={student.id}
                    className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/[0.04] transition-colors text-left border-b border-white/[0.04] last:border-0"
                    onClick={() => handleLoadStudent(student)}
                  >
                    <div>
                      <span className="font-medium text-slate-200">{student.first_name} {student.last_name}</span>
                      <span className="ml-2 text-xs text-slate-500">({student.student_id})</span>
                      {student.program && (
                        <span className="ml-2 text-xs text-slate-600">• {student.program}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {student.has_transcript ? (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/10">
                          Has Transcript
                        </span>
                      ) : (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/10">
                          No Transcript
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
            {showResults && studentResults.length === 0 && studentQuery.length >= 2 && !studentSearchLoading && (
              <div className="absolute z-50 w-full mt-1 bg-slate-900/95 backdrop-blur-sm border border-white/[0.08] rounded-xl shadow-lg px-4 py-3 text-sm text-slate-500">
                No students found matching "{studentQuery}"
              </div>
            )}
          </div>
        </div>
      )}

      {/* Advisor: Active Session Banner */}
      {userType === 'advisor' && currentStudentId && (
        <div className={cn(
          "bg-slate-900/30 backdrop-blur-sm rounded-2xl border p-4",
          sessionType === 'loaded' ? "border-blue-500/20" : "border-amber-500/20"
        )}>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <UserCheck className={cn("w-5 h-5", sessionType === 'loaded' ? "text-blue-400" : "text-amber-400")} />
              <div>
                <p className="font-semibold text-sm text-slate-200">
                  {sessionType === 'loaded' ? "Viewing Student Account" : "Uploaded Transcript Session"}
                </p>
                <p className="text-xs text-slate-500">
                  {currentStudentName ? `${currentStudentName} • ` : ""}{currentStudentId}
                  {sessionType === 'loaded'
                    ? " — loaded from student's account (data is safe)"
                    : " — uploaded by advisor"}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              {sessionType === 'loaded' ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2 border-blue-500/30 text-blue-400 hover:bg-blue-500/10"
                  onClick={handleEndSession}
                >
                  <LogOut className="w-4 h-4" />
                  End Session
                </Button>
              ) : (
                <Button
                  variant="destructive"
                  size="sm"
                  className="gap-2"
                  onClick={handleReset}
                  disabled={loading}
                >
                  <X className="w-4 h-4" />
                  Reset & Delete
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Upload Section */}
      <div className="bg-slate-900/30 backdrop-blur-sm border border-white/[0.06] rounded-2xl p-6">
        <div className="flex flex-col md:flex-row items-center gap-6">
          <div className="flex-1">
            <h3 className="text-base font-display font-semibold text-slate-100 mb-2">Upload Transcript</h3>
            <p className="text-sm text-slate-500 mb-4">
              {userType === 'advisor'
                ? "Upload a student's transcript CSV for students without an account, or to refresh an existing account's transcript."
                : "Upload your official transcript CSV to automatically extract and update your course records"}
            </p>
            <div className="flex items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button 
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 text-white text-sm font-medium flex items-center gap-2 hover:shadow-[0_0_25px_rgba(6,182,212,0.25)] transition-all"
                onClick={handleUploadClick}
                disabled={uploading}
              >
                <Upload className="w-4 h-4" />
                {uploading ? "Uploading..." : "Upload CSV"}
              </button>
              <span className="text-xs text-slate-600">Supported formats: CSV</span>
            </div>
          </div>
          <div 
            className="w-full md:w-64 h-32 border-2 border-dashed border-white/[0.06] rounded-xl flex flex-col items-center justify-center gap-2 bg-white/[0.02] cursor-pointer hover:bg-white/[0.04] hover:border-cyan-500/20 transition-all"
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            onClick={handleUploadClick}
          >
            <FileText className="w-8 h-8 text-slate-600" />
            <p className="text-sm text-slate-600">Drag & drop file here</p>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-slate-900/30 backdrop-blur-sm border border-white/[0.06] rounded-2xl p-4 text-center">
          <p className="text-2xl font-display font-bold text-emerald-400">{stats.completed}</p>
          <p className="text-xs text-slate-500">Completed</p>
        </div>
        <div className="bg-slate-900/30 backdrop-blur-sm border border-white/[0.06] rounded-2xl p-4 text-center">
          <p className="text-2xl font-display font-bold text-amber-400">{stats.in_progress}</p>
          <p className="text-xs text-slate-500">In Progress</p>
        </div>
        <div className="bg-slate-900/30 backdrop-blur-sm border border-white/[0.06] rounded-2xl p-4 text-center">
          <p className="text-2xl font-display font-bold text-slate-400">{stats.pending}</p>
          <p className="text-xs text-slate-500">Pending</p>
        </div>
        <div className="bg-slate-900/30 backdrop-blur-sm border border-white/[0.06] rounded-2xl p-4 text-center">
          <p className="text-2xl font-display font-bold text-cyan-400">{stats.credits_earned}</p>
          <p className="text-xs text-slate-500">Credits Earned</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600" />
          <Input
            placeholder="Search courses..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 bg-slate-800/40 border-white/[0.06] text-slate-200 placeholder:text-slate-600 focus:border-cyan-500/30"
          />
        </div>
        <div className="flex gap-2">
          {["All", "Completed", "In Progress", "Pending"].map((status) => (
            <button
              key={status}
              onClick={() => setFilterStatus(status === "All" ? null : status)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-medium transition-all",
                filterStatus === (status === "All" ? null : status) || (status === "All" && !filterStatus)
                  ? "bg-cyan-500/15 text-cyan-400 border border-cyan-500/20"
                  : "bg-white/[0.02] text-slate-500 border border-white/[0.04] hover:border-white/[0.08] hover:text-slate-400"
              )}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="bg-slate-900/30 backdrop-blur-sm border border-white/[0.06] rounded-2xl p-12 text-center">
          <p className="text-slate-500">Loading transcript...</p>
        </div>
      )}

      {/* No Transcript State */}
      {!loading && !transcript && (
        <div className="bg-slate-900/30 backdrop-blur-sm border border-white/[0.06] rounded-2xl p-12 text-center">
          <FileText className="w-16 h-16 text-slate-700 mx-auto mb-4" />
          <h3 className="text-base font-display font-semibold text-slate-300 mb-2">
            No Transcript Uploaded
          </h3>
          <p className="text-sm text-slate-600 mb-4">
            Upload your transcript CSV to view your course records and statistics
          </p>
          <button 
            onClick={handleUploadClick} 
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 text-white text-sm font-medium flex items-center gap-2 mx-auto hover:shadow-[0_0_25px_rgba(6,182,212,0.25)] transition-all"
          >
            <Upload className="w-4 h-4" />
            Upload Transcript
          </button>
        </div>
      )}

      {/* Courses Table */}
      {!loading && transcript && (
        <div className="bg-slate-900/30 backdrop-blur-sm border border-white/[0.06] rounded-2xl overflow-hidden">
          <div className="px-6 pt-6 pb-3">
            <div className="flex items-center gap-2">
              <div className="w-1 h-4 rounded-full bg-gradient-to-b from-cyan-400 to-blue-500" />
              <h3 className="text-sm font-semibold font-display text-slate-100">Course Records</h3>
            </div>
          </div>
          <div className="px-6 pb-6">
            <div className="rounded-xl border border-white/[0.04] overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-white/[0.02] hover:bg-white/[0.02] border-white/[0.04]">
                    <TableHead className="text-slate-400 font-semibold text-xs uppercase tracking-wider">Course</TableHead>
                    <TableHead className="text-slate-400 font-semibold text-xs uppercase tracking-wider">Title</TableHead>
                    <TableHead className="text-slate-400 font-semibold text-xs uppercase tracking-wider text-center">Credits</TableHead>
                    <TableHead className="text-slate-400 font-semibold text-xs uppercase tracking-wider">Year</TableHead>
                    <TableHead className="text-slate-400 font-semibold text-xs uppercase tracking-wider">Semester</TableHead>
                    <TableHead className="text-slate-400 font-semibold text-xs uppercase tracking-wider text-center">Status</TableHead>
                    <TableHead className="text-slate-400 font-semibold text-xs uppercase tracking-wider text-center">Grade</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCourses.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-slate-600">
                        No courses found
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredCourses.map((course) => (
                      <TableRow key={course.id} className="hover:bg-white/[0.02] border-white/[0.03]">
                        <TableCell className="font-medium text-slate-200 text-sm">{course.course_code}</TableCell>
                        <TableCell className="text-slate-400 text-sm">{course.course_title}</TableCell>
                        <TableCell className="text-center text-slate-300 text-sm">{course.credits || "—"}</TableCell>
                        <TableCell className="text-slate-500 text-sm">{parseYear(course.term)}</TableCell>
                        <TableCell className="text-slate-500 text-sm">{parseSemester(course.term)}</TableCell>
                        <TableCell className="text-center">
                          <span className={cn("inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-medium", getStatusClass(course.status))}>
                            {getStatusIcon(course.status)}
                            {getStatusLabel(course.status)}
                          </span>
                        </TableCell>
                        <TableCell className="text-center text-slate-200 font-medium text-sm">
                          {course.grade || "—"}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </div>
      )}

      {/* Jump to Flow Diagram */}
      {transcript && (
        <div className="bg-slate-900/30 backdrop-blur-sm border border-cyan-500/15 rounded-2xl p-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-display font-semibold text-slate-100 mb-1">
                View Course Flow Diagram
              </h3>
              <p className="text-sm text-slate-500">
                See your courses visualized by year with prerequisites and progress status
              </p>
            </div>
            <button 
              onClick={() => navigate("/dashboard/course-flow")}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 text-white text-sm font-medium flex items-center gap-2 hover:shadow-[0_0_25px_rgba(6,182,212,0.25)] transition-all shrink-0"
            >
              View Flow Diagram
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Transcript;
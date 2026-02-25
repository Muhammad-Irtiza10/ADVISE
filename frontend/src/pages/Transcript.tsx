import { useState, useEffect, useRef } from "react";
import { Upload, FileText, Search, Filter, ArrowRight, CheckCircle2, Clock, Circle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  const [userType, setUserType] = useState<string | null>(null);
  const [currentStudentId, setCurrentStudentId] = useState<string | null>(null);

  useEffect(() => {
    const storedUserType = localStorage.getItem("user_type");
    const storedStudentId = localStorage.getItem("current_student_id");
    setUserType(storedUserType);
    setCurrentStudentId(storedStudentId);
    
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
      const response = await axios.get(`${API_BASE_URL}/flowchart/`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      
      // Extract courses with status
      if (response.data && response.data.courses) {
        setFlowchartData(response.data.courses);
      }
    } catch (err: any) {
      console.error("Error fetching flowchart data:", err);
      // Don't show error, just log it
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
        if (response.data.student_name) {
          localStorage.setItem("current_student_name", response.data.student_name);
        }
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
      "Are you sure you want to reset this transcript? This will delete the current student's transcript data and clear your advisor context."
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
      
      // Delete the transcript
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
      
      // Clear any cached schedule data and temporary major selection
      sessionStorage.removeItem("scheduleResults");
      sessionStorage.removeItem("advisor_temp_major");
      console.log("[TRANSCRIPT] Cleared cached schedule data and major selection after reset");
      
      // Clear state
      setTranscript(null);
      setCurrentStudentId(null);
      setSuccessMessage("Transcript reset successfully. You can now upload a new transcript.");
      
      // Refresh the page after a short delay
      setTimeout(() => {
        window.location.href = "/dashboard";
      }, 1500);
    } catch (err: any) {
      console.error("Error resetting transcript:", err);
      console.error("Error response:", err.response);
      setError(err.response?.data?.error || "Failed to reset transcript. Please try again.");
    } finally {
      setLoading(false);
    }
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
    <div className="p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold text-foreground mb-2">Academic Transcript</h1>
        <p className="text-muted-foreground">Upload and view your course records</p>
      </div>

      {/* Error Message */}
      {error && (
        <Card className="glass-card border-red-500/50 bg-red-500/10 mb-6">
          <CardContent className="p-4">
            <p className="text-red-500 text-sm">{error}</p>
          </CardContent>
        </Card>
      )}

      {/* Success Message */}
      {successMessage && (
        <Card className="glass-card border-green-500/50 bg-green-500/10 mb-6">
          <CardContent className="p-4">
            <p className="text-green-500 text-sm">{successMessage}</p>
          </CardContent>
        </Card>
      )}

      {/* Upload Section */}
      <Card className="glass-card border-border/50 mb-6">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row items-center gap-6">
            <div className="flex-1">
              <h3 className="text-lg font-display font-semibold text-foreground mb-2">Upload Transcript</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Upload your official transcript CSV to automatically extract and update your course records
              </p>
              <div className="flex items-center gap-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <Button 
                  variant="gradient" 
                  className="gap-2"
                  onClick={handleUploadClick}
                  disabled={uploading}
                >
                  <Upload className="w-4 h-4" />
                  {uploading ? "Uploading..." : "Upload CSV"}
                </Button>
                {userType === 'advisor' && currentStudentId && (
                  <Button
                    variant="destructive"
                    className="gap-2"
                    onClick={handleReset}
                    disabled={loading}
                  >
                    Reset Transcript
                  </Button>
                )}
                <span className="text-xs text-muted-foreground">Supported formats: CSV</span>
              </div>
            </div>
            <div 
              className="w-full md:w-64 h-32 border-2 border-dashed border-border rounded-xl flex flex-col items-center justify-center gap-2 bg-secondary/30 cursor-pointer hover:bg-secondary/50 transition-colors"
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              onClick={handleUploadClick}
            >
              <FileText className="w-8 h-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Drag & drop file here</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card className="glass-card border-border/50">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-display font-bold text-status-completed">{stats.completed}</p>
            <p className="text-sm text-muted-foreground">Completed</p>
          </CardContent>
        </Card>
        <Card className="glass-card border-border/50">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-display font-bold text-status-in-progress">{stats.in_progress}</p>
            <p className="text-sm text-muted-foreground">In Progress</p>
          </CardContent>
        </Card>
        <Card className="glass-card border-border/50">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-display font-bold text-status-pending">{stats.pending}</p>
            <p className="text-sm text-muted-foreground">Pending</p>
          </CardContent>
        </Card>
        <Card className="glass-card border-border/50">
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-display font-bold text-primary">{stats.credits_earned}</p>
            <p className="text-sm text-muted-foreground">Credits Earned</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search courses..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 bg-secondary/50 border-border"
          />
        </div>
        <div className="flex gap-2">
          {["All", "Completed", "In Progress", "Pending"].map((status) => (
            <Button
              key={status}
              variant={filterStatus === (status === "All" ? null : status) || (status === "All" && !filterStatus) ? "default" : "outline"}
              size="sm"
              onClick={() => setFilterStatus(status === "All" ? null : status)}
              className="gap-1"
            >
              {status}
            </Button>
          ))}
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <Card className="glass-card border-border/50">
          <CardContent className="p-12 text-center">
            <p className="text-muted-foreground">Loading transcript...</p>
          </CardContent>
        </Card>
      )}

      {/* No Transcript State */}
      {!loading && !transcript && (
        <Card className="glass-card border-border/50">
          <CardContent className="p-12 text-center">
            <FileText className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-display font-semibold text-foreground mb-2">
              No Transcript Uploaded
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              Upload your transcript CSV to view your course records and statistics
            </p>
            <Button variant="gradient" onClick={handleUploadClick} className="gap-2">
              <Upload className="w-4 h-4" />
              Upload Transcript
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Courses Table */}
      {!loading && transcript && (
        <Card className="glass-card border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-display">Course Records</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg border border-border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-secondary/50 hover:bg-secondary/50">
                    <TableHead className="text-foreground font-semibold">Course</TableHead>
                    <TableHead className="text-foreground font-semibold">Title</TableHead>
                    <TableHead className="text-foreground font-semibold text-center">Credits</TableHead>
                    <TableHead className="text-foreground font-semibold">Year</TableHead>
                    <TableHead className="text-foreground font-semibold">Semester</TableHead>
                    <TableHead className="text-foreground font-semibold text-center">Status</TableHead>
                    <TableHead className="text-foreground font-semibold text-center">Grade</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCourses.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                        No courses found
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredCourses.map((course) => (
                      <TableRow key={course.id} className="hover:bg-secondary/30">
                        <TableCell className="font-medium text-foreground">{course.course_code}</TableCell>
                        <TableCell className="text-muted-foreground">{course.course_title}</TableCell>
                        <TableCell className="text-center text-foreground">{course.credits || "—"}</TableCell>
                        <TableCell className="text-muted-foreground">{parseYear(course.term)}</TableCell>
                        <TableCell className="text-muted-foreground">{parseSemester(course.term)}</TableCell>
                        <TableCell className="text-center">
                          <span className={cn("inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium", getStatusClass(course.status))}>
                            {getStatusIcon(course.status)}
                            {getStatusLabel(course.status)}
                          </span>
                        </TableCell>
                        <TableCell className="text-center text-foreground font-medium">
                          {course.grade || "—"}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Jump to Flow Diagram */}
      {transcript && (
        <Card className="mt-6 glass-card border-primary/30 bg-primary/5">
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-display font-semibold text-foreground mb-1">
                  View Course Flow Diagram
                </h3>
                <p className="text-sm text-muted-foreground">
                  See your courses visualized by year with prerequisites and progress status
                </p>
              </div>
              <Button 
                variant="gradient" 
                onClick={() => navigate("/dashboard/course-flow")}
                className="gap-2"
              >
                View Flow Diagram
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default Transcript;
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { GraduationCap, CheckCircle2, Clock, Circle, Calendar, TrendingUp, ChevronDown, ChevronUp, Sparkles, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { useScheduleState } from "@/contexts/ScheduleContext";
import ProgressRing from "@/components/ui/ProgressRing";

const API_BASE_URL = "http://localhost:8000/api";

interface Course {
  code: string;
  title: string;
  credits: number;
  grade: string | null;
  status: string;
}

interface TimelineSemester {
  semester: string;
  relative_year: number;
  year: number;
  semester_name: string;
  course_count: number;
  total_credits: number;
  completed_credits: number;
  gpa: number | null;
  status: string;
  courses: Course[];
}

interface EnrollmentInfo {
  admitted_term: string;
  enrolled_year: number;
  current_year: number | null;
  current_term: string | null;
}

interface StudentInfo {
  name: string;
  program: string;
  student_id: string;
}

interface CreditStats {
  total_required: number;
  completed: number;
  in_progress: number;
  remaining: number;
}

interface GraduationPrediction {
  predicted_graduation: string;
  on_track: boolean;
  years_enrolled: number;
  future_terms_needed: number;
}

interface DegreeProgressCategory {
  title: string;
  earned: number;
  required: number;
  progress: number;
}

interface RecommendedCourse {
  code: string;
  title: string;
  credits: number;
  prerequisites: string[];
  corequisites: string[];
}

interface CategoryBreakdown {
  label: string;
  completed: number;
  in_progress: number;
  required: number;
  remaining: number;
  percent: number;
}

interface TimelineData {
  timeline: TimelineSemester[];
  enrollment_info: EnrollmentInfo;
  student_info: StudentInfo;
  credit_stats: CreditStats;
  graduation_prediction: GraduationPrediction;
  category_breakdown: CategoryBreakdown[];
}


const GraduationTimeline = () => {
  const [timelineData, setTimelineData] = useState<TimelineData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedSemester, setExpandedSemester] = useState<string | null>(null);
  const [recommendedCourses, setRecommendedCourses] = useState<RecommendedCourse[]>([]);
  const [loadingSmartPlan, setLoadingSmartPlan] = useState(false);
  const [showSmartPlan, setShowSmartPlan] = useState(false);
  const [degreeProgress, setDegreeProgress] = useState<DegreeProgressCategory[]>([]);
  const [currentSemester, setCurrentSemester] = useState<string>(""); // Store current semester from API
  const navigate = useNavigate();
  const { toast } = useToast();
  const { setCourseSelections } = useScheduleState();

  useEffect(() => {
    fetchTimelineData();
  }, []);

  const fetchTimelineData = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("access_token");
      const userType = localStorage.getItem("user_type");
      const currentStudentId = localStorage.getItem("current_student_id");
      
      // Build query params for advisor
      const queryParams = (userType === 'advisor' && currentStudentId) 
        ? `?student_id=${currentStudentId}` 
        : '';
      
      console.log("[TIMELINE] Fetching timeline data with params:", queryParams);
      
      const response = await axios.get(
        `${API_BASE_URL}/graduation/semester-timeline/${queryParams}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      
      console.log("[TIMELINE] Response received:", response.data);
      
      // Log semester GPAs specifically
      if (response.data.timeline) {
        response.data.timeline.forEach((sem: any) => {
          console.log(`[TIMELINE] ${sem.semester}: GPA = ${sem.gpa}`);
        });
      }
      
      setTimelineData(response.data);
      setError(null);

      // Fetch degree progress (non-blocking)
      try {
        const progressRes = await axios.get(
          `${API_BASE_URL}/graduation/degree-progress/${queryParams}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        setDegreeProgress(progressRes.data.categories || []);
      } catch {
        // Silently ignore – bars will show empty state
      }
    } catch (err: any) {
      console.error("[TIMELINE] Error fetching timeline:", err);
      setError(
        err.response?.data?.error || 
        "Failed to load graduation timeline. Please make sure you have uploaded your transcript."
      );
    } finally {
      setLoading(false);
    }
  };

  const toggleSemester = (semesterKey: string) => {
    setExpandedSemester(expandedSemester === semesterKey ? null : semesterKey);
  };

  const generateSmartPlan = async () => {
    setLoadingSmartPlan(true);
    
    try {
      const token = localStorage.getItem("access_token");
      if (!token) {
        toast({
          title: "Authentication Required",
          description: "Please log in to generate a smart plan.",
          variant: "destructive",
        });
        setLoadingSmartPlan(false);
        return;
      }

      // Build query params for advisor
      const userType = localStorage.getItem("user_type");
      const currentStudentId = localStorage.getItem("current_student_id");
      const queryParams = (userType === 'advisor' && currentStudentId) 
        ? `?student_id=${currentStudentId}` 
        : '';

      // Call API (no term parameter needed - backend auto-determines current semester)
      const response = await axios.post(
        `${API_BASE_URL}/graduation/smart-study-plan/${queryParams}`,
        {},  // Empty body - backend determines current semester automatically
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const { recommended_courses, term, availability_checked, student_flowchart_position, total_courses_checked } = response.data;

      // Store current semester from API
      setCurrentSemester(term || "Current Semester");
      
      console.log("Smart Plan Debug:", {
        student_flowchart_position,
        total_courses_checked,
        recommended_count: recommended_courses?.length || 0,
        availability_checked
      });

      if (!recommended_courses || recommended_courses.length === 0) {
        const message = "You're all set! No additional courses needed for this semester, or all prerequisites are not yet met.";
        
        toast({
          title: "No Recommendations",
          description: message,
        });
        setRecommendedCourses([]);
        setShowSmartPlan(true);
        setLoadingSmartPlan(false);
        return;
      }

      setRecommendedCourses(recommended_courses);
      setShowSmartPlan(true);
      
      const availabilityNote = availability_checked 
        ? " (filtered by seat availability)" 
        : "";
      
      toast({
        title: "✨ Smart Plan Generated",
        description: `Found ${recommended_courses.length} recommended course${recommended_courses.length !== 1 ? 's' : ''} for ${term}${availabilityNote}.`,
      });

      setLoadingSmartPlan(false);
    } catch (error: any) {
      console.error("Smart plan error:", error);
      toast({
        title: "Error Generating Plan",
        description: error.response?.data?.error || "Failed to generate smart study plan.",
        variant: "destructive",
      });
      setLoadingSmartPlan(false);
    }
  };

  const calculateOverallProgress = () => {
    if (!timelineData || timelineData.timeline.length === 0) return 0;
    
    const completedSemesters = timelineData.timeline.filter(s => s.status === 'completed').length;
    const totalSemesters = timelineData.timeline.length;
    
    return Math.round((completedSemesters / totalSemesters) * 100);
  };

  const transferToSeatAvailability = () => {
    if (recommendedCourses.length === 0) {
      toast({
        title: "No Courses to Transfer",
        description: "Generate a plan first to see recommended courses.",
        variant: "destructive",
      });
      return;
    }

    // Create course selections object from recommended courses
    const newSelections: Record<string, { instructor: null; day_pattern: null }> = {};
    
    recommendedCourses.forEach((course) => {
      // Handle OR courses: extract the first option
      let courseCode = course.code.trim();
      
      // If it's an OR course like "PHIL 100 OR ENGL 200", take the first option
      if (courseCode.includes(' OR ')) {
        courseCode = courseCode.split(' OR ')[0].trim();
      }
      
      // Skip placeholder courses (no code or generic codes)
      if (!courseCode || courseCode === '' || courseCode.toUpperCase() === 'GEN ED') {
        return;
      }
      
      // Add to selections with no preferences (user will choose later)
      newSelections[courseCode] = {
        instructor: null,
        day_pattern: null,
      };
    });

    // Update the schedule state with new selections
    setCourseSelections(newSelections);

    // Show success message
    const courseCount = Object.keys(newSelections).length;
    toast({
      title: "Courses Added to Preferences",
      description: `${courseCount} course${courseCount !== 1 ? 's' : ''} added to seat availability preferences.`,
    });

    // Navigate to seat availability page
    navigate('/dashboard/seat-availability');
  };

  const getExpectedGraduation = () => {
    if (!timelineData) return "N/A";
    return timelineData.graduation_prediction.predicted_graduation || "N/A";
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckCircle2 className="w-5 h-5 text-status-completed" />;
      case "in_progress":
        return <Clock className="w-5 h-5 text-status-in-progress" />;
      default:
        return <Circle className="w-5 h-5 text-status-pending" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed":
        return "border-status-completed bg-status-completed/10";
      case "in_progress":
        return "border-status-in-progress bg-status-in-progress/10";
      default:
        return "border-status-pending bg-status-pending/10";
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyan-400"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold font-display text-slate-100">Graduation Timeline</h1>
          <p className="text-sm text-slate-500">Track your progress towards graduation</p>
        </div>
        
        <div className="bg-slate-900/30 backdrop-blur-sm border border-yellow-500/50 rounded-2xl">
          <div className="p-8 text-center">
            <div className="mb-4">
              <Calendar className="w-16 h-16 text-yellow-500 mx-auto" />
            </div>
            <h2 className="text-xl font-semibold text-slate-100 mb-2">No Transcript Found</h2>
            <p className="text-slate-400 mb-4">
              Please upload your transcript first to view your graduation timeline.
            </p>
            <a 
              href="/dashboard/transcript" 
              className="inline-flex items-center px-4 py-2 bg-gradient-to-r from-cyan-500 to-blue-500 text-white rounded-xl hover:shadow-[0_0_25px_rgba(6,182,212,0.25)] transition-all"
            >
              Go to Transcript Tab →
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (!timelineData) {
    return null;
  }

  const overallProgress = calculateOverallProgress();
  const expectedGraduation = getExpectedGraduation();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold font-display text-slate-100">Graduation Timeline</h1>
        <p className="text-sm text-slate-500">Track your progress towards graduation</p>
      </div>

      {/* Graduation Card */}
      <div className="bg-slate-900/30 backdrop-blur-sm border border-cyan-500/30 bg-gradient-to-r from-cyan-500/10 to-transparent rounded-2xl">
        <div className="p-6">
          <div className="flex flex-col md:flex-row items-center gap-6">
            <div className="p-4 rounded-2xl bg-cyan-500/20 border border-cyan-500/30">
              <GraduationCap className="w-12 h-12 text-cyan-400" />
            </div>
            <div className="text-center md:text-left">
              <h2 className="text-2xl font-display font-bold text-slate-100 mb-1">
                Expected Graduation: {expectedGraduation}
              </h2>
              <p className="text-slate-400">
                {overallProgress >= 75 
                  ? "You're on track! Keep up the good work." 
                  : "Stay focused on your coursework to reach your goal."}
              </p>
            </div>
            <div className="ml-auto text-center">
              <div className="text-4xl font-display font-bold bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">{overallProgress}%</div>
              <p className="text-sm text-slate-500">Complete</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Timeline + Smart Study Plan */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-slate-900/30 backdrop-blur-sm border border-white/[0.06] rounded-2xl">
            <div className="p-6 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-1 h-4 rounded-full bg-gradient-to-b from-cyan-400 to-blue-500" />
                <h3 className="text-sm font-semibold font-display text-slate-100 flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-cyan-400" />
                  Semester Timeline
                </h3>
              </div>
            </div>
            <div className="px-6 pb-6">
              <div className="relative">
                {/* Timeline Line */}
                <div className="absolute left-[22px] top-0 bottom-0 w-0.5 bg-white/[0.06]" />

                {/* Timeline Items */}
                <div className="space-y-4">
                  {timelineData.timeline.map((semester, index) => (
                    <div key={index} className="relative flex items-start gap-4 pl-2">
                      {/* Status Icon */}
                      <div className="relative z-10 p-1 rounded-full bg-slate-900">
                        {getStatusIcon(semester.status)}
                      </div>

                      {/* Content */}
                      <div 
                        className={cn(
                          "flex-1 rounded-xl border-2 transition-all cursor-pointer",
                          getStatusColor(semester.status),
                          expandedSemester === semester.semester && "ring-2 ring-cyan-400"
                        )}
                        onClick={() => toggleSemester(semester.semester)}
                      >
                        {/* Semester Header */}
                        <div className="p-4">
                          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <h3 className="font-semibold text-slate-100">{semester.semester}</h3>
                                <span className="text-xs px-2 py-0.5 rounded-full bg-white/[0.02] text-slate-400">
                                  Year {semester.relative_year}
                                </span>
                              </div>
                              <p className="text-sm text-slate-400 mt-1">
                                {semester.course_count} courses • {semester.total_credits} credits
                                {semester.gpa && ` • GPA: ${semester.gpa}`}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="text-right">
                                {semester.status === "completed" && (
                                  <span className="text-xs font-medium text-status-completed">Completed</span>
                                )}
                                {semester.status === "in_progress" && (
                                  <span className="text-xs font-medium text-status-in-progress">In Progress</span>
                                )}
                              </div>
                              {expandedSemester === semester.semester ? (
                                <ChevronUp className="w-4 h-4 text-slate-400" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-slate-400" />
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Course Details (Expandable) */}
                        {expandedSemester === semester.semester && (
                          <div className="border-t border-white/[0.04] p-4 bg-slate-900/30">
                            <h4 className="text-sm font-semibold text-slate-100 mb-3">Courses Taken:</h4>
                            <div className="space-y-2">
                              {semester.courses.map((course, courseIndex) => (
                                <div 
                                  key={courseIndex}
                                  className="flex items-center justify-between p-3 rounded-lg bg-white/[0.02] hover:bg-slate-800/40 transition-colors"
                                >
                                  <div className="flex-1">
                                    <div className="flex items-center gap-2">
                                      <span className="font-medium text-slate-100">{course.code}</span>
                                      {course.status === 'in_progress' && (
                                        <span className="text-xs px-2 py-0.5 rounded-full bg-status-in-progress/20 text-status-in-progress">
                                          In Progress
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-sm text-slate-400 mt-0.5">{course.title}</p>
                                  </div>
                                  <div className="flex items-center gap-4 text-sm">
                                    <span className="text-slate-400">{course.credits} cr</span>
                                    {course.grade && course.status === 'completed' && (
                                      <span className={cn(
                                        "font-semibold px-2 py-1 rounded-md",
                                        course.grade.startsWith('A') ? "text-status-completed bg-status-completed/10" :
                                        course.grade.startsWith('B') ? "text-blue-500 bg-blue-500/10" :
                                        course.grade.startsWith('C') ? "text-yellow-500 bg-yellow-500/10" :
                                        "text-slate-400 bg-slate-800/40"
                                      )}>
                                        {course.grade}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Smart Study Plan */}
          <div className="bg-slate-900/30 backdrop-blur-sm border border-white/[0.06] rounded-2xl">
            <div className="p-6 pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-1 h-4 rounded-full bg-gradient-to-b from-cyan-400 to-blue-500" />
                  <h3 className="text-sm font-semibold font-display text-slate-100 flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-purple-500" />
                    Smart Study Plan
                  </h3>
                  {currentSemester && (
                    <span className="text-xs px-2 py-1 rounded-full bg-purple-500/20 text-purple-400">
                      {currentSemester}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Button 
                    onClick={generateSmartPlan} 
                    disabled={loadingSmartPlan}
                    size="sm"
                    variant="secondary"
                  >
                    {loadingSmartPlan ? "Generating..." : showSmartPlan ? "Regenerate" : "Generate Plan"}
                  </Button>
                </div>
              </div>
            </div>
            <div className="px-6 pb-6">
              {!showSmartPlan ? (
                <div className="text-center py-8">
                  <Sparkles className="h-12 w-12 text-slate-500 mx-auto mb-4 opacity-50" />
                  <p className="text-slate-400 mb-4">
                    Generate a personalized study plan for the current semester based on your completed courses, prerequisites, and seat availability
                  </p>
                  <Button 
                    onClick={generateSmartPlan} 
                    disabled={loadingSmartPlan}
                    className="bg-purple-600 hover:bg-purple-700"
                  >
                    <Sparkles className="h-4 w-4 mr-2" />
                    {loadingSmartPlan ? "Generating..." : "Generate Smart Plan"}
                  </Button>
                </div>
              ) : recommendedCourses.length === 0 ? (
                <div className="text-center py-8">
                  <CheckCircle2 className="h-12 w-12 text-status-completed mx-auto mb-4" />
                  <p className="text-slate-100 font-semibold mb-2">You're All Set!</p>
                  <p className="text-slate-400">
                    {(currentSemester || '').toLowerCase().includes('summer')
                      ? "No summer courses needed! Summer is typically for internships, which you've already completed."
                      : "No additional courses are currently recommended. You're on track for graduation!"}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-sm text-slate-400">
                      Recommended for <span className="font-semibold text-slate-100">{currentSemester}</span>
                    </p>
                    <Button 
                      onClick={transferToSeatAvailability}
                      size="sm"
                      variant="outline"
                      className="flex items-center gap-2"
                    >
                      <BookOpen className="h-4 w-4" />
                      Check Availability
                    </Button>
                  </div>
                  
                  {recommendedCourses.map((course, index) => (
                    <div key={index} className="bg-slate-900/30 backdrop-blur-sm p-4 border border-white/[0.06] rounded-xl hover:border-white/[0.1] transition-colors">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-semibold text-slate-100">{course.code}</span>
                            <Badge variant="secondary" className="text-xs">
                              {course.credits} credits
                            </Badge>
                          </div>
                          <p className="text-sm text-slate-400 mb-2">{course.title}</p>
                          
                          {course.prerequisites.length > 0 && (
                            <div className="flex items-start gap-2 text-xs">
                              <span className="text-slate-500">Prerequisites:</span>
                              <span className="text-slate-200">{course.prerequisites.join(', ')}</span>
                            </div>
                          )}
                          
                          {course.corequisites.length > 0 && (
                            <div className="flex items-start gap-2 text-xs mt-1">
                              <span className="text-slate-500">Corequisites:</span>
                              <span className="text-slate-200">{course.corequisites.join(', ')}</span>
                            </div>
                          )}
                        </div>
                        <CheckCircle2 className="h-5 w-5 text-status-completed flex-shrink-0" />
                      </div>
                    </div>
                  ))}
                  
                  <div className="pt-3 border-t border-white/[0.04]">
                    <p className="text-xs text-slate-500 text-center">
                      Total: {recommendedCourses.reduce((sum, c) => sum + c.credits, 0)} credits • {recommendedCourses.length} courses
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Requirements Progress */}
        <div>
          <div className="bg-slate-900/30 backdrop-blur-sm border border-white/[0.06] rounded-2xl neon-border">
            <div className="p-6 pb-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold font-display text-slate-100 flex items-center gap-2">
                  <div className="w-1 h-4 rounded-full bg-gradient-to-b from-violet-400 to-purple-500" />
                  Degree Progress
                </h3>
                {degreeProgress.length > 0 && (
                  <span className="text-sm font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                    {Math.round(
                      degreeProgress.reduce((sum, c) => sum + c.progress, 0) / degreeProgress.length
                    )}%
                  </span>
                )}
              </div>
            </div>
            <div className="px-6 pb-6">
              {degreeProgress.length > 0 ? (
                <div className="grid grid-cols-2 gap-5">
                  {degreeProgress.map((cat, index) => {
                    const colors = [
                      { from: "#22d3ee", to: "#3b82f6" },
                      { from: "#8b5cf6", to: "#a855f7" },
                      { from: "#10b981", to: "#14b8a6" },
                      { from: "#f59e0b", to: "#f97316" },
                    ];
                    const color = colors[index % colors.length];
                    return (
                      <ProgressRing
                        key={cat.title}
                        progress={cat.progress}
                        size={85}
                        strokeWidth={5}
                        gradientFrom={color.from}
                        gradientTo={color.to}
                        label={cat.title}
                        detail={`${cat.earned}/${cat.required} cr`}
                      />
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-slate-500 text-center py-4">
                  Upload your transcript to see degree progress.
                </p>
              )}
            </div>
          </div>

          {/* Quick Stats */}
          <div className="mt-6 bg-slate-900/30 backdrop-blur-sm border border-white/[0.06] rounded-2xl">
            <div className="p-6 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-1 h-4 rounded-full bg-gradient-to-b from-cyan-400 to-blue-500" />
                <h3 className="text-sm font-semibold font-display text-slate-100">Quick Stats</h3>
              </div>
            </div>
            <div className="px-6 pb-6 space-y-4">
              <div className="flex justify-between items-center py-2 border-b border-white/[0.04]">
                <span className="text-slate-400">Total Credits Required</span>
                <span className="text-slate-100 font-semibold">{timelineData.credit_stats.total_required}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-white/[0.04]">
                <span className="text-slate-400">Credits Completed</span>
                <span className="text-status-completed font-semibold">{timelineData.credit_stats.completed}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-white/[0.04]">
                <span className="text-slate-400">Credits In Progress</span>
                <span className="text-status-in-progress font-semibold">{timelineData.credit_stats.in_progress}</span>
              </div>
              <div className="flex justify-between items-center py-2">
                <span className="text-slate-400">Credits Remaining</span>
                <span className="text-status-pending font-semibold">{timelineData.credit_stats.remaining}</span>
              </div>
            </div>
          </div>

          {/* Graduation Prediction Calculator */}
          <div className="mt-6 bg-slate-900/30 backdrop-blur-sm border border-white/[0.06] rounded-2xl">
            <div className="p-6 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-1 h-4 rounded-full bg-gradient-to-b from-cyan-400 to-blue-500" />
                <h3 className="text-sm font-semibold font-display text-slate-100">Graduation Prediction</h3>
              </div>
            </div>
            <div className="px-6 pb-6 space-y-4">
              <div className="flex justify-between items-center py-2 border-b border-white/[0.04]">
                <span className="text-slate-400">Expected Graduation</span>
                <span className="text-slate-100 font-semibold">{timelineData.graduation_prediction.predicted_graduation}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-white/[0.04]">
                <span className="text-slate-400">On Track (4 Years)</span>
                <span className={`font-semibold ${timelineData.graduation_prediction.on_track ? 'text-status-completed' : 'text-status-failed'}`}>
                  {timelineData.graduation_prediction.on_track ? 'Yes' : 'No'}
                </span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-white/[0.04]">
                <span className="text-slate-400">Years Enrolled</span>
                <span className="text-slate-100 font-semibold">{timelineData.graduation_prediction.years_enrolled} years</span>
              </div>
              <div className="flex justify-between items-center py-2">
                <span className="text-slate-400">Future Terms Needed</span>
                <span className="text-slate-100 font-semibold">{timelineData.graduation_prediction.future_terms_needed} {timelineData.graduation_prediction.future_terms_needed === 1 ? 'term' : 'terms'}</span>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default GraduationTimeline;
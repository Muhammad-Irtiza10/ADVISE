import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { GraduationCap, CheckCircle2, Clock, Circle, Calendar, TrendingUp, ChevronDown, ChevronUp, Sparkles, BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";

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

interface TimelineData {
  timeline: TimelineSemester[];
  enrollment_info: EnrollmentInfo;
  student_info: StudentInfo;
  credit_stats: CreditStats;
  graduation_prediction: GraduationPrediction;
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
  const [selectedTerm, setSelectedTerm] = useState<string>("");
  const [semesterPlans, setSemesterPlans] = useState<Record<string, RecommendedCourse[]>>({});
  const navigate = useNavigate();
  const { toast } = useToast();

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

  const handleTermChange = (term: string) => {
    setSelectedTerm(term);
    
    // If we already have a plan for this term, show it
    if (semesterPlans[term]) {
      setRecommendedCourses(semesterPlans[term]);
      setShowSmartPlan(true);
    } else {
      // Reset display if no plan exists yet
      setShowSmartPlan(false);
      setRecommendedCourses([]);
    }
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

      // Use selected term or predicted graduation term
      const predictedTerm = selectedTerm || timelineData?.graduation_prediction.predicted_graduation || "Spring 2026";
      
      // Get simulated completed courses from earlier semesters
      const { simulatedCourses, simulatedPlaceholders } = getSimulatedCompletedCourses(predictedTerm);
      
      // Build query params for advisor
      const userType = localStorage.getItem("user_type");
      const currentStudentId = localStorage.getItem("current_student_id");
      const queryParams = (userType === 'advisor' && currentStudentId) 
        ? `?student_id=${currentStudentId}` 
        : '';

      const response = await axios.post(
        `${API_BASE_URL}/graduation/smart-study-plan/${queryParams}`,
        { 
          term: predictedTerm,
          simulated_completed_courses: simulatedCourses,
          simulated_placeholders: simulatedPlaceholders
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const { recommended_courses } = response.data;

      if (!recommended_courses || recommended_courses.length === 0) {
        const isSummer = predictedTerm.toLowerCase().includes('summer');
        const message = isSummer 
          ? "No summer courses needed! Summer is typically for internships, which you've already completed."
          : "You're all set! No additional courses needed or all prerequisites are not yet met.";
        
        toast({
          title: "No Recommendations",
          description: message,
        });
        setRecommendedCourses([]);
        
        // Store empty plan for this semester
        setSemesterPlans(prev => ({
          ...prev,
          [predictedTerm]: []
        }));
        
        setShowSmartPlan(true);
        setLoadingSmartPlan(false);
        return;
      }

      setRecommendedCourses(recommended_courses);
      
      // Store plan for this semester
      setSemesterPlans(prev => ({
        ...prev,
        [predictedTerm]: recommended_courses
      }));
      
      setShowSmartPlan(true);
      
      toast({
        title: "✨ Smart Plan Generated",
        description: `Found ${recommended_courses.length} recommended course${recommended_courses.length !== 1 ? 's' : ''} for ${predictedTerm}.`,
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

  const getRelevantTerms = () => {
    if (!timelineData) return [];
    
    // Get current date components
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1; // 1-12
    
    // Determine next term (not current, but NEXT upcoming term)
    let nextTerm = 'Fall';
    let termYear = currentYear;
    
    if (currentMonth >= 1 && currentMonth <= 5) {
      // Currently Spring, next is Summer
      nextTerm = 'Summer';
      termYear = currentYear;
    } else if (currentMonth >= 6 && currentMonth <= 8) {
      // Currently Summer, next is Fall
      nextTerm = 'Fall';
      termYear = currentYear;
    } else {
      // Currently Fall, next is Spring (next year)
      nextTerm = 'Spring';
      termYear = currentYear + 1;
    }
    
    // Calculate remaining terms needed
    const futureTermsNeeded = timelineData.graduation_prediction.future_terms_needed || 3;
    
    // Generate next terms dynamically
    const terms: string[] = [];
    let year = termYear;
    let term = nextTerm;
    
    for (let i = 0; i < Math.min(futureTermsNeeded + 2, 6); i++) {
      const termStr = `${term} ${year}`;
      // Avoid duplicates
      if (!terms.includes(termStr)) {
        terms.push(termStr);
      }
      
      // Advance to next term
      if (term === 'Spring') {
        term = 'Summer';
      } else if (term === 'Summer') {
        term = 'Fall';
      } else if (term === 'Fall') {
        term = 'Spring';
        year++;
      }
    }
    
    return terms;
  };

  const getSimulatedCompletedCourses = (targetTerm: string) => {
    // Parse term to determine chronological order
    const parseTermToTimestamp = (term: string): number => {
      const [semester, yearStr] = term.split(' ');
      const year = parseInt(yearStr);
      const semesterOrder = { 'Spring': 1, 'Summer': 2, 'Fall': 3 };
      return year * 10 + (semesterOrder[semester as keyof typeof semesterOrder] || 0);
    };

    const targetTimestamp = parseTermToTimestamp(targetTerm);
    const simulatedCourses: string[] = [];
    const simulatedPlaceholders: Record<string, number> = {};

    // Collect courses from all earlier semesters
    Object.entries(semesterPlans).forEach(([term, courses]) => {
      const termTimestamp = parseTermToTimestamp(term);
      if (termTimestamp < targetTimestamp) {
        // Add course codes from earlier semesters
        courses.forEach(course => {
          const courseTitle = course.title.toLowerCase();
          
          // Check if it's a placeholder course
          if (!course.code || course.code.trim() === '' || 
              course.code.toUpperCase() === 'GEN ED' ||
              courseTitle.includes('free elective') ||
              courseTitle.includes('technical elective')) {
            
            // Count placeholder types
            let placeholderType = '';
            if (courseTitle.includes('free elective')) {
              placeholderType = 'Free Elective';
            } else if (courseTitle.includes('technical elective')) {
              placeholderType = 'Technical Elective';
            } else if (course.code.toUpperCase() === 'GEN ED') {
              placeholderType = 'GEN ED';
            }
            
            if (placeholderType) {
              simulatedPlaceholders[placeholderType] = (simulatedPlaceholders[placeholderType] || 0) + 1;
            }
          } else {
            // Regular course with code
            simulatedCourses.push(course.code);
          }
        });
      }
    });

    return { simulatedCourses, simulatedPlaceholders };
  };

  const getExpectedGraduation = () => {
    if (!timelineData || timelineData.timeline.length === 0) return "N/A";
    
    // Find the last semester in the timeline
    const lastSemester = timelineData.timeline[timelineData.timeline.length - 1];
    return lastSemester.semester;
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
      <div className="p-8">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8">
        <div className="mb-8">
          <h1 className="text-3xl font-display font-bold text-foreground mb-2">Graduation Timeline</h1>
          <p className="text-muted-foreground">Track your progress towards graduation</p>
        </div>
        
        <Card className="glass-card border-yellow-500/50 bg-yellow-500/5">
          <CardContent className="p-8 text-center">
            <div className="mb-4">
              <Calendar className="w-16 h-16 text-yellow-500 mx-auto" />
            </div>
            <h2 className="text-xl font-semibold text-foreground mb-2">No Transcript Found</h2>
            <p className="text-muted-foreground mb-4">
              Please upload your transcript first to view your graduation timeline.
            </p>
            <a 
              href="/dashboard/transcript" 
              className="inline-flex items-center px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
            >
              Go to Transcript Tab →
            </a>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!timelineData) {
    return null;
  }

  const overallProgress = calculateOverallProgress();
  const expectedGraduation = getExpectedGraduation();

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold text-foreground mb-2">Graduation Timeline</h1>
        <p className="text-muted-foreground">Track your progress towards graduation</p>
      </div>

      {/* Graduation Card */}
      <Card className="glass-card border-primary/30 bg-gradient-to-r from-primary/10 to-transparent mb-8">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row items-center gap-6">
            <div className="p-4 rounded-2xl bg-primary/20 border border-primary/30">
              <GraduationCap className="w-12 h-12 text-primary" />
            </div>
            <div className="text-center md:text-left">
              <h2 className="text-2xl font-display font-bold text-foreground mb-1">
                Expected Graduation: {expectedGraduation}
              </h2>
              <p className="text-muted-foreground">
                {overallProgress >= 75 
                  ? "You're on track! Keep up the good work." 
                  : "Stay focused on your coursework to reach your goal."}
              </p>
            </div>
            <div className="ml-auto text-center">
              <div className="text-4xl font-display font-bold gradient-text">{overallProgress}%</div>
              <p className="text-sm text-muted-foreground">Complete</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Timeline */}
        <div className="lg:col-span-2">
          <Card className="glass-card border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-display flex items-center gap-2">
                <Calendar className="w-5 h-5 text-primary" />
                Semester Timeline
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="relative">
                {/* Timeline Line */}
                <div className="absolute left-[22px] top-0 bottom-0 w-0.5 bg-border" />

                {/* Timeline Items */}
                <div className="space-y-4">
                  {timelineData.timeline.map((semester, index) => (
                    <div key={index} className="relative flex items-start gap-4 pl-2">
                      {/* Status Icon */}
                      <div className="relative z-10 p-1 rounded-full bg-background">
                        {getStatusIcon(semester.status)}
                      </div>

                      {/* Content */}
                      <div 
                        className={cn(
                          "flex-1 rounded-xl border-2 transition-all cursor-pointer",
                          getStatusColor(semester.status),
                          expandedSemester === semester.semester && "ring-2 ring-primary"
                        )}
                        onClick={() => toggleSemester(semester.semester)}
                      >
                        {/* Semester Header */}
                        <div className="p-4">
                          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <h3 className="font-semibold text-foreground">{semester.semester}</h3>
                                <span className="text-xs px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">
                                  Year {semester.relative_year}
                                </span>
                              </div>
                              <p className="text-sm text-muted-foreground mt-1">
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
                                <ChevronUp className="w-4 h-4 text-muted-foreground" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-muted-foreground" />
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Course Details (Expandable) */}
                        {expandedSemester === semester.semester && (
                          <div className="border-t border-border/50 p-4 bg-background/50">
                            <h4 className="text-sm font-semibold text-foreground mb-3">Courses Taken:</h4>
                            <div className="space-y-2">
                              {semester.courses.map((course, courseIndex) => (
                                <div 
                                  key={courseIndex}
                                  className="flex items-center justify-between p-3 rounded-lg bg-secondary/50 hover:bg-secondary transition-colors"
                                >
                                  <div className="flex-1">
                                    <div className="flex items-center gap-2">
                                      <span className="font-medium text-foreground">{course.code}</span>
                                      {course.status === 'in_progress' && (
                                        <span className="text-xs px-2 py-0.5 rounded-full bg-status-in-progress/20 text-status-in-progress">
                                          In Progress
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-sm text-muted-foreground mt-0.5">{course.title}</p>
                                  </div>
                                  <div className="flex items-center gap-4 text-sm">
                                    <span className="text-muted-foreground">{course.credits} cr</span>
                                    {course.grade && course.status === 'completed' && (
                                      <span className={cn(
                                        "font-semibold px-2 py-1 rounded-md",
                                        course.grade.startsWith('A') ? "text-status-completed bg-status-completed/10" :
                                        course.grade.startsWith('B') ? "text-blue-500 bg-blue-500/10" :
                                        course.grade.startsWith('C') ? "text-yellow-500 bg-yellow-500/10" :
                                        "text-muted-foreground bg-secondary"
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
            </CardContent>
          </Card>
        </div>

        {/* Requirements Progress */}
        <div>
          <Card className="glass-card border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-display flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-primary" />
                Degree Requirements
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {degreeProgress.length > 0 ? (
                degreeProgress.map((cat, index) => (
                  <div key={cat.title}>
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-foreground font-medium">{cat.title}</span>
                      <span className="text-muted-foreground">{cat.earned} / {cat.required} cr</span>
                    </div>
                    <div className="h-3 bg-secondary rounded-full overflow-hidden">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-500",
                          index === 0 ? "bg-year-1" :
                          index === 1 ? "bg-year-4" :
                          index === 2 ? "bg-year-2" : "bg-year-3"
                        )}
                        style={{ width: `${cat.progress}%` }}
                      />
                    </div>
                    <p className="text-right text-xs text-muted-foreground mt-1">{cat.progress}%</p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Upload your transcript to see degree requirements progress.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Quick Stats */}
          <Card className="mt-6 glass-card border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-display">Quick Stats</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between items-center py-2 border-b border-border/50">
                <span className="text-muted-foreground">Total Credits Required</span>
                <span className="text-foreground font-semibold">{timelineData.credit_stats.total_required}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-border/50">
                <span className="text-muted-foreground">Credits Completed</span>
                <span className="text-status-completed font-semibold">{timelineData.credit_stats.completed}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-border/50">
                <span className="text-muted-foreground">Credits In Progress</span>
                <span className="text-status-in-progress font-semibold">{timelineData.credit_stats.in_progress}</span>
              </div>
              <div className="flex justify-between items-center py-2">
                <span className="text-muted-foreground">Credits Remaining</span>
                <span className="text-status-pending font-semibold">{timelineData.credit_stats.remaining}</span>
              </div>
            </CardContent>
          </Card>

          {/* Graduation Prediction Calculator */}
          <Card className="mt-6 glass-card border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-display">Graduation Prediction</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between items-center py-2 border-b border-border/50">
                <span className="text-muted-foreground">Expected Graduation</span>
                <span className="text-foreground font-semibold">{timelineData.graduation_prediction.predicted_graduation}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-border/50">
                <span className="text-muted-foreground">On Track (4 Years)</span>
                <span className={`font-semibold ${timelineData.graduation_prediction.on_track ? 'text-status-completed' : 'text-status-failed'}`}>
                  {timelineData.graduation_prediction.on_track ? 'Yes' : 'No'}
                </span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-border/50">
                <span className="text-muted-foreground">Years Enrolled</span>
                <span className="text-foreground font-semibold">{timelineData.graduation_prediction.years_enrolled} years</span>
              </div>
              <div className="flex justify-between items-center py-2">
                <span className="text-muted-foreground">Future Terms Needed</span>
                <span className="text-foreground font-semibold">{timelineData.graduation_prediction.future_terms_needed} {timelineData.graduation_prediction.future_terms_needed === 1 ? 'term' : 'terms'}</span>
              </div>
            </CardContent>
          </Card>

          {/* Smart Study Plan */}
          <Card className="mt-6 glass-card border-border/50">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CardTitle className="text-lg font-display flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-purple-500" />
                    Smart Study Plan
                  </CardTitle>
                  {Object.keys(semesterPlans).length > 0 && (
                    <span className="text-xs px-2 py-1 rounded-full bg-purple-500/20 text-purple-400">
                      {Object.keys(semesterPlans).length} semester{Object.keys(semesterPlans).length !== 1 ? 's' : ''} planned
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <select
                    className="px-3 py-1 text-sm border border-border rounded-md bg-background text-foreground"
                    value={selectedTerm}
                    onChange={(e) => handleTermChange(e.target.value)}
                  >
                    <option value="">
                      {timelineData?.graduation_prediction.predicted_graduation || getRelevantTerms()[0] || "Next Term"}
                    </option>
                    {getRelevantTerms()
                      .filter(term => term !== timelineData?.graduation_prediction.predicted_graduation)
                      .map((term) => (
                        <option key={term} value={term}>
                          {term}
                          {semesterPlans[term] ? ` ✓` : ''}
                        </option>
                      ))}
                  </select>
                  {Object.keys(semesterPlans).length > 0 && (
                    <Button 
                      onClick={() => {
                        setSemesterPlans({});
                        setRecommendedCourses([]);
                        setShowSmartPlan(false);
                        setSelectedTerm("");
                      }}
                      size="sm"
                      variant="outline"
                      className="text-xs"
                    >
                      Clear All
                    </Button>
                  )}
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
            </CardHeader>
            <CardContent>
              {!showSmartPlan ? (
                <div className="text-center py-8">
                  <Sparkles className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
                  <p className="text-muted-foreground mb-4">
                    Generate a personalized study plan based on your completed courses and prerequisites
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
                  <p className="text-foreground font-semibold mb-2">You're All Set!</p>
                  <p className="text-muted-foreground">
                    {(selectedTerm || timelineData?.graduation_prediction.predicted_graduation || '').toLowerCase().includes('summer')
                      ? "No summer courses needed! Summer is typically for internships, which you've already completed."
                      : "No additional courses are currently recommended. You're on track for graduation!"}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-sm text-muted-foreground">
                      Recommended for <span className="font-semibold text-foreground">{selectedTerm || timelineData.graduation_prediction.predicted_graduation}</span>
                    </p>
                    <Button 
                      onClick={() => navigate('/dashboard/seat-availability')}
                      size="sm"
                      variant="outline"
                      className="flex items-center gap-2"
                    >
                      <BookOpen className="h-4 w-4" />
                      Check Availability
                    </Button>
                  </div>
                  
                  {recommendedCourses.map((course, index) => (
                    <div key={index} className="glass-card p-4 border border-border/50 rounded-lg hover:border-border transition-colors">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-semibold text-foreground">{course.code}</span>
                            <Badge variant="secondary" className="text-xs">
                              {course.credits} credits
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground mb-2">{course.title}</p>
                          
                          {course.prerequisites.length > 0 && (
                            <div className="flex items-start gap-2 text-xs">
                              <span className="text-muted-foreground">Prerequisites:</span>
                              <span className="text-foreground">{course.prerequisites.join(', ')}</span>
                            </div>
                          )}
                          
                          {course.corequisites.length > 0 && (
                            <div className="flex items-start gap-2 text-xs mt-1">
                              <span className="text-muted-foreground">Corequisites:</span>
                              <span className="text-foreground">{course.corequisites.join(', ')}</span>
                            </div>
                          )}
                        </div>
                        <CheckCircle2 className="h-5 w-5 text-status-completed flex-shrink-0" />
                      </div>
                    </div>
                  ))}
                  
                  <div className="pt-3 border-t border-border/50">
                    <p className="text-xs text-muted-foreground text-center">
                      Total: {recommendedCourses.reduce((sum, c) => sum + c.credits, 0)} credits • {recommendedCourses.length} courses
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default GraduationTimeline;
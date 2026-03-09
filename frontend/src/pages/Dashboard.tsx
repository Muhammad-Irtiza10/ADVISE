import { 
  BookOpen, 
  CheckCircle2, 
  Clock, 
  TrendingUp, 
  Calendar,
  FileText,
  Users,
  ArrowRight,
  Loader2
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";

interface TranscriptStats {
  completed: number;
  in_progress: number;
  credits_earned: number;
}

interface GPAData {
  current_cgpa: number;
}

interface InProgressCourse {
  course_code: string;
  course_title: string;
  term: string;
}

interface DegreeProgressCategory {
  title: string;
  earned: number;
  required: number;
  progress: number;
}

const quickActions = [
  { icon: FileText, label: "Upload Transcript", path: "/dashboard/transcript", color: "bg-year-1/20 text-year-1" },
  { icon: Calendar, label: "View Timeline", path: "/dashboard/timeline", color: "bg-year-2/20 text-year-2" },
  { icon: Users, label: "Book Tutor", path: "/dashboard/tutors", color: "bg-year-3/20 text-year-3" },
];

const Dashboard = () => {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState({
    completed: 0,
    in_progress: 0,
    credits_earned: 0,
    cgpa: 0.0
  });
  const [inProgressCourses, setInProgressCourses] = useState<InProgressCourse[]>([]);
  const [currentTerm, setCurrentTerm] = useState("Spring 2026");
  const [studentName, setStudentName] = useState("Student");
  const [degreeProgress, setDegreeProgress] = useState<DegreeProgressCategory[]>([]);
  const [studentId, setStudentId] = useState<string>("");
  const [loggedInUserName, setLoggedInUserName] = useState("User");

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const token = localStorage.getItem("access_token");
        const userType = localStorage.getItem("user_type") || "student";
        
        if (!token) {
          setIsLoading(false);
          return;
        }

      // Fetch logged-in user's info first
      const userResponse = await fetch("http://localhost:8000/api/auth/me/", {
        headers: { Authorization: `Bearer ${token}` },
      });
      
      if (userResponse.ok) {
        const userData = await userResponse.json();
        setLoggedInUserName(userData.first_name || "User");
      }

      // For advisors, check if they have a current student context
      const currentStudentId = localStorage.getItem("current_student_id");

      // If advisor without student context, show empty dashboard with instructions
      if (userType === 'advisor' && !currentStudentId) {
        setStats({
          completed: 0,
          in_progress: 0,
          credits_earned: 0,
          cgpa: 0.0
        });
        setInProgressCourses([]);
        setStudentId("");
        setStudentName("");
        setIsLoading(false);
        return;
      }

      // Build query params for advisor requests
        const queryParams = (userType === 'advisor' && currentStudentId) 
          ? `?student_id=${currentStudentId}` 
          : '';

        // Fetch transcript stats
        const statsResponse = await fetch(`http://localhost:8000/api/transcript/stats/${queryParams}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        // Fetch GPA data
        const gpaResponse = await fetch(`http://localhost:8000/api/transcript/gpa-data/${queryParams}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        // Fetch transcript JSON for in-progress courses
        const jsonResponse = await fetch(`http://localhost:8000/api/transcript/json/${queryParams}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        // Fetch degree progress (non-blocking – ok if not yet configured)
        const progressResponse = await fetch(`http://localhost:8000/api/graduation/degree-progress/${queryParams}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (progressResponse.ok) {
          const progressData = await progressResponse.json();
          setDegreeProgress(progressData.categories || []);
        }

        if (statsResponse.ok && gpaResponse.ok && jsonResponse.ok) {
          const statsData: TranscriptStats = await statsResponse.json();
          const gpaData: GPAData = await gpaResponse.json();
          const transcriptData = await jsonResponse.json();

          setStats({
            completed: statsData.completed || 0,
            in_progress: statsData.in_progress || 0,
            credits_earned: statsData.credits_earned || 0,
            cgpa: gpaData.current_cgpa || 0.0
          });

          // Extract student name and ID from transcript meta
          // For advisors: store student name separately, don't overwrite logged-in user's name
          // For students: student name is same as logged-in user's name
          if (transcriptData.meta && transcriptData.meta.name) {
            const fullName = transcriptData.meta.name.split(' ')[0]; // Get first name
            if (userType === 'advisor') {
              setStudentName(fullName); // Store student's name separately for advisor
            } else {
              setStudentName(fullName); // For students, it's their own name
            }
          }
          if (transcriptData.meta && transcriptData.meta.student_id) {
            setStudentId(transcriptData.meta.student_id);
          } else if (currentStudentId) {
            // Fallback: use the stored student ID
setStudentId(currentStudentId);
          }

          // Extract in-progress courses
          const rows = transcriptData.rows || [];
          const ipCourses = rows
            .filter((row: any) => row.status === 'in_progress')
            .map((row: any) => ({
              course_code: row.course_code,
              course_title: row.course_title,
              term: row.term || 'Current Semester'
            }));

          setInProgressCourses(ipCourses);

          // Determine current term from in-progress courses
          // Find the most recent term (latest semester)
          if (ipCourses.length > 0) {
            // Get unique terms and pick the latest
            const terms = [...new Set(ipCourses.map(c => c.term).filter(t => t && t !== 'Current Semester'))];
            if (terms.length > 0) {
              // Sort terms to get the latest (Spring > Fall for same year)
              const sortedTerms = terms.sort((a, b) => {
                const parseYear = (t: string) => parseInt(t.match(/\d{4}/)?.[0] || '0');
                const yearA = parseYear(a);
                const yearB = parseYear(b);
                if (yearA !== yearB) return yearB - yearA; // Most recent year first
                // If same year, Spring comes after Fall
                return a.includes('SPRING') ? 1 : -1;
              });
              setCurrentTerm(sortedTerms[0]);
            }
          }
        }
      } catch (error) {
        console.error("Error fetching dashboard data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const statsCards = [
    { 
      label: "Completed", 
      value: stats.completed.toString(), 
      icon: CheckCircle2, 
      color: "text-emerald-400",
      bgColor: "bg-emerald-500/20",
      cardClass: "stat-card-green",
      iconGlow: "shadow-[0_0_18px_hsl(152_68%_46%/0.45)]",
      sub: "Courses done"
    },
    { 
      label: "In Progress", 
      value: stats.in_progress.toString(), 
      icon: Clock, 
      color: "text-amber-400",
      bgColor: "bg-amber-500/20",
      cardClass: "stat-card-amber",
      iconGlow: "shadow-[0_0_18px_hsl(38_92%_55%/0.45)]",
      sub: "Current semester"
    },
    { 
      label: "Credits Earned", 
      value: stats.credits_earned.toString(), 
      icon: TrendingUp, 
      color: "text-teal-400",
      bgColor: "bg-teal-500/20",
      cardClass: "stat-card-teal",
      iconGlow: "shadow-[0_0_18px_hsl(174_76%_46%/0.45)]",
      sub: "Total credits"
    },
    { 
      label: "CGPA", 
      value: stats.cgpa.toFixed(2), 
      icon: BookOpen, 
      color: "text-violet-400",
      bgColor: "bg-violet-500/20",
      cardClass: "stat-card-purple",
      iconGlow: "shadow-[0_0_18px_hsl(262_83%_68%/0.45)]",
      sub: "Cumulative GPA"
    },
  ];

  if (isLoading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Loader2 className="h-12 w-12 text-primary animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8">
      {/* Welcome Banner */}
      <div className="mb-8 relative overflow-hidden rounded-2xl p-8 border border-primary/10" style={{ background: "linear-gradient(135deg, hsl(262 83% 68% / 0.10), hsl(240 15% 11% / 0.95) 60%, hsl(174 76% 46% / 0.06))" }}>
        <div className="absolute top-0 right-0 w-64 h-64 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4" style={{ background: "hsl(262 83% 68% / 0.08)" }} />
        <div className="absolute bottom-0 left-40 w-40 h-40 rounded-full blur-2xl translate-y-1/3" style={{ background: "hsl(174 76% 46% / 0.06)" }} />
        <div className="relative">
          <h1 className="text-3xl font-display font-bold text-foreground mb-2">
            Welcome back, <span className="gradient-text">{loggedInUserName}</span>! 👋
          </h1>
          <p className="text-muted-foreground">
            Here's an overview of your academic progress
          </p>
          {studentId && localStorage.getItem("user_type") === 'advisor' && (
            <p className="text-sm mt-3 inline-flex items-center gap-2 bg-primary/10 text-primary/90 rounded-lg px-3 py-1.5 border border-primary/15">
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse-slow" />
              Viewing: {studentName} (ID: {studentId})
            </p>
          )}
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {statsCards.map((stat, index) => (
          <div
            key={index}
            className={`rounded-xl p-6 transition-all duration-300 hover:scale-[1.02] hover:-translate-y-0.5 cursor-default ${stat.cardClass}`}
            style={{ animationDelay: `${index * 80}ms` }}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/80 mb-1">{stat.label}</p>
                <p className="text-4xl font-display font-bold text-foreground leading-none mb-1">{stat.value}</p>
                <p className="text-xs text-muted-foreground">{stat.sub}</p>
              </div>
              <div className={`p-3 rounded-xl ${stat.bgColor} ${stat.iconGlow}`}>
                <stat.icon className={`w-6 h-6 ${stat.color}`} />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Current Semester */}
        <Card className="lg:col-span-2 glass-card border-border/50">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg font-display">Current Semester Courses</CardTitle>
              <span className="text-sm text-muted-foreground">{currentTerm}</span>
            </div>
          </CardHeader>
          <CardContent>
            {inProgressCourses.length === 0 ? (
              <div className="text-center py-10 text-muted-foreground">
                <Clock className="h-10 w-10 mx-auto mb-3 opacity-40" />
                <p className="font-medium">No courses in progress</p>
                <p className="text-sm mt-1">Upload your transcript to see your current courses</p>
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  {inProgressCourses.map((course, index) => (
                    <div 
                      key={index}
                      className="flex items-center justify-between p-4 rounded-xl bg-secondary/50 hover:bg-secondary/80 transition-colors"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-lg bg-primary/20 flex items-center justify-center">
                          <BookOpen className="w-5 h-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-semibold text-foreground">{course.course_code}</p>
                          <p className="text-sm text-muted-foreground">{course.course_title}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-status-in-progress font-medium">In Progress</p>
                        <p className="text-xs text-muted-foreground">{course.term}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <Button 
                  variant="ghost" 
                  className="w-full mt-4 text-primary"
                  onClick={() => navigate("/dashboard/transcript")}
                >
                  View All Courses
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </>
            )}
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card className="glass-card border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-display">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {quickActions.map((action, index) => (
                <button
                  key={index}
                  onClick={() => navigate(action.path)}
                  className="w-full flex items-center gap-4 p-4 rounded-xl bg-secondary/50 hover:bg-secondary/80 transition-all hover:scale-[1.02]"
                >
                  <div className={`p-3 rounded-lg ${action.color}`}>
                    <action.icon className="w-5 h-5" />
                  </div>
                  <span className="font-medium text-foreground">{action.label}</span>
                  <ArrowRight className="w-4 h-4 ml-auto text-muted-foreground" />
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Progress Overview */}
      <Card className="mt-6 glass-card border-border/50">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-display">Degree Progress</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {degreeProgress.length > 0 ? (
              degreeProgress.map((cat, index) => (
                <div key={cat.title}>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-muted-foreground">{cat.title}</span>
                    <span className="text-foreground font-medium">
                      {cat.earned} / {cat.required} cr &nbsp;·&nbsp; {cat.progress}%
                    </span>
                  </div>
                  <div className="h-2 bg-secondary rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        index === 0 ? "bg-year-1" :
                        index === 1 ? "bg-year-4" :
                        index === 2 ? "bg-year-2" : "bg-year-3"
                      }`}
                      style={{ width: `${cat.progress}%` }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">
                Upload your transcript to see degree progress.
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Dashboard;
import { 
  BookOpen, 
  CheckCircle2, 
  Clock, 
  TrendingUp, 
  Calendar,
  FileText,
  Users,
  ArrowRight,
  Loader2,
  Sparkles,
  Flame,
  Zap,
  Calculator,
  GitBranch,
  CalendarCheck,
  ClipboardList,
  MessageCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import ProgressRing from "@/components/ui/ProgressRing";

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

interface TranscriptRow {
  course_code?: string;
  course_title?: string;
  status?: string;
  term?: string;
}

interface DashboardTranscriptData {
  meta?: {
    name?: string;
    student_id?: string;
  };
  rows?: TranscriptRow[];
}

interface DashboardProgressData {
  categories?: DegreeProgressCategory[];
}

const Dashboard = () => {
  const navigate = useNavigate();
  const userType = localStorage.getItem("user_type") || "student";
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

  const quickActions = userType === "advisor"
    ? [
        { icon: FileText,      label: "View Transcripts",    path: "/dashboard/transcript",         color: "bg-year-1/20 text-year-1" },
        { icon: Calendar,      label: "Graduation Timeline", path: "/dashboard/timeline",            color: "bg-year-2/20 text-year-2" },
        { icon: GitBranch,     label: "Course Flow",         path: "/dashboard/course-flow",         color: "bg-year-3/20 text-year-3" },
        { icon: Calculator,    label: "GPA Calculator",      path: "/dashboard/gpa-calculator",      color: "bg-year-4/20 text-year-4" },
        { icon: ClipboardList, label: "Booking Management",  path: "/dashboard/booking-management",  color: "bg-emerald-500/20 text-emerald-400" },
        { icon: MessageCircle, label: "AI Assistant",        path: "/dashboard/assistant",            color: "bg-violet-500/20 text-violet-400" },
      ]
    : [
        { icon: FileText,    label: "Upload Transcript", path: "/dashboard/transcript",    color: "bg-year-1/20 text-year-1" },
        { icon: Calendar,    label: "View Timeline",     path: "/dashboard/timeline",       color: "bg-year-2/20 text-year-2" },
        { icon: Users,       label: "Book Tutor",        path: "/dashboard/tutors",         color: "bg-year-3/20 text-year-3" },
        { icon: CalendarCheck, label: "Book Advisor",    path: "/dashboard/appointments",   color: "bg-year-4/20 text-year-4" },
        { icon: Calculator,  label: "GPA Calculator",    path: "/dashboard/gpa-calculator", color: "bg-emerald-500/20 text-emerald-400" },
        { icon: GitBranch,   label: "Course Flow",       path: "/dashboard/course-flow",    color: "bg-violet-500/20 text-violet-400" },
      ];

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
          const progressData = (await progressResponse.json()) as DashboardProgressData;
          setDegreeProgress(progressData.categories || []);
        }

        if (statsResponse.ok && gpaResponse.ok && jsonResponse.ok) {
          const statsData: TranscriptStats = await statsResponse.json();
          const gpaData: GPAData = await gpaResponse.json();
          const transcriptData = (await jsonResponse.json()) as DashboardTranscriptData;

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
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Loader2 className="h-10 w-10 text-cyan-400 animate-spin mx-auto mb-4" />
          <p className="text-sm text-slate-500">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  // Time-based greeting
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';

  // Calculate overall degree progress
  const overallProgress = degreeProgress.length > 0
    ? Math.round(degreeProgress.reduce((sum, c) => sum + c.earned, 0) / Math.max(degreeProgress.reduce((sum, c) => sum + c.required, 0), 1) * 100)
    : 0;

  return (
    <div className="space-y-6">
      {/* ═══ Welcome Banner — Hero Style ═══ */}
      <div className="relative overflow-hidden rounded-3xl border border-white/[0.06] p-8 md:p-10">
        {/* Multi-layer gradient background */}
        <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/[0.08] via-blue-600/[0.04] to-violet-600/[0.08]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_80%_20%,rgba(6,182,212,0.1),transparent)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_80%_at_20%_80%,rgba(139,92,246,0.08),transparent)]" />

        {/* Animated orbs */}
        <div className="absolute top-0 right-0 w-80 h-80 morph-blob bg-cyan-500/[0.07] blur-[140px] -translate-y-1/3 translate-x-1/4" />
        <div className="absolute bottom-0 left-1/4 w-56 h-56 morph-blob bg-violet-500/[0.06] blur-[120px] translate-y-1/3" style={{ animationDelay: '-5s' }} />

        {/* Grid lines */}
        <div className="absolute inset-0 opacity-[0.03]" style={{
          backgroundImage: 'linear-gradient(rgba(6,182,212,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(6,182,212,0.5) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
          maskImage: 'radial-gradient(ellipse 80% 80% at 50% 50%, black 30%, transparent)',
          WebkitMaskImage: 'radial-gradient(ellipse 80% 80% at 50% 50%, black 30%, transparent)',
        }} />

        <div className="relative z-10 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 text-cyan-400 mb-3">
              <Sparkles className="w-4 h-4 animate-pulse" />
              <span className="text-[10px] font-medium uppercase tracking-[0.25em]">
                {greeting}
              </span>
            </div>
            <h1 className="text-3xl md:text-4xl font-bold font-display text-slate-100 mb-2 leading-tight">
              Welcome back, <span className="gradient-text">{loggedInUserName}</span>
            </h1>
            <p className="text-sm text-slate-400 max-w-md leading-relaxed">
              You have{' '}
              <span className="text-cyan-400 font-semibold">{stats.in_progress} courses</span> in
              progress this semester. Your overall progress is{' '}
              <span className="text-emerald-400 font-semibold">
                {overallProgress >= 70 ? 'on track' : overallProgress >= 40 ? 'in progress' : 'getting started'}
              </span>.
            </p>

            {/* Activity badges */}
            <div className="mt-5 flex items-center gap-4 flex-wrap">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/[0.08] border border-emerald-500/[0.12]">
                <Flame className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-[11px] font-medium text-emerald-400">{stats.completed} courses done</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-cyan-500/[0.08] border border-cyan-500/[0.12]">
                <Zap className="w-3.5 h-3.5 text-cyan-400" />
                <span className="text-[11px] font-medium text-cyan-400">{stats.credits_earned} credits earned</span>
              </div>
            </div>

            {studentId && localStorage.getItem("user_type") === 'advisor' && (
              <p className="text-sm mt-4 inline-flex items-center gap-2 bg-cyan-500/10 text-cyan-400/90 rounded-xl px-3 py-1.5 border border-cyan-500/15">
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                Viewing: {studentName} (ID: {studentId})
              </p>
            )}
          </div>

          {/* Overall Progress Ring */}
          {overallProgress > 0 && (
            <div className="hidden lg:block">
              <ProgressRing
                progress={overallProgress}
                size={110}
                strokeWidth={7}
                gradientFrom="#22d3ee"
                gradientTo="#8b5cf6"
                label="Overall"
                detail={`${overallProgress}%`}
              />
            </div>
          )}
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {statsCards.map((stat, index) => (
          <div
            key={index}
            className={`rounded-2xl p-6 transition-all duration-300 hover:scale-[1.02] hover:-translate-y-0.5 cursor-default ${stat.cardClass} backdrop-blur-sm`}
            style={{ animationDelay: `${index * 80}ms` }}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-slate-500 mb-1">{stat.label}</p>
                <p className="text-4xl font-display font-bold text-slate-100 leading-none mb-1">{stat.value}</p>
                <p className="text-xs text-slate-500">{stat.sub}</p>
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
        <div className="lg:col-span-2 bg-slate-900/30 backdrop-blur-sm border border-white/[0.06] rounded-2xl overflow-hidden">
          <div className="px-6 pt-6 pb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-1 h-4 rounded-full bg-gradient-to-b from-cyan-400 to-blue-500" />
              <h3 className="text-sm font-semibold font-display text-slate-100">Current Semester Courses</h3>
            </div>
            <span className="text-xs text-slate-500 bg-white/[0.03] px-3 py-1 rounded-lg">{currentTerm}</span>
          </div>
          <div className="px-6 pb-6">
            {inProgressCourses.length === 0 ? (
              <div className="text-center py-10">
                <Clock className="h-10 w-10 mx-auto mb-3 text-slate-600" />
                <p className="font-medium text-slate-400">No courses in progress</p>
                <p className="text-sm mt-1 text-slate-600">Upload your transcript to see your current courses</p>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  {inProgressCourses.map((course, index) => (
                    <div 
                      key={index}
                      className="flex items-center justify-between p-4 rounded-xl bg-white/[0.02] border border-white/[0.04] hover:border-cyan-500/[0.15] hover:bg-white/[0.03] transition-all duration-300"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400/15 to-blue-500/15 flex items-center justify-center">
                          <BookOpen className="w-4 h-4 text-cyan-400" />
                        </div>
                        <div>
                          <p className="font-semibold text-sm text-slate-200">{course.course_code}</p>
                          <p className="text-xs text-slate-500">{course.course_title}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-amber-400 font-medium bg-amber-500/10 px-2 py-0.5 rounded-full">In Progress</p>
                        <p className="text-[10px] text-slate-600 mt-1">{course.term}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <Button 
                  variant="ghost" 
                  className="w-full mt-4 text-cyan-400 hover:text-cyan-300 hover:bg-cyan-500/[0.06]"
                  onClick={() => navigate("/dashboard/transcript")}
                >
                  View All Courses
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="bg-slate-900/30 backdrop-blur-sm border border-white/[0.06] rounded-2xl overflow-hidden">
          <div className="px-6 pt-6 pb-3">
            <div className="flex items-center gap-2">
              <div className="w-1 h-4 rounded-full bg-gradient-to-b from-violet-400 to-purple-500" />
              <h3 className="text-sm font-semibold font-display text-slate-100">Quick Actions</h3>
            </div>
          </div>
          <div className="px-6 pb-6">
            <div className="space-y-2">
              {quickActions.map((action, index) => (
                <button
                  key={index}
                  onClick={() => navigate(action.path)}
                  className="w-full flex items-center gap-4 p-4 rounded-xl bg-white/[0.02] border border-white/[0.04] hover:border-cyan-500/[0.15] hover:bg-white/[0.03] transition-all duration-300 group"
                >
                  <div className={`p-2.5 rounded-xl ${action.color}`}>
                    <action.icon className="w-4 h-4" />
                  </div>
                  <span className="text-sm font-medium text-slate-300 group-hover:text-slate-100 transition-colors">{action.label}</span>
                  <ArrowRight className="w-4 h-4 ml-auto text-slate-600 group-hover:text-cyan-400 group-hover:translate-x-0.5 transition-all" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Progress Overview */}
      <div className="bg-slate-900/30 backdrop-blur-sm border border-white/[0.06] rounded-2xl overflow-hidden">
        <div className="px-6 pt-6 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-1 h-4 rounded-full bg-gradient-to-b from-emerald-400 to-teal-500" />
            <h3 className="text-sm font-semibold font-display text-slate-100">Degree Progress</h3>
          </div>
        </div>
        <div className="px-6 pb-6">
          <div className="space-y-4">
            {degreeProgress.length > 0 ? (
              degreeProgress.map((cat, index) => (
                <div key={cat.title}>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-slate-400">{cat.title}</span>
                    <span className="text-slate-300 font-medium text-xs">
                      {cat.earned} / {cat.required} cr · {cat.progress}%
                    </span>
                  </div>
                  <div className="h-1.5 bg-slate-800/60 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        index === 0 ? "bg-gradient-to-r from-cyan-500 to-blue-500" :
                        index === 1 ? "bg-gradient-to-r from-violet-500 to-purple-500" :
                        index === 2 ? "bg-gradient-to-r from-emerald-500 to-teal-500" : "bg-gradient-to-r from-amber-500 to-orange-500"
                      }`}
                      style={{ width: `${cat.progress}%` }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-600 text-center py-4">
                Upload your transcript to see degree progress.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
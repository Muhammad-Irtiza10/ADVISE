import { NavLink, useNavigate } from "react-router-dom";
import { 
  GraduationCap, 
  LayoutDashboard, 
  User, 
  FileText, 
  GitBranch, 
  Calendar, 
  Users, 
  MessageCircle,
  LogOut,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  CalendarCheck,
  Calculator,
  MessageSquare,
  CalendarClock,
  ClipboardList
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toBackendAssetUrl } from "@/lib/api";
import { useState, useEffect } from "react";

// Student Navigation Items
const studentNavItems = [
  { icon: LayoutDashboard, label: "Dashboard", path: "/dashboard" },
  { icon: User, label: "Profile", path: "/dashboard/profile" },
  { icon: FileText, label: "Transcript", path: "/dashboard/transcript" },
  { icon: GitBranch, label: "Course Flow", path: "/dashboard/course-flow" },
  { icon: Calendar, label: "Graduation Timeline", path: "/dashboard/timeline" },
  { icon: BookOpen, label: "Seat Availability", path: "/dashboard/seat-availability" },
  { icon: CalendarCheck, label: "My Schedules", path: "/dashboard/schedule-results" },
  { icon: Calculator, label: "GPA Calculator", path: "/dashboard/gpa-calculator" },
  { icon: Users, label: "Tutor Services", path: "/dashboard/tutors" },
  { icon: CalendarClock, label: "Advisor Booking", path: "/dashboard/appointments" },
  { icon: MessageCircle, label: "AI Assistant", path: "/dashboard/assistant" },
  { icon: MessageSquare, label: "Feedback", path: "/dashboard/feedback" },
];

// Advisor Navigation Items
const advisorNavItems = [
  { icon: LayoutDashboard, label: "Dashboard", path: "/dashboard" },
  { icon: FileText, label: "Transcript", path: "/dashboard/transcript" },
  { icon: GitBranch, label: "Course Flow", path: "/dashboard/course-flow" },
  { icon: Calendar, label: "Graduation Timeline", path: "/dashboard/timeline" },
  { icon: BookOpen, label: "Seat Availability", path: "/dashboard/seat-availability" },
  { icon: CalendarCheck, label: "My Schedules", path: "/dashboard/schedule-results" },
  { icon: Calculator, label: "GPA Calculator", path: "/dashboard/gpa-calculator" },
  { icon: ClipboardList, label: "Advisor Dashboard", path: "/dashboard/booking-management" },
  { icon: MessageCircle, label: "AI Assistant", path: "/dashboard/assistant" },
  { icon: MessageSquare, label: "Feedback", path: "/dashboard/feedback" },
];

const Sidebar = () => {
  const navigate = useNavigate();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [studentName, setStudentName] = useState("Student");
  const [studentProgram, setStudentProgram] = useState("");
  const [studentInitials, setStudentInitials] = useState("ST");
  const [profilePicture, setProfilePicture] = useState<string | null>(null);
  const [userType, setUserType] = useState<string>("student");

  useEffect(() => {
    // Get user type from localStorage
    const storedUserType = localStorage.getItem("user_type") || "student";
    setUserType(storedUserType);

    const fetchUserData = async () => {
      try {
        const token = localStorage.getItem("access_token");
        if (!token) return;

        // Fetch user data for profile picture and basic info
        const userResponse = await fetch("http://localhost:8000/api/auth/me/", {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (userResponse.ok) {
          const userData = await userResponse.json();
          if (userData.profile_picture) {
            setProfilePicture(userData.profile_picture);
          }
          
          // Set name from user data
          const fullName = `${userData.first_name} ${userData.last_name}`.trim();
          if (fullName) {
            setStudentName(fullName);
            const nameParts = fullName.split(' ');
            const initials = nameParts
              .map((part: string) => part.charAt(0).toUpperCase())
              .slice(0, 2)
              .join('');
            setStudentInitials(initials || 'US');
          }
          
          // If advisor, show department/role, otherwise try to get program
          if (storedUserType === 'advisor') {
            setStudentProgram('Advisor');
          } else if (userData.program) {
            setStudentProgram(userData.program.name || 'Program not set');
          }
        }

        // Only fetch transcript data for students
        if (storedUserType === 'student') {
          const response = await fetch("http://localhost:8000/api/transcript/json/", {
            headers: { Authorization: `Bearer ${token}` },
          });

          if (response.ok) {
            const data = await response.json();
            if (data.meta) {
              // Set student name from transcript (override if available)
              if (data.meta.name) {
                setStudentName(data.meta.name);
                const nameParts = data.meta.name.trim().split(' ');
                const initials = nameParts
                  .map((part: string) => part.charAt(0).toUpperCase())
                  .slice(0, 2)
                  .join('');
                setStudentInitials(initials || 'ST');
              }
              // Set program from transcript (override if available)
              if (data.meta.program) {
                const programWords = data.meta.program.trim().split(' ');
                const shortProgram = programWords.length >= 2 
                  ? programWords.slice(-2).join(' ')
                  : data.meta.program;
                setStudentProgram(shortProgram);
              }
            }
          }
        }
      } catch (error) {
        console.error("Error fetching user data:", error);
      }
    };

    fetchUserData();
  }, []);

  return (
    <aside
      className={cn(
        "h-screen sticky top-0 flex flex-col",
        "bg-[#060a14]/95 backdrop-blur-2xl",
        "border-r border-white/[0.04]",
        "transition-all duration-300 ease-in-out z-30",
        isCollapsed ? "w-[72px]" : "w-[260px]"
      )}
    >
      {/* Subtle gradient accent along the top */}
      <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-cyan-500/20 to-transparent" />

      {/* Logo */}
      <div className={cn(
        "flex items-center gap-3 py-6 border-b border-white/[0.04]",
        isCollapsed ? "px-4 justify-center" : "px-5"
      )}>
        <div className="relative w-10 h-10 shrink-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center relative z-10 shadow-[0_0_20px_rgba(6,182,212,0.25)]">
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          {/* Pulse glow behind logo */}
          <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 blur-lg opacity-30 animate-pulse-glow" />
        </div>
        {!isCollapsed && (
          <div className="animate-fade-in overflow-hidden">
            <h1 className="text-lg font-bold font-display tracking-tight gradient-text">ADVISE</h1>
            <p className="text-[9px] text-slate-600 uppercase tracking-[0.2em]">Academic Portal</p>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className={cn(
        "flex-1 overflow-y-auto py-3 space-y-0.5",
        isCollapsed ? "px-2" : "px-3"
      )}>
        {(userType === "advisor" ? advisorNavItems : studentNavItems).map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === "/dashboard"}
            className={({ isActive }) =>
              cn(
                "group relative flex items-center gap-3 rounded-xl text-[13px] font-medium transition-all duration-200",
                isCollapsed ? "px-0 py-2.5 justify-center" : "px-3 py-2.5",
                isActive
                  ? "bg-gradient-to-r from-cyan-500/[0.1] to-blue-500/[0.05] text-cyan-400 shadow-[inset_0_0_20px_rgba(6,182,212,0.06)] border border-cyan-500/[0.15]"
                  : "text-slate-500 hover:text-slate-300 hover:bg-white/[0.02] border border-transparent"
              )
            }
          >
            {({ isActive }) => (
              <>
                {/* Gradient line indicator */}
                {isActive && !isCollapsed && (
                  <div className="absolute left-0 top-[20%] bottom-[20%] w-[2px] rounded-full bg-gradient-to-b from-cyan-400 to-blue-500 shadow-[0_0_8px_rgba(6,182,212,0.5)]" />
                )}
                <div className="relative shrink-0">
                  <item.icon className={cn(
                    "w-[18px] h-[18px] transition-all duration-200",
                    isActive ? "text-cyan-400" : "text-slate-500 group-hover:text-slate-300"
                  )} />
                  {isActive && (
                    <div className="absolute -inset-1.5 bg-cyan-400/10 rounded-full blur-md" />
                  )}
                </div>
                {!isCollapsed && (
                  <span className="truncate">{item.label}</span>
                )}
                {/* Collapsed tooltip */}
                {isCollapsed && (
                  <div className="absolute left-full ml-3 px-3 py-1.5 rounded-lg bg-slate-800/95 backdrop-blur border border-white/[0.08]
                                  text-xs text-slate-200 whitespace-nowrap opacity-0 invisible group-hover:opacity-100 group-hover:visible
                                  transition-all duration-200 pointer-events-none shadow-[0_4px_20px_rgba(0,0,0,0.4)] z-50">
                    {item.label}
                    <div className="absolute left-0 top-1/2 -translate-x-1 -translate-y-1/2 w-2 h-2 bg-slate-800/95 border-l border-b border-white/[0.08] rotate-45" />
                  </div>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* User Section */}
      <div className={cn(
        "border-t border-white/[0.04] py-4",
        isCollapsed ? "px-2" : "px-4"
      )}>
        {/* Gradient accent line */}
        <div className="absolute bottom-[72px] left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/[0.04] to-transparent" />

        {!isCollapsed && (
          <div className="flex items-center gap-3 mb-3 px-1">
            <div className="relative">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-cyan-400 to-violet-500 flex items-center justify-center text-xs font-bold text-white shrink-0 ring-2 ring-cyan-500/20 ring-offset-2 ring-offset-[#060a14] overflow-hidden">
                {profilePicture ? (
                  <img 
                    src={toBackendAssetUrl(profilePicture)}
                    alt="Profile"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  studentInitials
                )}
              </div>
              {/* Online indicator */}
              <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-400 rounded-full border-2 border-[#060a14]" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-200 truncate">{studentName}</p>
              <p className="text-[11px] text-slate-600 truncate">{studentProgram || "Program not set"}</p>
            </div>
          </div>
        )}
        <div className={cn("flex items-center", isCollapsed ? "flex-col gap-2" : "gap-1")}>
          <button
            onClick={() => navigate("/")}
            className={cn(
              "flex items-center gap-2 rounded-xl text-[13px] text-slate-500 hover:text-rose-400 hover:bg-rose-500/[0.06] transition-all duration-200",
              isCollapsed ? "p-2.5" : "flex-1 px-3 py-2"
            )}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!isCollapsed && <span>Sign Out</span>}
          </button>
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="p-2 rounded-xl text-slate-600 hover:text-slate-400 hover:bg-white/[0.03] transition-all shrink-0"
          >
            {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
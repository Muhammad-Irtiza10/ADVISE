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
  BookOpen,
  CalendarCheck,
  Calculator,
  MessageSquare,
  CalendarClock,
  ClipboardList
} from "lucide-react";
import { cn } from "@/lib/utils";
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
        "h-screen sticky top-0 flex flex-col border-r border-border/30 transition-all duration-300",
        isCollapsed ? "w-20" : "w-64"
      )}
      style={{ background: "linear-gradient(180deg, hsl(244 22% 10%), hsl(244 25% 7%))" }}
    >
      {/* Logo */}
      <div className={cn(
        "flex items-center gap-3 px-6 py-6 border-b border-white/5",
        isCollapsed && "justify-center px-4"
      )}>
        <div className="p-2.5 rounded-xl bg-gradient-to-br from-primary/30 to-accent/20 border border-primary/30 shadow-[0_0_20px_hsl(262_83%_68%/0.25)]">
          <GraduationCap className="w-6 h-6 text-primary" />
        </div>
        {!isCollapsed && (
          <span className="text-xl font-display font-bold gradient-text">ADVISE</span>
        )}
      </div>

      {/* Collapse Button */}
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="absolute -right-3 top-20 p-1.5 rounded-full bg-secondary border border-primary/20 hover:bg-primary/20 hover:border-primary/40 transition-all shadow-[0_0_10px_hsl(262_83%_68%/0.2)]"
      >
        <ChevronLeft className={cn(
          "w-4 h-4 text-muted-foreground transition-transform",
          isCollapsed && "rotate-180"
        )} />
      </button>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-6 space-y-0.5 overflow-y-auto">
        {(userType === "advisor" ? advisorNavItems : studentNavItems).map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === "/dashboard"}
            className={({ isActive }) => cn(
              "flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all duration-200 group relative",
              isActive 
                ? "bg-gradient-to-r from-primary/20 to-primary/5 text-primary border-l-[3px] border-primary shadow-[inset_6px_0_18px_-6px_hsl(262_83%_68%/0.3)]" 
                : "text-muted-foreground hover:text-foreground hover:bg-white/5 border-l-[3px] border-transparent",
              isCollapsed && "justify-center px-3"
            )}
          >
            <item.icon className={cn(
              "w-5 h-5 flex-shrink-0 transition-all duration-200",
              "group-hover:scale-110"
            )} />
            {!isCollapsed && (
              <span className="font-medium text-sm">{item.label}</span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* User Section */}
      <div className={cn(
        "p-4 border-t border-white/5",
        isCollapsed && "px-3"
      )}>
        <div className={cn(
          "flex items-center gap-3 p-3 rounded-xl bg-gradient-to-r from-primary/10 to-transparent border border-primary/10",
          isCollapsed && "justify-center"
        )}>
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/40 to-accent/30 flex items-center justify-center flex-shrink-0 overflow-hidden ring-2 ring-primary/25">
            {profilePicture ? (
              <img 
                src={`http://localhost:8000${profilePicture}`}
                alt="Profile"
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-white font-bold text-sm">{studentInitials}</span>
            )}
          </div>
          {!isCollapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground truncate">{studentName}</p>
              <p className="text-xs text-muted-foreground truncate">{studentProgram || "Program not set"}</p>
            </div>
          )}
        </div>

        <button 
          onClick={() => navigate("/")}
          className={cn(
            "flex items-center gap-3 w-full mt-3 px-4 py-2.5 rounded-lg",
            "text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-all border border-transparent hover:border-red-500/15",
            isCollapsed && "justify-center px-3"
          )}
        >
          <LogOut className="w-5 h-5" />
          {!isCollapsed && <span className="font-medium text-sm">Sign Out</span>}
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
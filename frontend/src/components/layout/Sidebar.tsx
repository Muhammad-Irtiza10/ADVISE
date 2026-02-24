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
  { icon: User, label: "Profile", path: "/dashboard/profile" },
  { icon: FileText, label: "Transcript", path: "/dashboard/transcript" },
  { icon: GitBranch, label: "Course Flow", path: "/dashboard/course-flow" },
  { icon: Calendar, label: "Graduation Timeline", path: "/dashboard/timeline" },
  { icon: BookOpen, label: "Seat Availability", path: "/dashboard/seat-availability" },
  { icon: CalendarCheck, label: "My Schedules", path: "/dashboard/schedule-results" },
  { icon: Calculator, label: "GPA Calculator", path: "/dashboard/gpa-calculator" },
  { icon: Users, label: "Tutor Services", path: "/dashboard/tutors" },
  { icon: ClipboardList, label: "Booking Management", path: "/dashboard/booking-management" },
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
        "h-screen sticky top-0 flex flex-col border-r border-border transition-all duration-300",
        isCollapsed ? "w-20" : "w-64"
      )}
      style={{ background: "linear-gradient(180deg, hsl(222 47% 13%), hsl(222 47% 9%))" }}
    >
      {/* Logo */}
      <div className={cn(
        "flex items-center gap-3 px-6 py-6 border-b border-border/50",
        isCollapsed && "justify-center px-4"
      )}>
        <div className="p-2 rounded-lg bg-primary/20 border border-primary/30">
          <GraduationCap className="w-6 h-6 text-primary" />
        </div>
        {!isCollapsed && (
          <span className="text-xl font-display font-bold text-foreground">ADVISE</span>
        )}
      </div>

      {/* Collapse Button */}
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="absolute -right-3 top-20 p-1.5 rounded-full bg-secondary border border-border hover:bg-muted transition-colors"
      >
        <ChevronLeft className={cn(
          "w-4 h-4 text-muted-foreground transition-transform",
          isCollapsed && "rotate-180"
        )} />
      </button>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-6 space-y-1 overflow-y-auto">
        {(userType === "advisor" ? advisorNavItems : studentNavItems).map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === "/dashboard"}
            className={({ isActive }) => cn(
              "flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200",
              "hover:bg-secondary/80 group",
              isActive 
                ? "bg-primary/10 text-primary border border-primary/20" 
                : "text-muted-foreground hover:text-foreground",
              isCollapsed && "justify-center px-3"
            )}
          >
            <item.icon className={cn(
              "w-5 h-5 flex-shrink-0",
              "group-hover:scale-110 transition-transform"
            )} />
            {!isCollapsed && (
              <span className="font-medium">{item.label}</span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* User Section */}
      <div className={cn(
        "p-4 border-t border-border/50",
        isCollapsed && "px-3"
      )}>
        <div className={cn(
          "flex items-center gap-3 p-3 rounded-lg bg-secondary/50",
          isCollapsed && "justify-center"
        )}>
          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 overflow-hidden">
            {profilePicture ? (
              <img 
                src={`http://localhost:8000${profilePicture}`}
                alt="Profile"
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-primary font-semibold">{studentInitials}</span>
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
            "text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors",
            isCollapsed && "justify-center px-3"
          )}
        >
          <LogOut className="w-5 h-5" />
          {!isCollapsed && <span className="font-medium">Sign Out</span>}
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
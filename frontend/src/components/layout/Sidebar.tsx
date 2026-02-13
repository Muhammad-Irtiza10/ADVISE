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
  CalendarCheck
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";

const navItems = [
  { icon: LayoutDashboard, label: "Dashboard", path: "/dashboard" },
  { icon: User, label: "Profile", path: "/dashboard/profile" },
  { icon: FileText, label: "Transcript", path: "/dashboard/transcript" },
  { icon: GitBranch, label: "Course Flow", path: "/dashboard/course-flow" },
  { icon: Calendar, label: "Graduation Timeline", path: "/dashboard/timeline" },
  { icon: BookOpen, label: "Seat Availability", path: "/dashboard/seat-availability" },
  { icon: CalendarCheck, label: "My Schedules", path: "/dashboard/schedule-results" },
  { icon: Users, label: "Tutor Services", path: "/dashboard/tutors" },
  { icon: MessageCircle, label: "AI Assistant", path: "/dashboard/assistant" },
];

const Sidebar = () => {
  const navigate = useNavigate();
  const [isCollapsed, setIsCollapsed] = useState(false);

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
        {navItems.map((item) => (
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
          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
            <span className="text-primary font-semibold">JD</span>
          </div>
          {!isCollapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground truncate">John Doe</p>
              <p className="text-xs text-muted-foreground truncate">Computer Engineering</p>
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
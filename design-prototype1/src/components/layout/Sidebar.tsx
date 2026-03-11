import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  User,
  FileText,
  GitBranch,
  GraduationCap,
  BookOpen,
  Calendar,
  Calculator,
  Users,
  CalendarCheck,
  Bot,
  MessageSquare,
  LogOut,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

const navItems = [
  { icon: LayoutDashboard, label: 'Dashboard', path: '/dashboard' },
  { icon: User, label: 'Profile', path: '/dashboard/profile' },
  { icon: FileText, label: 'Transcript', path: '/dashboard/transcript' },
  { icon: GitBranch, label: 'Course Flow', path: '/dashboard/course-flow' },
  { icon: GraduationCap, label: 'Graduation', path: '/dashboard/timeline' },
  { icon: BookOpen, label: 'Seat Availability', path: '/dashboard/seat-availability' },
  { icon: Calendar, label: 'My Schedules', path: '/dashboard/schedule-results' },
  { icon: Calculator, label: 'GPA Calculator', path: '/dashboard/gpa-calculator' },
  { icon: Users, label: 'Tutor Services', path: '/dashboard/tutors' },
  { icon: CalendarCheck, label: 'Advisor Booking', path: '/dashboard/appointments' },
  { icon: Bot, label: 'AI Assistant', path: '/dashboard/assistant' },
  { icon: MessageSquare, label: 'Feedback', path: '/dashboard/feedback' },
];

const Sidebar: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();

  return (
    <aside
      className={`
        h-screen sticky top-0 flex flex-col
        bg-[#060a14]/95 backdrop-blur-2xl
        border-r border-white/[0.04]
        transition-all duration-300 ease-in-out z-30
        ${collapsed ? 'w-[72px]' : 'w-[260px]'}
      `}
    >
      {/* Subtle gradient accent along the top */}
      <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-cyan-500/20 to-transparent" />

      {/* ── Logo ── */}
      <div className={`flex items-center gap-3 py-6 border-b border-white/[0.04] ${collapsed ? 'px-4 justify-center' : 'px-5'}`}>
        <div className="relative w-10 h-10 shrink-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center relative z-10 shadow-[0_0_20px_rgba(6,182,212,0.25)]">
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          {/* Pulse glow behind logo */}
          <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 blur-lg opacity-30 animate-pulse-glow" />
        </div>
        {!collapsed && (
          <div className="animate-fade-in overflow-hidden">
            <h1 className="text-lg font-bold font-display tracking-tight gradient-text">ADVISE</h1>
            <p className="text-[9px] text-slate-600 uppercase tracking-[0.2em]">Academic Portal</p>
          </div>
        )}
      </div>

      {/* ── Navigation ── */}
      <nav className={`flex-1 overflow-y-auto py-3 space-y-0.5 ${collapsed ? 'px-2' : 'px-3'}`}>
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/dashboard'}
            className={({ isActive }) =>
              `group relative flex items-center gap-3 rounded-xl text-[13px] font-medium transition-all duration-200
               ${collapsed ? 'px-0 py-2.5 justify-center' : 'px-3 py-2.5'}
               ${
                 isActive
                   ? 'bg-gradient-to-r from-cyan-500/[0.1] to-blue-500/[0.05] text-cyan-400 shadow-[inset_0_0_20px_rgba(6,182,212,0.06)] border border-cyan-500/[0.15]'
                   : 'text-slate-500 hover:text-slate-300 hover:bg-white/[0.02] border border-transparent'
               }`
            }
          >
            {({ isActive }) => (
              <>
                {/* Gradient line indicator */}
                {isActive && !collapsed && (
                  <div className="absolute left-0 top-[20%] bottom-[20%] w-[2px] rounded-full bg-gradient-to-b from-cyan-400 to-blue-500 shadow-[0_0_8px_rgba(6,182,212,0.5)]" />
                )}
                <div className="relative shrink-0">
                  <item.icon className={`w-[18px] h-[18px] transition-all duration-200 ${isActive ? 'text-cyan-400' : 'text-slate-500 group-hover:text-slate-300'}`} />
                  {isActive && (
                    <div className="absolute -inset-1.5 bg-cyan-400/10 rounded-full blur-md" />
                  )}
                </div>
                {!collapsed && (
                  <span className="truncate">{item.label}</span>
                )}
                {/* Collapsed tooltip */}
                {collapsed && (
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

      {/* ── User Section ── */}
      <div className={`border-t border-white/[0.04] py-4 ${collapsed ? 'px-2' : 'px-4'}`}>
        {/* Gradient accent line */}
        <div className="absolute bottom-[72px] left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/[0.04] to-transparent" />

        {!collapsed && (
          <div className="flex items-center gap-3 mb-3 px-1">
            <div className="relative">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-cyan-400 to-violet-500 flex items-center justify-center text-xs font-bold text-white shrink-0 ring-2 ring-cyan-500/20 ring-offset-2 ring-offset-[#060a14]">
                JD
              </div>
              {/* Online indicator */}
              <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-400 rounded-full border-2 border-[#060a14]" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-200 truncate">John Doe</p>
              <p className="text-[11px] text-slate-600 truncate">Computer Science</p>
            </div>
          </div>
        )}
        <div className={`flex items-center ${collapsed ? 'flex-col gap-2' : 'gap-1'}`}>
          <button
            onClick={() => navigate('/')}
            className={`flex items-center gap-2 rounded-xl text-[13px] text-slate-500 hover:text-rose-400 hover:bg-rose-500/[0.06] transition-all duration-200
              ${collapsed ? 'p-2.5' : 'flex-1 px-3 py-2'}`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="p-2 rounded-xl text-slate-600 hover:text-slate-400 hover:bg-white/[0.03] transition-all shrink-0"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;

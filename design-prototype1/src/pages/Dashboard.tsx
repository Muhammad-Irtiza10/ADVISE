import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Clock,
  Award,
  TrendingUp,
  Sparkles,
  ChevronRight,
  Upload,
  Calendar,
  Users,
  Target,
  Zap,
  ArrowUpRight,
  Flame,
} from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';
import ProgressRing from '../components/ui/ProgressRing';

/* ── Animated Counter Hook ── */
const useCounter = (end: number, duration = 1600) => {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let start = 0;
    const step = end / (duration / 16);
    const timer = setInterval(() => {
      start += step;
      if (start >= end) { setCount(end); clearInterval(timer); }
      else setCount(Math.floor(start));
    }, 16);
    return () => clearInterval(timer);
  }, [end, duration]);
  return count;
};

/* ── Spotlight Card Component ── */
const SpotlightCard: React.FC<{ children: React.ReactNode; className?: string; style?: React.CSSProperties }> = ({ children, className = '', style }) => {
  const ref = useRef<HTMLDivElement>(null);
  const handleMouseMove = (e: React.MouseEvent) => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    ref.current.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
    ref.current.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
  };
  return (
    <div ref={ref} onMouseMove={handleMouseMove} className={`spotlight-card ${className}`} style={style}>
      {children}
    </div>
  );
};

/* ── Mock Data ── */
const currentCourses = [
  { code: 'CSC 490', title: 'Senior Design Project II', credits: 3, instructor: 'Dr. Ahmed', time: 'Mon/Wed 10:00–11:15', status: 'On Track', progress: 72 },
  { code: 'CSC 460', title: 'Machine Learning', credits: 3, instructor: 'Dr. Sarah', time: 'Tue/Thu 08:30–09:45', status: 'On Track', progress: 65 },
  { code: 'CSC 445', title: 'Computer Networks', credits: 3, instructor: 'Dr. Omar', time: 'Mon/Wed 14:00–15:15', status: 'At Risk', progress: 40 },
  { code: 'MTH 302', title: 'Numerical Analysis', credits: 3, instructor: 'Dr. Fatima', time: 'Tue/Thu 11:00–12:15', status: 'On Track', progress: 58 },
  { code: 'ENG 204', title: 'Technical Writing', credits: 3, instructor: 'Prof. James', time: 'Sun/Tue 13:00–14:15', status: 'On Track', progress: 80 },
];

const degreeProgress = [
  { label: 'University Gen Ed', earned: 32, required: 32, from: '#22d3ee', to: '#3b82f6' },
  { label: 'School of Engineering', earned: 24, required: 26, from: '#8b5cf6', to: '#a855f7' },
  { label: 'CS Program Requirements', earned: 48, required: 63, from: '#10b981', to: '#14b8a6' },
  { label: 'Free Electives', earned: 6, required: 6, from: '#f59e0b', to: '#f97316' },
];

const quickActions = [
  { icon: Upload, label: 'Upload Transcript', color: 'from-cyan-500 to-blue-500', glow: 'rgba(6,182,212,0.2)' },
  { icon: Calendar, label: 'View Timeline', color: 'from-violet-500 to-purple-500', glow: 'rgba(139,92,246,0.2)' },
  { icon: Users, label: 'Book Tutor', color: 'from-emerald-500 to-teal-500', glow: 'rgba(16,185,129,0.2)' },
  { icon: Target, label: 'Check Seats', color: 'from-amber-500 to-orange-500', glow: 'rgba(245,158,11,0.2)' },
];

const upcomingEvents = [
  { title: 'Advisor Meeting', time: 'Tomorrow, 10:00 AM', color: 'from-cyan-400 to-blue-400', dotColor: 'bg-cyan-400' },
  { title: 'ML Assignment Due', time: 'Wed, 11:59 PM', color: 'from-violet-400 to-purple-400', dotColor: 'bg-violet-400' },
  { title: 'Registration Opens', time: 'Next Monday', color: 'from-emerald-400 to-teal-400', dotColor: 'bg-emerald-400' },
  { title: 'Project Presentation', time: 'In 2 weeks', color: 'from-amber-400 to-orange-400', dotColor: 'bg-amber-400' },
];

const Dashboard: React.FC = () => {
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';

  const completedCount = useCounter(32);
  const creditsCount = useCounter(96);
  const inProgressCount = useCounter(5, 600);
  const cgpa = useCounter(372, 1400);

  return (
    <div className="space-y-8 animate-fade-in">
      {/* ═══ Welcome Banner — Hero Style ═══ */}
      <div className="relative overflow-hidden rounded-3xl border border-white/[0.06] p-8 md:p-10">
        {/* Multi-layer gradient background */}
        <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/[0.08] via-blue-600/[0.04] to-violet-600/[0.08]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_80%_20%,rgba(6,182,212,0.1),transparent)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_80%_at_20%_80%,rgba(139,92,246,0.08),transparent)]" />

        {/* Animated orbs */}
        <div className="absolute top-0 right-0 w-80 h-80 morph-blob bg-cyan-500/[0.07] blur-[140px] -translate-y-1/3 translate-x-1/4" />
        <div className="absolute bottom-0 left-1/4 w-56 h-56 morph-blob bg-violet-500/[0.06] blur-[120px] translate-y-1/3" style={{ animationDelay: '-5s' }} />

        {/* Grid lines in banner */}
        <div className="absolute inset-0 opacity-[0.03]" style={{
          backgroundImage: 'linear-gradient(rgba(6,182,212,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(6,182,212,0.5) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
          maskImage: 'radial-gradient(ellipse 80% 80% at 50% 50%, black 30%, transparent)',
          WebkitMaskImage: 'radial-gradient(ellipse 80% 80% at 50% 50%, black 30%, transparent)',
        }} />

        <div className="relative z-10 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 text-cyan-400 mb-3">
              <Sparkles className="w-4 h-4 animate-pulse-glow" />
              <span className="text-[10px] font-medium uppercase tracking-[0.25em]">
                {greeting}
              </span>
            </div>
            <h1 className="text-3xl md:text-4xl font-bold font-display text-slate-100 mb-2 leading-tight">
              Welcome back, <span className="gradient-text">John</span>
            </h1>
            <p className="text-sm text-slate-400 max-w-md leading-relaxed">
              You have{' '}
              <span className="text-cyan-400 font-semibold">5 courses</span> in
              progress this semester. Your overall progress is{' '}
              <span className="text-emerald-400 font-semibold">on track</span>.
            </p>

            {/* Mini activity bar */}
            <div className="mt-5 flex items-center gap-4">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/[0.08] border border-emerald-500/[0.12]">
                <Flame className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-[11px] font-medium text-emerald-400">7 day streak</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-cyan-500/[0.08] border border-cyan-500/[0.12]">
                <Zap className="w-3.5 h-3.5 text-cyan-400" />
                <span className="text-[11px] font-medium text-cyan-400">Top 15% of class</span>
              </div>
            </div>
          </div>

          {/* Floating mini-ring */}
          <div className="hidden lg:block">
            <ProgressRing
              progress={76}
              size={110}
              strokeWidth={7}
              gradientFrom="#22d3ee"
              gradientTo="#8b5cf6"
              label="Overall"
              detail="76%"
            />
          </div>
        </div>
      </div>

      {/* ═══ Bento Stat Cards — 3D Tilt ═══ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { icon: BookOpen, label: 'Completed Courses', value: completedCount, suffix: '', from: '#22d3ee', to: '#3b82f6' },
          { icon: Clock, label: 'In Progress', value: inProgressCount, suffix: '', from: '#8b5cf6', to: '#a855f7' },
          { icon: Award, label: 'Credits Earned', value: creditsCount, suffix: ' / 127', from: '#10b981', to: '#14b8a6' },
          { icon: TrendingUp, label: 'CGPA', value: (cgpa / 100).toFixed(2), suffix: '', from: '#f59e0b', to: '#f97316' },
        ].map((stat, i) => (
          <SpotlightCard
            key={stat.label}
            className="card-3d bento-card bg-slate-900/50 backdrop-blur-xl border border-white/[0.08]
                       rounded-2xl p-5 animate-slide-up opacity-0"
            style={{ animationDelay: `${i * 80}ms`, animationFillMode: 'forwards' }}
          >
            <div className="card-3d-inner relative z-10">
              <div className="flex items-center justify-between mb-4">
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center"
                  style={{
                    background: `linear-gradient(135deg, ${stat.from}20, ${stat.to}20)`,
                    boxShadow: `0 0 20px ${stat.from}15`,
                  }}
                >
                  <stat.icon className="w-5 h-5" style={{ color: stat.from }} />
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-700 group-hover:text-slate-500 transition-colors" />
              </div>
              <p className="text-[11px] text-slate-500 mb-1">{stat.label}</p>
              <p className="text-2xl font-bold text-slate-100 font-display">
                {stat.value}{stat.suffix && <span className="text-sm text-slate-500 font-normal">{stat.suffix}</span>}
              </p>
            </div>
          </SpotlightCard>
        ))}
      </div>

      {/* ═══ Main Bento Grid ═══ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* ── Current Semester (8 cols) ── */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold font-display text-slate-100 flex items-center gap-2">
              <span className="w-1 h-5 rounded-full bg-gradient-to-b from-cyan-400 to-blue-500" />
              Current Semester
            </h2>
            <span className="text-[10px] text-slate-500 px-3 py-1.5 rounded-full bg-white/[0.03] border border-white/[0.05] uppercase tracking-wider font-medium">
              Spring 2025
            </span>
          </div>

          <div className="space-y-2">
            {currentCourses.map((course, i) => (
              <SpotlightCard
                key={course.code}
                className="bg-slate-900/50 backdrop-blur-xl border border-white/[0.08] rounded-2xl p-4
                           transition-all duration-300 hover:border-cyan-500/20 hover:shadow-[0_0_30px_rgba(6,182,212,0.08)]
                           cursor-pointer animate-slide-up opacity-0 group"
                style={{ animationDelay: `${200 + i * 60}ms`, animationFillMode: 'forwards' }}
              >
                <div className="relative z-10 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-cyan-400/[0.1] to-blue-500/[0.1] border border-cyan-500/[0.1] flex items-center justify-center shrink-0 group-hover:shadow-[0_0_15px_rgba(6,182,212,0.15)] transition-all">
                      <span className="text-[10px] font-bold text-cyan-400">
                        {course.code.split(' ')[1]}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-medium text-slate-200 group-hover:text-slate-100 transition-colors">
                        {course.title}
                      </h3>
                      <div className="flex items-center gap-2.5 mt-1 flex-wrap">
                        <span className="text-xs text-slate-500">{course.code}</span>
                        <span className="text-[10px] text-slate-700">•</span>
                        <span className="text-xs text-slate-500">{course.instructor}</span>
                        <span className="text-[10px] text-slate-700">•</span>
                        <span className="text-xs text-slate-500">{course.time}</span>
                      </div>
                      {/* Micro progress bar */}
                      <div className="mt-2 h-1 w-32 rounded-full bg-white/[0.04] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-1000"
                          style={{
                            width: `${course.progress}%`,
                            background: course.status === 'At Risk'
                              ? 'linear-gradient(90deg, #f59e0b, #f97316)'
                              : 'linear-gradient(90deg, #22d3ee, #3b82f6)',
                          }}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`text-[10px] px-2.5 py-1 rounded-full font-medium ${
                        course.status === 'On Track'
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/15'
                          : 'bg-amber-500/10 text-amber-400 border border-amber-500/15'
                      }`}
                    >
                      {course.status}
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-700 group-hover:text-slate-500 group-hover:translate-x-0.5 transition-all" />
                  </div>
                </div>
              </SpotlightCard>
            ))}
          </div>
        </div>

        {/* ── Right Column (4 cols) ── */}
        <div className="lg:col-span-4 space-y-5">
          {/* Degree Progress – Gradient border */}
          <GlassCard neonBorder className="p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-sm font-semibold font-display text-slate-100 flex items-center gap-2">
                <span className="w-1 h-4 rounded-full bg-gradient-to-b from-violet-400 to-purple-500" />
                Degree Progress
              </h3>
              <span className="text-sm font-bold gradient-text">86%</span>
            </div>
            <div className="grid grid-cols-2 gap-5">
              {degreeProgress.map((item) => (
                <ProgressRing
                  key={item.label}
                  progress={(item.earned / item.required) * 100}
                  size={85}
                  strokeWidth={5}
                  gradientFrom={item.from}
                  gradientTo={item.to}
                  label={item.label}
                  detail={`${item.earned}/${item.required} cr`}
                />
              ))}
            </div>
          </GlassCard>

          {/* Quick Actions */}
          <GlassCard className="p-5">
            <h3 className="text-sm font-semibold font-display text-slate-100 mb-4 flex items-center gap-2">
              <span className="w-1 h-4 rounded-full bg-gradient-to-b from-emerald-400 to-teal-500" />
              Quick Actions
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              {quickActions.map((action) => (
                <button
                  key={action.label}
                  className="flex flex-col items-center gap-2 p-3.5 rounded-xl bg-white/[0.015]
                             border border-white/[0.04] hover:border-white/[0.1]
                             hover:bg-white/[0.03] transition-all duration-300 group bento-card"
                >
                  <div
                    className={`w-10 h-10 rounded-xl bg-gradient-to-br ${action.color}
                                flex items-center justify-center opacity-80 group-hover:opacity-100
                                transition-all duration-300`}
                    style={{ boxShadow: `0 0 0px ${action.glow}` }}
                    onMouseEnter={(e) => (e.currentTarget.style.boxShadow = `0 0 20px ${action.glow}`)}
                    onMouseLeave={(e) => (e.currentTarget.style.boxShadow = `0 0 0px ${action.glow}`)}
                  >
                    <action.icon className="w-4 h-4 text-white" />
                  </div>
                  <span className="text-[10px] text-slate-500 text-center group-hover:text-slate-400 transition-colors leading-tight font-medium">
                    {action.label}
                  </span>
                </button>
              ))}
            </div>
          </GlassCard>

          {/* Upcoming – with timeline style */}
          <GlassCard className="p-5">
            <h3 className="text-sm font-semibold font-display text-slate-100 mb-4 flex items-center gap-2">
              <span className="w-1 h-4 rounded-full bg-gradient-to-b from-amber-400 to-orange-500" />
              Upcoming
            </h3>
            <div className="space-y-3">
              {upcomingEvents.map((event, i) => (
                <div
                  key={event.title}
                  className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-white/[0.02] transition-all cursor-pointer group animate-slide-up opacity-0"
                  style={{ animationDelay: `${400 + i * 80}ms`, animationFillMode: 'forwards' }}
                >
                  <div className="relative">
                    <div className={`w-2.5 h-2.5 rounded-full ${event.dotColor}`} />
                    <div className={`absolute inset-0 w-2.5 h-2.5 rounded-full ${event.dotColor} animate-ping opacity-30`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-300 group-hover:text-slate-200 transition-colors truncate">{event.title}</p>
                    <p className="text-[10px] text-slate-600">{event.time}</p>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-700 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;

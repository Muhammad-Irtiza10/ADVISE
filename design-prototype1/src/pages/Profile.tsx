import React from 'react';
import {
  User,
  Mail,
  Phone,
  MapPin,
  Building,
  BookOpen,
  Calendar,
  Award,
  GraduationCap,
  Globe,
  ChevronRight,
  Camera,
  Shield,
  Clock,
  Star,
  TrendingUp,
  Check,
  Sparkles,
} from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';
import ProgressRing from '../components/ui/ProgressRing';

const personalInfo = [
  { icon: Mail, label: 'Email', value: 'john.doe@aurak.ac.ae', color: 'text-cyan-400' },
  { icon: Phone, label: 'Phone', value: '+971 50 123 4567', color: 'text-blue-400' },
  { icon: Globe, label: 'Nationality', value: 'United Arab Emirates', color: 'text-violet-400' },
  { icon: MapPin, label: 'Address', value: 'Ras Al Khaimah, UAE', color: 'text-pink-400' },
];

const academicInfo = [
  { icon: Building, label: 'School', value: 'School of Engineering', color: 'text-cyan-400' },
  { icon: BookOpen, label: 'Major', value: 'Computer Science (BS)', color: 'text-blue-400' },
  { icon: Calendar, label: 'Admitted', value: 'Fall 2021', color: 'text-violet-400' },
  { icon: Award, label: 'Level', value: 'Senior – 96 Credits', color: 'text-emerald-400' },
  { icon: TrendingUp, label: 'CGPA', value: '3.72 / 4.00', color: 'text-amber-400' },
  { icon: Clock, label: 'Expected Graduation', value: 'Spring 2025', color: 'text-pink-400' },
];

const achievements = [
  { title: "Dean's List", semester: 'Fall 2024', icon: Star },
  { title: 'Perfect Attendance', semester: 'Spring 2024', icon: Check },
  { title: 'Research Award', semester: 'Fall 2023', icon: Sparkles },
];

const Profile: React.FC = () => {
  return (
    <div className="space-y-8 animate-fade-in">
      {/* ═══ Profile Header — Enhanced ═══ */}
      <div className="relative overflow-hidden rounded-3xl border border-white/[0.06] gradient-border-animated">
        {/* Multi-layer gradient background */}
        <div className="absolute inset-0 bg-gradient-to-br from-violet-500/[0.08] via-purple-500/[0.04] to-cyan-500/[0.08]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_80%_20%,rgba(139,92,246,0.1),transparent)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_60%_at_20%_80%,rgba(6,182,212,0.08),transparent)]" />

        {/* Animated orbs */}
        <div className="absolute top-0 right-0 w-72 h-72 morph-blob bg-violet-500/[0.06] blur-[120px] -translate-y-1/2 translate-x-1/3" />
        <div className="absolute bottom-0 left-0 w-48 h-48 morph-blob bg-cyan-500/[0.05] blur-[100px] translate-y-1/2 -translate-x-1/4" style={{ animationDelay: '-5s' }} />

        {/* Grid pattern */}
        <div className="absolute inset-0 opacity-[0.02]" style={{
          backgroundImage: 'linear-gradient(rgba(139,92,246,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(139,92,246,0.5) 1px, transparent 1px)',
          backgroundSize: '30px 30px',
          maskImage: 'radial-gradient(ellipse 70% 70% at 50% 50%, black 20%, transparent)',
          WebkitMaskImage: 'radial-gradient(ellipse 70% 70% at 50% 50%, black 20%, transparent)',
        }} />

        <div className="relative z-10 p-8 md:p-10 flex flex-col sm:flex-row items-center gap-6">
          {/* Avatar */}
          <div className="relative group">
            <div className="w-28 h-28 rounded-2xl bg-gradient-to-br from-cyan-400 to-violet-500 flex items-center justify-center text-3xl font-bold text-white shadow-[0_0_40px_rgba(6,182,212,0.15)] ring-4 ring-white/[0.06] relative z-10">
              JD
            </div>
            {/* Glow behind avatar */}
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-cyan-400 to-violet-500 blur-xl opacity-25 group-hover:opacity-40 transition-opacity" />
            <button className="absolute -bottom-2 -right-2 w-8 h-8 rounded-lg bg-slate-800/80 backdrop-blur border border-white/[0.08] flex items-center justify-center text-slate-400 hover:text-cyan-400 hover:border-cyan-500/30 transition-all opacity-0 group-hover:opacity-100 z-20">
              <Camera className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Name & badges */}
          <div className="text-center sm:text-left">
            <h1 className="text-2xl font-bold font-display text-slate-100">John Doe</h1>
            <p className="text-sm text-slate-500 mt-0.5">Student ID: 2021001234</p>
            <div className="flex items-center gap-2 mt-3 justify-center sm:justify-start flex-wrap">
              <span className="px-3 py-1 rounded-full text-[10px] font-medium bg-cyan-500/10 text-cyan-400 border border-cyan-500/15">
                Computer Science
              </span>
              <span className="px-3 py-1 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/15">
                Senior
              </span>
              <span className="px-3 py-1 rounded-full text-[10px] font-medium bg-amber-500/10 text-amber-400 border border-amber-500/15">
                Dean's List
              </span>
            </div>
          </div>

          {/* Quick stats */}
          <div className="sm:ml-auto flex gap-6">
            {[
              { value: '3.72', label: 'CGPA', className: 'gradient-text' },
              { value: '96', label: 'Credits', className: 'text-slate-100' },
              { value: '76%', label: 'Complete', className: 'text-emerald-400' },
            ].map((stat) => (
              <div key={stat.label} className="text-center group cursor-default">
                <p className={`text-2xl font-bold ${stat.className} group-hover:scale-110 transition-transform`}>{stat.value}</p>
                <p className="text-[10px] text-slate-600 mt-1 uppercase tracking-wider">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ═══ Info Grid ═══ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Personal Information */}
        <GlassCard spotlight className="p-6">
          <h2 className="text-sm font-semibold font-display text-slate-100 mb-5 flex items-center gap-2">
            <span className="w-1 h-4 rounded-full bg-gradient-to-b from-cyan-400 to-blue-500" />
            <User className="w-4 h-4 text-cyan-400" />
            Personal Information
          </h2>
          <div className="space-y-2.5">
            {personalInfo.map((item) => (
              <div
                key={item.label}
                className="flex items-center gap-4 p-3 rounded-xl bg-white/[0.015] border border-white/[0.03] hover:border-white/[0.08] hover:bg-white/[0.025] transition-all group"
              >
                <div className="w-9 h-9 rounded-lg bg-slate-800/40 flex items-center justify-center shrink-0 group-hover:bg-slate-800/60 transition-colors">
                  <item.icon className={`w-4 h-4 ${item.color}`} />
                </div>
                <div>
                  <p className="text-[10px] text-slate-600 uppercase tracking-wider">{item.label}</p>
                  <p className="text-sm text-slate-200">{item.value}</p>
                </div>
              </div>
            ))}
          </div>
        </GlassCard>

        {/* Academic Information */}
        <GlassCard spotlight className="p-6">
          <h2 className="text-sm font-semibold font-display text-slate-100 mb-5 flex items-center gap-2">
            <span className="w-1 h-4 rounded-full bg-gradient-to-b from-violet-400 to-purple-500" />
            <GraduationCap className="w-4 h-4 text-violet-400" />
            Academic Information
          </h2>
          <div className="space-y-2.5">
            {academicInfo.map((item) => (
              <div
                key={item.label}
                className="flex items-center gap-4 p-3 rounded-xl bg-white/[0.015] border border-white/[0.03] hover:border-white/[0.08] hover:bg-white/[0.025] transition-all group"
              >
                <div className="w-9 h-9 rounded-lg bg-slate-800/40 flex items-center justify-center shrink-0 group-hover:bg-slate-800/60 transition-colors">
                  <item.icon className={`w-4 h-4 ${item.color}`} />
                </div>
                <div>
                  <p className="text-[10px] text-slate-600 uppercase tracking-wider">{item.label}</p>
                  <p className="text-sm text-slate-200">{item.value}</p>
                </div>
              </div>
            ))}
          </div>
        </GlassCard>

        {/* Advisor */}
        <GlassCard spotlight className="p-6">
          <h2 className="text-sm font-semibold font-display text-slate-100 mb-5 flex items-center gap-2">
            <span className="w-1 h-4 rounded-full bg-gradient-to-b from-emerald-400 to-teal-500" />
            <Shield className="w-4 h-4 text-emerald-400" />
            Academic Advisor
          </h2>
          <div className="flex items-center gap-4 p-4 rounded-xl bg-gradient-to-r from-emerald-500/[0.04] to-teal-500/[0.04] border border-emerald-500/[0.08] hover:border-emerald-500/[0.15] transition-all cursor-pointer group">
            <div className="relative">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-lg font-bold text-white shrink-0">
                AK
              </div>
              <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-400 rounded-full border-2 border-slate-900" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-slate-200">Dr. Ahmad Khan</p>
              <p className="text-xs text-slate-500">Associate Professor, CSE Department</p>
              <p className="text-xs text-cyan-400/80 mt-1">ahmad.khan@aurak.ac.ae</p>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-600 shrink-0 group-hover:text-slate-400 group-hover:translate-x-0.5 transition-all" />
          </div>

          {/* Achievements section */}
          <h3 className="text-sm font-semibold font-display text-slate-100 mt-6 mb-3 flex items-center gap-2">
            <Star className="w-4 h-4 text-amber-400" />
            Achievements
          </h3>
          <div className="space-y-2">
            {achievements.map((a) => (
              <div key={a.title} className="flex items-center gap-3 p-2.5 rounded-lg bg-amber-500/[0.03] border border-amber-500/[0.06]">
                <a.icon className="w-4 h-4 text-amber-400 shrink-0" />
                <div>
                  <p className="text-xs font-medium text-slate-300">{a.title}</p>
                  <p className="text-[10px] text-slate-600">{a.semester}</p>
                </div>
              </div>
            ))}
          </div>
        </GlassCard>

        {/* Degree Completion */}
        <GlassCard neonBorder className="p-6">
          <h2 className="text-sm font-semibold font-display text-slate-100 mb-5 flex items-center gap-2">
            <span className="w-1 h-4 rounded-full bg-gradient-to-b from-amber-400 to-orange-500" />
            <Award className="w-4 h-4 text-amber-400" />
            Degree Completion
          </h2>
          <div className="flex items-center justify-center mb-5">
            <ProgressRing
              progress={76}
              size={130}
              strokeWidth={9}
              gradientFrom="#22d3ee"
              gradientTo="#8b5cf6"
              label="Overall Progress"
              detail="96 / 127 Credits"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { value: '32', label: 'Completed', color: 'text-emerald-400', bg: 'from-emerald-500/[0.04]' },
              { value: '5', label: 'In Progress', color: 'text-cyan-400', bg: 'from-cyan-500/[0.04]' },
              { value: '6', label: 'Remaining', color: 'text-amber-400', bg: 'from-amber-500/[0.04]' },
              { value: 'On Track', label: 'Status', color: 'text-emerald-400', bg: 'from-emerald-500/[0.04]' },
            ].map((s) => (
              <div
                key={s.label}
                className={`text-center p-3 rounded-xl bg-gradient-to-br ${s.bg} to-transparent border border-white/[0.04] hover:border-white/[0.08] transition-all`}
              >
                <p className={`text-lg font-bold ${s.color}`}>{s.value}</p>
                <p className="text-[10px] text-slate-600">{s.label}</p>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>
    </div>
  );
};

export default Profile;

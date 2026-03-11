import React, { useState } from 'react';
import {
  FileText,
  Upload,
  Search,
  CheckCircle2,
  Clock,
  Circle,
  Award,
  ArrowUpRight,
  Filter,
  Sparkles,
} from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';

const mockCourses = [
  { code: 'MTH 101', title: 'Calculus I', credits: 3, semester: 'Fall 2021', status: 'Completed', grade: 'A' },
  { code: 'PHY 101', title: 'Physics I', credits: 3, semester: 'Fall 2021', status: 'Completed', grade: 'B+' },
  { code: 'CSC 101', title: 'Intro to Computer Science', credits: 3, semester: 'Fall 2021', status: 'Completed', grade: 'A' },
  { code: 'ENG 101', title: 'English Composition I', credits: 3, semester: 'Fall 2021', status: 'Completed', grade: 'A-' },
  { code: 'MTH 102', title: 'Calculus II', credits: 3, semester: 'Spring 2022', status: 'Completed', grade: 'B+' },
  { code: 'PHY 102', title: 'Physics II', credits: 3, semester: 'Spring 2022', status: 'Completed', grade: 'A-' },
  { code: 'CSC 220', title: 'Data Structures', credits: 3, semester: 'Spring 2022', status: 'Completed', grade: 'A' },
  { code: 'CSC 230', title: 'Digital Logic Design', credits: 3, semester: 'Spring 2022', status: 'Completed', grade: 'B' },
  { code: 'CSC 340', title: 'Operating Systems', credits: 3, semester: 'Fall 2023', status: 'Completed', grade: 'A-' },
  { code: 'CSC 350', title: 'Database Systems', credits: 3, semester: 'Fall 2023', status: 'Completed', grade: 'A' },
  { code: 'CSC 490', title: 'Senior Design Project II', credits: 3, semester: 'Spring 2025', status: 'In Progress', grade: '-' },
  { code: 'CSC 460', title: 'Machine Learning', credits: 3, semester: 'Spring 2025', status: 'In Progress', grade: '-' },
  { code: 'CSC 445', title: 'Computer Networks', credits: 3, semester: 'Spring 2025', status: 'In Progress', grade: '-' },
  { code: 'CSC 470', title: 'Cloud Computing', credits: 3, semester: 'Fall 2025', status: 'Pending', grade: '-' },
  { code: 'CSC 480', title: 'Cybersecurity', credits: 3, semester: 'Fall 2025', status: 'Pending', grade: '-' },
];

const statData = [
  { icon: CheckCircle2, label: 'Completed', value: '10', from: '#10b981', to: '#14b8a6' },
  { icon: Clock, label: 'In Progress', value: '3', from: '#f59e0b', to: '#f97316' },
  { icon: Circle, label: 'Pending', value: '2', from: '#64748b', to: '#475569' },
  { icon: Award, label: 'Credits Earned', value: '96', from: '#22d3ee', to: '#3b82f6' },
];

const Transcript: React.FC = () => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');

  const filtered = mockCourses.filter((c) => {
    const matchSearch =
      c.code.toLowerCase().includes(search.toLowerCase()) ||
      c.title.toLowerCase().includes(search.toLowerCase());
    const matchFilter = filter === 'All' || c.status === filter;
    return matchSearch && matchFilter;
  });

  const statusIcon = (status: string) => {
    if (status === 'Completed') return <CheckCircle2 className="w-3 h-3 text-emerald-400" />;
    if (status === 'In Progress') return <Clock className="w-3 h-3 text-amber-400" />;
    return <Circle className="w-3 h-3 text-slate-500" />;
  };

  const gradeColor = (grade: string) => {
    if (grade.startsWith('A')) return 'text-emerald-400';
    if (grade.startsWith('B')) return 'text-cyan-400';
    if (grade.startsWith('C')) return 'text-amber-400';
    return 'text-slate-600';
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold font-display text-slate-100 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400/15 to-blue-500/15 flex items-center justify-center">
            <FileText className="w-5 h-5 text-cyan-400" />
          </div>
          Academic Transcript
        </h1>
        <p className="text-sm text-slate-500 mt-2 ml-[52px]">Upload and view your course records</p>
      </div>

      {/* Upload Area – Enhanced with gradient border */}
      <div className="gradient-border-animated rounded-2xl">
        <GlassCard className="p-6 !rounded-2xl">
          <div className="border-2 border-dashed border-white/[0.06] rounded-2xl p-10 text-center hover:border-cyan-500/20 transition-all cursor-pointer group relative overflow-hidden">
            {/* Subtle glow on hover */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_60%_at_50%_50%,rgba(6,182,212,0.04),transparent)] opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="relative z-10">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-400/[0.1] to-blue-500/[0.1] flex items-center justify-center mx-auto mb-4 group-hover:shadow-[0_0_30px_rgba(6,182,212,0.15)] group-hover:scale-110 transition-all duration-300">
                <Upload className="w-7 h-7 text-cyan-400" />
              </div>
              <p className="text-sm text-slate-300 font-medium">
                Drop your transcript CSV here or{' '}
                <span className="text-cyan-400 animated-underline cursor-pointer">click to upload</span>
              </p>
              <p className="text-xs text-slate-600 mt-1.5">Supports .csv files from your student portal</p>
            </div>
          </div>
        </GlassCard>
      </div>

      {/* Stats – Enhanced with spotlight effect */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statData.map((stat, i) => (
          <GlassCard
            key={stat.label}
            spotlight
            className="p-5 animate-slide-up opacity-0"
            style={{ animationDelay: `${i * 80}ms`, animationFillMode: 'forwards' }}
          >
            <div className="relative z-10 flex items-center gap-4">
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: `linear-gradient(135deg, ${stat.from}18, ${stat.to}18)` }}
              >
                <stat.icon className="w-5 h-5" style={{ color: stat.from }} />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-slate-500 truncate">{stat.label}</p>
                <p className="text-xl font-bold text-slate-100 mt-0.5">{stat.value}</p>
              </div>
            </div>
          </GlassCard>
        ))}
      </div>

      {/* Filters – Enhanced */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600 group-focus-within:text-cyan-400 transition-colors" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search courses..."
            className="w-full pl-11 pr-4 py-3 bg-slate-900/40 backdrop-blur-xl border border-white/[0.06] rounded-xl text-sm text-slate-200 placeholder:text-slate-600 outline-none focus:border-cyan-500/20 focus:shadow-[0_0_20px_rgba(6,182,212,0.06)] transition-all duration-300"
          />
        </div>
        <div className="flex gap-1.5 items-center">
          <Filter className="w-4 h-4 text-slate-600 mr-1" />
          {['All', 'Completed', 'In Progress', 'Pending'].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3.5 py-2.5 rounded-xl text-[11px] font-medium transition-all duration-200 ${
                filter === f
                  ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/15 shadow-[0_0_10px_rgba(6,182,212,0.08)]'
                  : 'bg-white/[0.02] text-slate-500 border border-white/[0.04] hover:text-slate-400 hover:border-white/[0.08]'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Table – Enhanced */}
      <GlassCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/[0.06] bg-white/[0.01]">
                {['Course', 'Title', 'Credits', 'Semester', 'Status', 'Grade'].map((h) => (
                  <th
                    key={h}
                    className={`text-[10px] font-semibold text-slate-500 uppercase tracking-wider px-5 py-4 ${
                      h === 'Credits' || h === 'Status' || h === 'Grade' ? 'text-center' : 'text-left'
                    }`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.03]">
              {filtered.map((c, i) => (
                <tr
                  key={c.code + c.semester}
                  className="hover:bg-white/[0.02] transition-all group cursor-default animate-slide-up opacity-0"
                  style={{ animationDelay: `${200 + i * 30}ms`, animationFillMode: 'forwards' }}
                >
                  <td className="px-5 py-3.5 text-sm font-medium text-cyan-400">{c.code}</td>
                  <td className="px-5 py-3.5 text-sm text-slate-300 group-hover:text-slate-200 transition-colors">{c.title}</td>
                  <td className="px-5 py-3.5 text-sm text-slate-500 text-center">{c.credits}</td>
                  <td className="px-5 py-3.5 text-sm text-slate-500">{c.semester}</td>
                  <td className="px-5 py-3.5 text-center">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-medium ${
                        c.status === 'Completed'
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/10'
                          : c.status === 'In Progress'
                          ? 'bg-amber-500/10 text-amber-400 border border-amber-500/10'
                          : 'bg-slate-500/10 text-slate-500 border border-slate-500/10'
                      }`}
                    >
                      {statusIcon(c.status)}
                      {c.status}
                    </span>
                  </td>
                  <td className={`px-5 py-3.5 text-sm text-center font-bold ${gradeColor(c.grade)}`}>
                    {c.grade}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* Table footer */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-white/[0.04] bg-white/[0.01]">
          <span className="text-[11px] text-slate-600">Showing {filtered.length} of {mockCourses.length} courses</span>
          <span className="text-[11px] text-slate-600 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-cyan-400" />
            Auto-synced from transcript
          </span>
        </div>
      </GlassCard>
    </div>
  );
};

export default Transcript;

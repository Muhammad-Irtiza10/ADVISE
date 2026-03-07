import React, { useState } from 'react';
import {
  GraduationCap,
  CheckCircle2,
  Clock,
  Circle,
  ChevronDown,
  ChevronUp,
  Sparkles,
} from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';
import ProgressRing from '../components/ui/ProgressRing';

const semesters = [
  {
    term: 'Fall 2021', status: 'completed', gpa: 3.65, credits: 12,
    courses: [
      { code: 'MTH 101', title: 'Calculus I', credits: 3, grade: 'A' },
      { code: 'PHY 101', title: 'Physics I', credits: 3, grade: 'B+' },
      { code: 'CSC 101', title: 'Intro to CS', credits: 3, grade: 'A' },
      { code: 'ENG 101', title: 'English Comp I', credits: 3, grade: 'A-' },
    ],
  },
  {
    term: 'Spring 2022', status: 'completed', gpa: 3.58, credits: 12,
    courses: [
      { code: 'MTH 102', title: 'Calculus II', credits: 3, grade: 'B+' },
      { code: 'PHY 102', title: 'Physics II', credits: 3, grade: 'A-' },
      { code: 'CSC 220', title: 'Data Structures', credits: 3, grade: 'A' },
      { code: 'CSC 230', title: 'Digital Logic', credits: 3, grade: 'B' },
    ],
  },
  {
    term: 'Fall 2022', status: 'completed', gpa: 3.75, credits: 15,
    courses: [
      { code: 'MTH 201', title: 'Calculus III', credits: 3, grade: 'A-' },
      { code: 'CSC 225', title: 'Assembly Language', credits: 3, grade: 'A' },
      { code: 'CSC 310', title: 'Algorithms', credits: 3, grade: 'A' },
      { code: 'STA 201', title: 'Probability & Stats', credits: 3, grade: 'B+' },
      { code: 'ENG 102', title: 'English Comp II', credits: 3, grade: 'A' },
    ],
  },
  {
    term: 'Spring 2023', status: 'completed', gpa: 3.80, credits: 15,
    courses: [
      { code: 'CSC 340', title: 'Operating Systems', credits: 3, grade: 'A-' },
      { code: 'CSC 350', title: 'Database Systems', credits: 3, grade: 'A' },
      { code: 'CSC 315', title: 'Computer Architecture', credits: 3, grade: 'B+' },
      { code: 'MTH 203', title: 'Discrete Mathematics', credits: 3, grade: 'A' },
      { code: 'HUM 201', title: 'Introduction to Ethics', credits: 3, grade: 'A' },
    ],
  },
  {
    term: 'Spring 2025', status: 'in-progress', gpa: null, credits: 15,
    courses: [
      { code: 'CSC 490', title: 'Senior Design II', credits: 3, grade: '-' },
      { code: 'CSC 460', title: 'Machine Learning', credits: 3, grade: '-' },
      { code: 'CSC 445', title: 'Computer Networks', credits: 3, grade: '-' },
      { code: 'MTH 302', title: 'Numerical Analysis', credits: 3, grade: '-' },
      { code: 'ENG 204', title: 'Technical Writing', credits: 3, grade: '-' },
    ],
  },
];

const GraduationTimeline: React.FC = () => {
  const [expanded, setExpanded] = useState<string | null>('Spring 2025');

  return (
    <div className="space-y-8 animate-fade-in">
      {/* ─── Header Banner ─── */}
      <div className="relative overflow-hidden rounded-3xl border border-white/[0.06] p-8">
        <div className="absolute inset-0 bg-gradient-to-br from-red-500/[0.08] via-red-600/[0.04] to-rose-500/[0.08]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_80%_20%,rgba(220,38,38,0.1),transparent)]" />
        <div className="absolute top-0 right-0 w-72 h-72 morph-blob bg-red-500/[0.06] blur-[140px] -translate-y-1/2 translate-x-1/3" />
        <div className="absolute bottom-0 left-1/4 w-48 h-48 morph-blob bg-rose-500/[0.05] blur-[120px] translate-y-1/3" style={{ animationDelay: '-5s' }} />
        <div className="relative z-10 flex items-center gap-4">
          <div className="relative">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-red-500 to-rose-500 flex items-center justify-center shadow-[0_0_30px_rgba(220,38,38,0.2)] relative z-10">
              <GraduationCap className="w-7 h-7 text-white" />
            </div>
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-red-500 to-rose-500 blur-lg opacity-30" />
          </div>
          <div>
            <h1 className="text-2xl font-bold font-display text-slate-100">
              <span className="glitch-text">Graduation Timeline</span>
            </h1>
            <p className="text-sm text-slate-400">
              Expected graduation:{' '}
              <span className="gradient-text font-semibold">Spring 2025</span> •
              76% Complete
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ─── Timeline (2 cols) ─── */}
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-lg font-semibold font-display text-slate-100">
            Semester Timeline
          </h2>
          <div className="relative">
            {/* Connecting line */}
            <div className="absolute left-[22px] top-4 bottom-4 w-px bg-gradient-to-b from-red-500/25 via-rose-500/20 to-transparent" />

            <div className="space-y-3">
              {semesters.map((sem) => (
                <div key={sem.term} className="relative pl-14">
                  {/* Dot */}
                  <div
                    className={`absolute left-3.5 top-5 w-3.5 h-3.5 rounded-full border-2 z-10 ${
                      sem.status === 'completed'
                        ? 'bg-emerald-400 border-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.4)]'
                        : 'bg-amber-400 border-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.4)] animate-pulse'
                    }`}
                  />

                  <GlassCard
                    hover
                    className={`p-5 cursor-pointer ${
                      sem.status === 'in-progress' ? 'border-amber-500/[0.12]' : ''
                    }`}
                    onClick={() => setExpanded(expanded === sem.term ? null : sem.term)}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {sem.status === 'completed' ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Clock className="w-4 h-4 text-amber-400" />
                        )}
                        <div>
                          <h3 className="text-sm font-semibold text-slate-200">
                            {sem.term}
                          </h3>
                          <p className="text-xs text-slate-500">
                            {sem.courses.length} courses • {sem.credits} credits
                            {sem.gpa ? ` • GPA: ${sem.gpa}` : ''}
                          </p>
                        </div>
                      </div>
                      {expanded === sem.term ? (
                        <ChevronUp className="w-4 h-4 text-slate-500" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-600" />
                      )}
                    </div>

                    {expanded === sem.term && (
                      <div className="mt-4 space-y-1.5 pt-4 border-t border-white/[0.04]">
                        {sem.courses.map((c) => (
                          <div
                            key={c.code}
                            className="flex items-center justify-between px-3 py-2 rounded-lg bg-white/[0.015]"
                          >
                            <div className="flex items-center gap-3">
                              <span className="text-[10px] font-medium text-red-400 w-16">
                                {c.code}
                              </span>
                              <span className="text-sm text-slate-300">{c.title}</span>
                            </div>
                            <div className="flex items-center gap-4">
                              <span className="text-xs text-slate-600">{c.credits} cr</span>
                              <span
                                className={`text-sm font-semibold w-8 text-right ${
                                  c.grade.startsWith('A')
                                    ? 'text-emerald-400'
                                    : c.grade.startsWith('B')
                                    ? 'text-red-400'
                                    : 'text-slate-600'
                                }`}
                              >
                                {c.grade}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </GlassCard>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ─── Sidebar ─── */}
        <div className="space-y-5">
          <GlassCard className="p-6">
            <h3 className="text-sm font-semibold font-display text-slate-100 mb-5">
              Degree Progress
            </h3>
            <div className="flex justify-center">
              <ProgressRing
                progress={76}
                size={120}
                strokeWidth={8}
                gradientFrom="#ef4444"
                gradientTo="#f43f5e"
                label="Overall"
                detail="96/127 Credits"
              />
            </div>
          </GlassCard>

          <GlassCard className="p-6">
            <h3 className="text-sm font-semibold font-display text-slate-100 mb-4">
              Quick Stats
            </h3>
            <div className="space-y-2.5">
              {[
                { label: 'Total Credits Required', value: '127' },
                { label: 'Credits Completed', value: '96' },
                { label: 'Credits In Progress', value: '15' },
                { label: 'Credits Remaining', value: '16' },
                { label: 'On Track', value: 'Yes', color: 'text-emerald-400' },
              ].map((s) => (
                <div
                  key={s.label}
                  className="flex justify-between items-center py-2 border-b border-white/[0.03] last:border-0"
                >
                  <span className="text-xs text-slate-500">{s.label}</span>
                  <span className={`text-sm font-medium ${s.color || 'text-slate-200'}`}>
                    {s.value}
                  </span>
                </div>
              ))}
            </div>
          </GlassCard>

          <GlassCard className="p-6">
            <h3 className="text-sm font-semibold font-display text-slate-100 mb-4 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              Graduation Prediction
            </h3>
            <div className="space-y-2.5">
              {[
                { label: 'Expected Graduation', value: 'Spring 2025' },
                { label: 'Years Enrolled', value: '3.5' },
                { label: 'Future Terms Needed', value: '1' },
              ].map((s) => (
                <div
                  key={s.label}
                  className="flex justify-between items-center py-2 border-b border-white/[0.03] last:border-0"
                >
                  <span className="text-xs text-slate-500">{s.label}</span>
                  <span className="text-sm font-medium text-slate-200">{s.value}</span>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
};

export default GraduationTimeline;

import React from 'react';
import { GitBranch } from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';

const courses = [
  { code: 'CSC 101', title: 'Intro to CS', year: 1, status: 'completed' },
  { code: 'MTH 101', title: 'Calculus I', year: 1, status: 'completed' },
  { code: 'PHY 101', title: 'Physics I', year: 1, status: 'completed' },
  { code: 'ENG 101', title: 'English Comp I', year: 1, status: 'completed' },
  { code: 'CSC 220', title: 'Data Structures', year: 2, status: 'completed', prereq: 'CSC 101' },
  { code: 'CSC 230', title: 'Digital Logic', year: 2, status: 'completed' },
  { code: 'MTH 102', title: 'Calculus II', year: 2, status: 'completed', prereq: 'MTH 101' },
  { code: 'CSC 310', title: 'Algorithms', year: 2, status: 'completed', prereq: 'CSC 220' },
  { code: 'CSC 340', title: 'Operating Systems', year: 3, status: 'completed', prereq: 'CSC 220' },
  { code: 'CSC 350', title: 'Database Systems', year: 3, status: 'completed', prereq: 'CSC 220' },
  { code: 'CSC 315', title: 'Computer Arch', year: 3, status: 'completed', prereq: 'CSC 230' },
  { code: 'CSC 460', title: 'Machine Learning', year: 4, status: 'in-progress', prereq: 'CSC 310' },
  { code: 'CSC 445', title: 'Computer Networks', year: 4, status: 'in-progress', prereq: 'CSC 340' },
  { code: 'CSC 490', title: 'Senior Design II', year: 4, status: 'in-progress' },
  { code: 'CSC 470', title: 'Cloud Computing', year: 4, status: 'pending', prereq: 'CSC 340' },
];

const yearThemes = [
  { gradient: 'from-cyan-400/[0.08] to-blue-500/[0.08]', border: 'border-cyan-500/[0.12]', text: 'text-cyan-400', label: 'Year 1' },
  { gradient: 'from-violet-400/[0.08] to-purple-500/[0.08]', border: 'border-violet-500/[0.12]', text: 'text-violet-400', label: 'Year 2' },
  { gradient: 'from-emerald-400/[0.08] to-teal-500/[0.08]', border: 'border-emerald-500/[0.12]', text: 'text-emerald-400', label: 'Year 3' },
  { gradient: 'from-amber-400/[0.08] to-orange-500/[0.08]', border: 'border-amber-500/[0.12]', text: 'text-amber-400', label: 'Year 4' },
];

const CourseFlow: React.FC = () => {
  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold font-display text-slate-100 flex items-center gap-3">
          <GitBranch className="w-6 h-6 text-cyan-400" />
          Course Flow Diagram
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Visualize your academic path and prerequisites
        </p>
      </div>

      {/* Year Columns */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((year, yi) => (
          <div key={year} className="space-y-2.5">
            <div
              className={`text-center py-2 rounded-xl bg-gradient-to-r ${yearThemes[yi].gradient} border ${yearThemes[yi].border}`}
            >
              <span className={`text-[10px] font-semibold uppercase tracking-wider ${yearThemes[yi].text}`}>
                {yearThemes[yi].label}
              </span>
            </div>
            {courses
              .filter((c) => c.year === year)
              .map((course) => (
                <GlassCard
                  key={course.code}
                  hover
                  className={`p-4 relative ${
                    course.status === 'completed'
                      ? 'border-emerald-500/[0.06]'
                      : course.status === 'in-progress'
                      ? 'border-amber-500/[0.08]'
                      : ''
                  }`}
                >
                  <div
                    className={`absolute top-3 right-3 w-2 h-2 rounded-full ${
                      course.status === 'completed'
                        ? 'bg-emerald-400'
                        : course.status === 'in-progress'
                        ? 'bg-amber-400 animate-pulse'
                        : 'bg-slate-600'
                    }`}
                  />
                  <h3 className={`text-xs font-bold ${yearThemes[yi].text}`}>
                    {course.code}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">{course.title}</p>
                  {course.prereq && (
                    <p className="text-[9px] text-slate-600 mt-2 flex items-center gap-1">
                      <span className="text-slate-700">&larr;</span> {course.prereq}
                    </p>
                  )}
                </GlassCard>
              ))}
          </div>
        ))}
      </div>

      {/* Legend */}
      <GlassCard className="p-4">
        <div className="flex items-center justify-center gap-6">
          {[
            { color: 'bg-emerald-400', label: 'Completed' },
            { color: 'bg-amber-400', label: 'In Progress' },
            { color: 'bg-slate-600', label: 'Pending' },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${item.color}`} />
              <span className="text-xs text-slate-500">{item.label}</span>
            </div>
          ))}
        </div>
      </GlassCard>
    </div>
  );
};

export default CourseFlow;

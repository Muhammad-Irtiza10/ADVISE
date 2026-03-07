import React from 'react';
import {
  CalendarCheck,
  Clock,
  Star,
  AlertCircle,
  Download,
} from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';

const schedules = [
  {
    id: 1,
    name: 'Schedule A — Morning Focus',
    score: 92,
    courses: [
      { code: 'CSC 490', section: '01', time: 'MWF 10:00–10:50', instructor: 'Dr. Smith' },
      { code: 'CSC 460', section: '01', time: 'TTh 11:00–12:15', instructor: 'Dr. Ahmed' },
      { code: 'CSC 445', section: '01', time: 'MWF 09:00–09:50', instructor: 'Dr. Chen' },
      { code: 'MTH 302', section: '01', time: 'MWF 11:00–11:50', instructor: 'Dr. Patel' },
      { code: 'ENG 204', section: '01', time: 'TTh 08:00–09:15', instructor: 'Prof. Brown' },
    ],
  },
  {
    id: 2,
    name: 'Schedule B — Balanced',
    score: 85,
    courses: [
      { code: 'CSC 490', section: '01', time: 'MWF 10:00–10:50', instructor: 'Dr. Smith' },
      { code: 'CSC 460', section: '01', time: 'TTh 11:00–12:15', instructor: 'Dr. Ahmed' },
      { code: 'CSC 445', section: '02', time: 'TTh 14:00–15:15', instructor: 'Dr. Ali' },
      { code: 'MTH 302', section: '01', time: 'MWF 11:00–11:50', instructor: 'Dr. Patel' },
      { code: 'ENG 204', section: '01', time: 'TTh 08:00–09:15', instructor: 'Prof. Brown' },
    ],
  },
  {
    id: 3,
    name: 'Schedule C — Afternoon',
    score: 78,
    courses: [
      { code: 'CSC 490', section: '01', time: 'MWF 10:00–10:50', instructor: 'Dr. Smith' },
      { code: 'CSC 460', section: '01', time: 'TTh 11:00–12:15', instructor: 'Dr. Ahmed' },
      { code: 'CSC 445', section: '02', time: 'TTh 14:00–15:15', instructor: 'Dr. Ali' },
      { code: 'MTH 302', section: '01', time: 'MWF 11:00–11:50', instructor: 'Dr. Patel' },
      { code: 'ENG 204', section: '01', time: 'TTh 08:00–09:15', instructor: 'Prof. Brown' },
    ],
  },
];

const ScheduleResults: React.FC = () => {
  const scoreColor = (s: number) => {
    if (s >= 90) return 'text-emerald-400';
    if (s >= 80) return 'text-red-400';
    return 'text-amber-400';
  };

  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold font-display text-slate-100 flex items-center gap-3">
          <CalendarCheck className="w-6 h-6 text-red-400" />
          <span className="glitch-text">Schedule Builder Results</span>
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          AI-generated schedule recommendations based on your preferences
        </p>
      </div>

      {/* Explanation */}
      <GlassCard className="p-4 border-red-500/[0.06]">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <p className="text-xs text-slate-400">
            Schedules are ranked by compatibility score, accounting for time preferences,
            instructor ratings, and conflict avoidance.
          </p>
        </div>
      </GlassCard>

      {/* Schedules */}
      <div className="space-y-5">
        {schedules.map((sched, si) => (
          <GlassCard
            key={sched.id}
            hover
            className={`p-6 animate-slide-up opacity-0 ${si === 0 ? 'gradient-border-animated !rounded-2xl' : ''}`}
            style={{ animationDelay: `${si * 100}ms`, animationFillMode: 'forwards' }}
          >
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-400/[0.08] to-red-500/[0.08] flex items-center justify-center">
                  <CalendarCheck className="w-5 h-5 text-red-400" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                    {sched.name}
                    {si === 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400 text-[9px] font-medium border border-emerald-500/15">
                        Best Match
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-slate-500 flex items-center gap-1.5">
                    <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                    Score:{' '}
                    <span className={`font-semibold ${scoreColor(sched.score)}`}>
                      {sched.score}/100
                    </span>
                  </p>
                </div>
              </div>
              <button className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-500/10 text-red-400 text-[11px] font-medium hover:bg-red-500/15 transition-colors">
                <Download className="w-3 h-3" />
                Export
              </button>
            </div>

            <div className="space-y-1">
              {sched.courses.map((c) => (
                <div
                  key={c.code + c.section}
                  className="grid grid-cols-12 gap-3 items-center px-3 py-2.5 rounded-lg bg-white/[0.015]"
                >
                  <span className="col-span-2 text-sm font-medium text-red-400">{c.code}</span>
                  <span className="col-span-1 text-xs text-slate-500 text-center">{c.section}</span>
                  <span className="col-span-4 text-sm text-slate-300">{c.instructor}</span>
                  <span className="col-span-5 text-xs text-slate-500 font-mono flex items-center gap-1.5">
                    <Clock className="w-3 h-3 text-slate-700" />
                    {c.time}
                  </span>
                </div>
              ))}
            </div>
          </GlassCard>
        ))}
      </div>
    </div>
  );
};

export default ScheduleResults;

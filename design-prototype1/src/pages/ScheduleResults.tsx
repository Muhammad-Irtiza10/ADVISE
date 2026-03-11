import React from 'react';
import { Calendar, Clock, MapPin } from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';

const schedules = [
  {
    id: 1,
    label: 'Schedule A',
    score: 95,
    courses: [
      { code: 'CSC 470', section: '01', title: 'Cloud Computing', days: 'MW', time: '10:00–11:15', room: 'B204' },
      { code: 'CSC 480', section: '01', title: 'Cybersecurity', days: 'MW', time: '08:30–09:45', room: 'B302' },
      { code: 'MTH 301', section: '01', title: 'Linear Algebra', days: 'TTh', time: '11:00–12:15', room: 'A107' },
      { code: 'HUM 301', section: '01', title: 'Ethics in Technology', days: 'TTh', time: '14:00–15:15', room: 'C201' },
    ],
  },
  {
    id: 2,
    label: 'Schedule B',
    score: 88,
    courses: [
      { code: 'CSC 470', section: '02', title: 'Cloud Computing', days: 'TTh', time: '14:00–15:15', room: 'B204' },
      { code: 'CSC 480', section: '01', title: 'Cybersecurity', days: 'MW', time: '08:30–09:45', room: 'B302' },
      { code: 'MTH 301', section: '01', title: 'Linear Algebra', days: 'TTh', time: '11:00–12:15', room: 'A107' },
      { code: 'HUM 301', section: '01', title: 'Ethics in Technology', days: 'MW', time: '13:00–14:15', room: 'C201' },
    ],
  },
  {
    id: 3,
    label: 'Schedule C',
    score: 82,
    courses: [
      { code: 'CSC 430', section: '01', title: 'Software Engineering', days: 'MW', time: '13:00–14:15', room: 'B105' },
      { code: 'CSC 480', section: '01', title: 'Cybersecurity', days: 'MW', time: '08:30–09:45', room: 'B302' },
      { code: 'ENG 204', section: '01', title: 'Technical Writing', days: 'STu', time: '13:00–14:15', room: 'A210' },
      { code: 'PHY 201', section: '01', title: 'Modern Physics', days: 'MW', time: '15:30–16:45', room: 'A301' },
    ],
  },
];

const ScheduleResults: React.FC = () => {
  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold font-display text-slate-100 flex items-center gap-3">
          <Calendar className="w-6 h-6 text-cyan-400" />
          My Schedules
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Generated schedule options based on your preferences
        </p>
      </div>

      <div className="space-y-5">
        {schedules.map((sched) => (
          <GlassCard key={sched.id} className="p-6">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400/[0.08] to-blue-500/[0.08] flex items-center justify-center">
                  <Calendar className="w-5 h-5 text-cyan-400" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-200">{sched.label}</h3>
                  <p className="text-xs text-slate-500">{sched.courses.length} courses</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-slate-600 uppercase tracking-wider">Score</span>
                <span
                  className={`text-xl font-bold ${
                    sched.score >= 90 ? 'text-emerald-400' : sched.score >= 85 ? 'text-cyan-400' : 'text-amber-400'
                  }`}
                >
                  {sched.score}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {sched.courses.map((c) => (
                <div
                  key={c.code + c.section}
                  className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.015] border border-white/[0.03]"
                >
                  <div>
                    <span className="text-[10px] font-medium text-cyan-400">{c.code}</span>
                    <p className="text-sm text-slate-300">{c.title}</p>
                    <div className="flex items-center gap-3 mt-1.5">
                      <span className="text-[10px] text-slate-500 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {c.days} {c.time}
                      </span>
                      <span className="text-[10px] text-slate-500 flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {c.room}
                      </span>
                    </div>
                  </div>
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

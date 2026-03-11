import React, { useState } from 'react';
import { BookOpen, Search, Plus, Bell, BellRing } from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';

const mockCourses = [
  { code: 'CSC 470', section: '01', title: 'Cloud Computing', seats: 5, cap: 30, instructor: 'Dr. Ahmed', days: 'MW', time: '10:00–11:15' },
  { code: 'CSC 470', section: '02', title: 'Cloud Computing', seats: 0, cap: 30, instructor: 'Dr. Omar', days: 'TTh', time: '14:00–15:15' },
  { code: 'CSC 480', section: '01', title: 'Cybersecurity', seats: 12, cap: 30, instructor: 'Dr. Sarah', days: 'MW', time: '08:30–09:45' },
  { code: 'MTH 301', section: '01', title: 'Linear Algebra', seats: 3, cap: 35, instructor: 'Dr. Fatima', days: 'TTh', time: '11:00–12:15' },
  { code: 'CSC 430', section: '01', title: 'Software Engineering', seats: 18, cap: 35, instructor: 'Dr. Ali', days: 'MW', time: '13:00–14:15' },
  { code: 'CSC 440', section: '01', title: 'Compiler Design', seats: 0, cap: 25, instructor: 'Dr. Reem', days: 'TTh', time: '10:00–11:15' },
  { code: 'ENG 204', section: '01', title: 'Technical Writing', seats: 8, cap: 25, instructor: 'Prof. James', days: 'STu', time: '13:00–14:15' },
  { code: 'PHY 201', section: '01', title: 'Modern Physics', seats: 20, cap: 30, instructor: 'Dr. Khan', days: 'MW', time: '15:30–16:45' },
];

const SeatAvailability: React.FC = () => {
  const [search, setSearch] = useState('');
  const [showFull, setShowFull] = useState(true);
  const [watching, setWatching] = useState<Set<string>>(new Set());

  const filtered = mockCourses.filter((c) => {
    const match =
      c.code.toLowerCase().includes(search.toLowerCase()) ||
      c.title.toLowerCase().includes(search.toLowerCase()) ||
      c.instructor.toLowerCase().includes(search.toLowerCase());
    return match && (showFull || c.seats > 0);
  });

  const toggleWatch = (key: string) =>
    setWatching((prev) => {
      const n = new Set(prev);
      n.has(key) ? n.delete(key) : n.add(key);
      return n;
    });

  const seatBadge = (seats: number, cap: number) => {
    if (seats === 0) return 'bg-rose-500/10 text-rose-400 border-rose-500/15';
    if (seats / cap <= 0.2) return 'bg-amber-500/10 text-amber-400 border-amber-500/15';
    return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/15';
  };

  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold font-display text-slate-100 flex items-center gap-3">
          <BookOpen className="w-6 h-6 text-cyan-400" />
          Seat Availability
        </h1>
        <p className="text-sm text-slate-500 mt-1">Browse courses and build your schedule</p>
      </div>

      {/* Controls */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by code, title, or instructor..."
            className="w-full pl-11 pr-4 py-3 bg-slate-900/40 backdrop-blur-xl border border-white/[0.06] rounded-xl text-sm text-slate-200 placeholder:text-slate-600 outline-none focus:border-cyan-500/20 transition-colors"
          />
        </div>
        <label className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-white/[0.02] border border-white/[0.04] cursor-pointer select-none">
          <div
            className={`w-8 h-4 rounded-full relative transition-colors cursor-pointer ${showFull ? 'bg-cyan-500' : 'bg-slate-700'}`}
            onClick={() => setShowFull(!showFull)}
          >
            <div
              className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-transform ${showFull ? 'translate-x-4' : 'translate-x-0.5'}`}
            />
          </div>
          <span className="text-xs text-slate-500">Show full sections</span>
        </label>
      </div>

      {/* Table */}
      <GlassCard className="overflow-hidden">
        <div className="px-5 py-3 border-b border-white/[0.04]">
          <span className="text-[10px] text-slate-600">
            Showing {filtered.length} of {mockCourses.length} courses
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/[0.04]">
                {['Code', 'Sec', 'Title', 'Seats', 'Instructor', 'Schedule', 'Action', 'Watch'].map(
                  (h) => (
                    <th
                      key={h}
                      className={`text-[10px] font-medium text-slate-600 uppercase tracking-wider px-5 py-3 ${
                        ['Sec', 'Seats', 'Action', 'Watch'].includes(h) ? 'text-center' : 'text-left'
                      }`}
                    >
                      {h}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.03]">
              {filtered.map((c) => {
                const key = `${c.code}-${c.section}`;
                return (
                  <tr key={key} className="hover:bg-white/[0.015] transition-colors">
                    <td className="px-5 py-3 text-sm font-medium text-cyan-400">{c.code}</td>
                    <td className="px-5 py-3 text-sm text-slate-400 text-center">{c.section}</td>
                    <td className="px-5 py-3 text-sm text-slate-300">{c.title}</td>
                    <td className="px-5 py-3 text-center">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-medium border ${seatBadge(c.seats, c.cap)}`}
                      >
                        {c.seats}/{c.cap}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-sm text-slate-400">{c.instructor}</td>
                    <td className="px-5 py-3 text-xs text-slate-500">
                      {c.days} {c.time}
                    </td>
                    <td className="px-5 py-3 text-center">
                      {c.seats > 0 ? (
                        <button className="px-2.5 py-1 rounded-lg bg-cyan-500/10 text-cyan-400 text-[10px] font-medium hover:bg-cyan-500/15 transition-colors">
                          <Plus className="w-3 h-3 inline mr-0.5" />
                          Add
                        </button>
                      ) : (
                        <span className="text-[10px] text-slate-700">Full</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-center">
                      <button
                        onClick={() => toggleWatch(key)}
                        className={`p-1.5 rounded-lg transition-colors ${
                          watching.has(key)
                            ? 'text-amber-400 bg-amber-500/10'
                            : 'text-slate-700 hover:text-slate-500'
                        }`}
                      >
                        {watching.has(key) ? (
                          <BellRing className="w-3.5 h-3.5" />
                        ) : (
                          <Bell className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
};

export default SeatAvailability;

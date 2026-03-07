import React, { useState } from 'react';
import {
  Armchair,
  Search,
  Plus,
  AlertCircle,
  CheckCircle2,
  Filter,
  RefreshCw,
} from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';

const mockSections = [
  { code: 'CSC 490', section: '01', title: 'Senior Design Project II', seats: 30, enrolled: 28, waitlist: 0, instructor: 'Dr. Smith', time: 'MWF 10:00–10:50' },
  { code: 'CSC 460', section: '01', title: 'Machine Learning', seats: 35, enrolled: 35, waitlist: 3, instructor: 'Dr. Ahmed', time: 'TTh 11:00–12:15' },
  { code: 'CSC 445', section: '01', title: 'Computer Networks', seats: 30, enrolled: 22, waitlist: 0, instructor: 'Dr. Chen', time: 'MWF 09:00–09:50' },
  { code: 'CSC 445', section: '02', title: 'Computer Networks', seats: 30, enrolled: 18, waitlist: 0, instructor: 'Dr. Ali', time: 'TTh 14:00–15:15' },
  { code: 'CSC 470', section: '01', title: 'Cloud Computing', seats: 25, enrolled: 25, waitlist: 5, instructor: 'Dr. Park', time: 'MWF 13:00–13:50' },
  { code: 'CSC 480', section: '01', title: 'Cybersecurity', seats: 25, enrolled: 15, waitlist: 0, instructor: 'Dr. Hassan', time: 'TTh 09:30–10:45' },
  { code: 'MTH 302', section: '01', title: 'Numerical Analysis', seats: 40, enrolled: 32, waitlist: 0, instructor: 'Dr. Patel', time: 'MWF 11:00–11:50' },
  { code: 'ENG 204', section: '01', title: 'Technical Writing', seats: 30, enrolled: 27, waitlist: 0, instructor: 'Prof. Brown', time: 'TTh 08:00–09:15' },
];

const SeatAvailability: React.FC = () => {
  const [search, setSearch] = useState('');
  const [showAvailableOnly, setShowAvailableOnly] = useState(false);

  const filtered = mockSections.filter((s) => {
    const matchSearch =
      s.code.toLowerCase().includes(search.toLowerCase()) ||
      s.title.toLowerCase().includes(search.toLowerCase()) ||
      s.instructor.toLowerCase().includes(search.toLowerCase());
    const matchAvailable = !showAvailableOnly || s.enrolled < s.seats;
    return matchSearch && matchAvailable;
  });

  const seatPercent = (s: typeof mockSections[0]) => Math.round((s.enrolled / s.seats) * 100);
  const seatColor = (pct: number) => {
    if (pct >= 100) return 'text-rose-400';
    if (pct >= 85) return 'text-red-400';
    if (pct >= 60) return 'text-amber-400';
    return 'text-emerald-400';
  };

  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold font-display text-slate-100 flex items-center gap-3">
          <Armchair className="w-6 h-6 text-red-400" />
          <span className="glitch-text">Seat Availability</span>
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Check real-time enrollment numbers and open seats
        </p>
      </div>

      {/* Search / Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600 group-focus-within:text-red-400 transition-colors" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search courses, sections, or instructors..."
            className="w-full pl-11 pr-4 py-3 bg-slate-900/40 backdrop-blur-xl border border-white/[0.06] rounded-xl text-sm text-slate-200 placeholder:text-slate-600 outline-none focus:border-red-500/20 focus:shadow-[0_0_20px_rgba(220,38,38,0.06)] transition-all"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowAvailableOnly(!showAvailableOnly)}
            className={`flex items-center gap-1.5 px-4 py-3 rounded-xl text-xs font-medium transition-all ${
              showAvailableOnly
                ? 'bg-red-500/10 text-red-400 border border-red-500/15'
                : 'bg-white/[0.02] text-slate-500 border border-white/[0.04] hover:text-slate-400'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            Available Only
          </button>
          <button className="flex items-center gap-1.5 px-4 py-3 rounded-xl text-xs text-slate-600 bg-white/[0.02] border border-white/[0.04] hover:text-slate-400 transition-colors">
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Table */}
      <GlassCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/[0.06] bg-white/[0.01]">
                {['Course', 'Section', 'Instructor', 'Schedule', 'Seats', 'Status', ''].map(
                  (h) => (
                    <th
                      key={h}
                      className={`text-[10px] font-semibold text-slate-500 uppercase tracking-wider px-5 py-4 ${
                        h === 'Seats' || h === 'Status' || !h ? 'text-center' : 'text-left'
                      }`}
                    >
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.03]">
              {filtered.map((s, i) => (
                <tr
                  key={`${s.code}-${s.section}`}
                  className="hover:bg-white/[0.02] transition-all animate-slide-up opacity-0"
                  style={{ animationDelay: `${i * 40}ms`, animationFillMode: 'forwards' }}
                >
                  <td className="px-5 py-3.5">
                    <span className="text-sm font-medium text-red-400">{s.code}</span>
                    <span className="block text-xs text-slate-500">{s.title}</span>
                  </td>
                  <td className="px-5 py-3.5 text-sm text-slate-400">{s.section}</td>
                  <td className="px-5 py-3.5 text-sm text-slate-400">{s.instructor}</td>
                  <td className="px-5 py-3.5 text-xs text-slate-500 font-mono">{s.time}</td>
                  <td className="px-5 py-3.5 text-center">
                    <span className={`text-sm font-bold ${seatColor(seatPercent(s))}`}>
                      {s.enrolled}/{s.seats}
                    </span>
                    <div className="w-16 h-1 bg-white/[0.04] rounded-full mx-auto mt-1.5 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          seatPercent(s) >= 100
                            ? 'bg-rose-500'
                            : seatPercent(s) >= 85
                            ? 'bg-red-500'
                            : seatPercent(s) >= 60
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.min(seatPercent(s), 100)}%` }}
                      />
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-center">
                    {s.enrolled >= s.seats ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-rose-400 bg-rose-500/10 px-2 py-1 rounded-full border border-rose-500/10">
                        <AlertCircle className="w-3 h-3" />
                        {s.waitlist > 0 ? `WL: ${s.waitlist}` : 'Full'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-400 bg-emerald-500/10 px-2 py-1 rounded-full border border-emerald-500/10">
                        <CheckCircle2 className="w-3 h-3" />
                        Open
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-center">
                    {s.enrolled < s.seats ? (
                      <button className="px-3 py-1.5 rounded-lg bg-red-500/10 text-red-400 text-[10px] font-medium hover:bg-red-500/20 transition-colors">
                        <Plus className="w-3 h-3 inline-block mr-1" />
                        Add
                      </button>
                    ) : (
                      <button className="px-3 py-1.5 rounded-lg bg-amber-500/10 text-amber-400 text-[10px] font-medium hover:bg-amber-500/20 transition-colors">
                        Waitlist
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between px-5 py-3 border-t border-white/[0.04] bg-white/[0.01]">
          <span className="text-[11px] text-slate-600">
            {filtered.length} section{filtered.length !== 1 ? 's' : ''} shown
          </span>
          <span className="text-[11px] text-slate-600">
            Last refreshed: just now
          </span>
        </div>
      </GlassCard>
    </div>
  );
};

export default SeatAvailability;

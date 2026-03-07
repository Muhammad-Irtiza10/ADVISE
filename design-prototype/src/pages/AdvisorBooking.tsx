import React, { useState } from 'react';
import {
  UserCheck,
  Calendar,
  MapPin,
  MessageSquare,
  ChevronRight,
  CheckCircle2,
  Clock,
  Video,
} from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';

const advisors = [
  { id: 1, name: 'Dr. Sarah Smith', dept: 'Computer Science', availability: 'Mon–Wed' },
  { id: 2, name: 'Dr. Ahmed Ali', dept: 'Computer Science', availability: 'Tue–Thu' },
];

const timeSlots = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '14:00', '14:30', '15:00', '15:30'];

const pastAppointments = [
  { date: 'Jan 15, 2025', advisor: 'Dr. Sarah Smith', topic: 'Course Plan Review', status: 'completed' },
  { date: 'Dec 10, 2024', advisor: 'Dr. Ahmed Ali', topic: 'Graduation Requirements', status: 'completed' },
  { date: 'Nov 5, 2024', advisor: 'Dr. Sarah Smith', topic: 'Internship Discussion', status: 'completed' },
];

const AdvisorBooking: React.FC = () => {
  const [tab, setTab] = useState<'book' | 'history'>('book');
  const [selectedDate, setSelectedDate] = useState<number | null>(null);
  const [selectedTime, setSelectedTime] = useState('');
  const [selectedAdvisor, setSelectedAdvisor] = useState(1);
  const [locationType, setLocationType] = useState<'in-person' | 'online'>('in-person');

  // Mock dates for next 14 days
  const dates = Array.from({ length: 14 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i + 1);
    return {
      day: d.getDate(),
      name: d.toLocaleDateString('en-US', { weekday: 'short' }),
      month: d.toLocaleDateString('en-US', { month: 'short' }),
      available: ![0, 6].includes(d.getDay()),
    };
  });

  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold font-display text-slate-100 flex items-center gap-3">
          <UserCheck className="w-6 h-6 text-red-400" />
          <span className="glitch-text">Advisor Booking</span>
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Schedule a meeting with your academic advisor
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-white/[0.02] p-1 rounded-xl border border-white/[0.04] w-fit">
        {(['book', 'history'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-5 py-2.5 rounded-lg text-xs font-medium transition-all ${
              tab === t
                ? 'bg-red-500/10 text-red-400 border border-red-500/15'
                : 'text-slate-500 hover:text-slate-400'
            }`}
          >
            {t === 'book' ? 'Book Appointment' : 'History'}
          </button>
        ))}
      </div>

      {tab === 'book' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left — Calendar & Time */}
          <div className="lg:col-span-2 space-y-5">
            {/* Select Advisor */}
            <GlassCard className="p-5">
              <h3 className="text-sm font-semibold text-slate-200 mb-4 flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-red-400" />
                Select Advisor
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {advisors.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => setSelectedAdvisor(a.id)}
                    className={`p-4 rounded-xl border text-left transition-all ${
                      selectedAdvisor === a.id
                        ? 'bg-red-500/[0.06] border-red-500/15 shadow-[0_0_15px_rgba(220,38,38,0.06)]'
                        : 'bg-white/[0.01] border-white/[0.04] hover:border-white/[0.08]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-500 to-rose-500 flex items-center justify-center text-xs font-bold text-white shrink-0">
                        {a.name.split(' ').slice(1).map((n) => n[0]).join('')}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-200">{a.name}</p>
                        <p className="text-xs text-slate-500">{a.dept} • {a.availability}</p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </GlassCard>

            {/* Select Date */}
            <GlassCard className="p-5">
              <h3 className="text-sm font-semibold text-slate-200 mb-4 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-red-400" />
                Select Date
              </h3>
              <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hidden">
                {dates.map((d, i) => (
                  <button
                    key={i}
                    disabled={!d.available}
                    onClick={() => setSelectedDate(i)}
                    className={`flex flex-col items-center min-w-[52px] py-3 px-2 rounded-xl text-center transition-all ${
                      selectedDate === i
                        ? 'bg-red-500 shadow-[0_0_20px_rgba(220,38,38,0.25)] text-white'
                        : d.available
                        ? 'bg-white/[0.02] border border-white/[0.04] text-slate-400 hover:border-white/[0.08]'
                        : 'bg-white/[0.01] text-slate-700 cursor-not-allowed'
                    }`}
                  >
                    <span className="text-[10px] font-medium uppercase">{d.name}</span>
                    <span className="text-lg font-bold mt-0.5">{d.day}</span>
                    <span className="text-[9px]">{d.month}</span>
                  </button>
                ))}
              </div>
            </GlassCard>

            {/* Select Time */}
            {selectedDate !== null && (
              <GlassCard className="p-5 animate-slide-up">
                <h3 className="text-sm font-semibold text-slate-200 mb-4 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-red-400" />
                  Select Time
                </h3>
                <div className="grid grid-cols-5 gap-2">
                  {timeSlots.map((t) => (
                    <button
                      key={t}
                      onClick={() => setSelectedTime(t)}
                      className={`py-2.5 rounded-lg text-xs font-medium transition-all ${
                        selectedTime === t
                          ? 'bg-red-500/10 text-red-400 border border-red-500/15'
                          : 'bg-white/[0.02] text-slate-500 border border-white/[0.04] hover:text-slate-400 hover:border-white/[0.08]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </GlassCard>
            )}
          </div>

          {/* Right — Summary */}
          <div className="space-y-5">
            <GlassCard className="p-5">
              <h3 className="text-sm font-semibold text-slate-200 mb-4">Meeting Type</h3>
              <div className="flex gap-2">
                {(['in-person', 'online'] as const).map((type) => (
                  <button
                    key={type}
                    onClick={() => setLocationType(type)}
                    className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-medium transition-all ${
                      locationType === type
                        ? 'bg-red-500/10 text-red-400 border border-red-500/15'
                        : 'bg-white/[0.02] text-slate-500 border border-white/[0.04]'
                    }`}
                  >
                    {type === 'in-person' ? <MapPin className="w-3 h-3" /> : <Video className="w-3 h-3" />}
                    {type === 'in-person' ? 'In-Person' : 'Online'}
                  </button>
                ))}
              </div>
            </GlassCard>

            <GlassCard className="p-5">
              <h3 className="text-sm font-semibold text-slate-200 mb-4">Notes (Optional)</h3>
              <textarea
                placeholder="Topics you'd like to discuss..."
                rows={4}
                className="w-full bg-slate-800/40 border border-white/[0.06] rounded-xl px-4 py-3 text-sm text-slate-200 placeholder:text-slate-600 outline-none focus:border-red-500/20 resize-none transition-colors"
              />
            </GlassCard>

            <button
              disabled={selectedDate === null || !selectedTime}
              className={`w-full py-3 rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
                selectedDate !== null && selectedTime
                  ? 'bg-gradient-to-r from-red-500 to-red-600 text-white hover:shadow-[0_0_25px_rgba(220,38,38,0.25)] cursor-pointer'
                  : 'bg-white/[0.04] text-slate-600 cursor-not-allowed'
              }`}
            >
              Book Appointment
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        /* History Tab */
        <GlassCard className="overflow-hidden">
          <div className="divide-y divide-white/[0.03]">
            {pastAppointments.map((appt, i) => (
              <div
                key={i}
                className="flex items-center justify-between px-5 py-4 hover:bg-white/[0.02] transition-colors animate-slide-up opacity-0"
                style={{ animationDelay: `${i * 60}ms`, animationFillMode: 'forwards' }}
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-400/[0.08] to-red-500/[0.08] flex items-center justify-center">
                    <MessageSquare className="w-4 h-4 text-red-400" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-slate-200">{appt.topic}</p>
                    <p className="text-xs text-slate-500">
                      {appt.advisor} • {appt.date}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/10">
                  <CheckCircle2 className="w-3 h-3" />
                  Completed
                </span>
              </div>
            ))}
          </div>
        </GlassCard>
      )}
    </div>
  );
};

export default AdvisorBooking;

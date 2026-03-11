import React, { useState } from 'react';
import {
  CalendarCheck,
  Calendar,
  Clock,
  MapPin,
  Video,
} from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';

const tabs = ['Book Appointment', 'My Appointments', 'Calendar View', 'My Schedule', 'Past & Feedback'];

const timeSlots = ['08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '13:00', '13:30', '14:00', '14:30'];

const appointments = [
  {
    id: 1, advisor: 'Dr. Ahmad Khan', date: 'Mon, Jan 20, 2025', time: '10:00 AM',
    duration: '30 min', location: 'In-Person', status: 'Confirmed', reason: 'Course registration guidance',
  },
  {
    id: 2, advisor: 'Dr. Ahmad Khan', date: 'Thu, Jan 30, 2025', time: '02:00 PM',
    duration: '15 min', location: 'Online (Teams)', status: 'Pending', reason: 'Graduation requirements review',
  },
];

const AdvisorBooking: React.FC = () => {
  const [activeTab, setActiveTab] = useState(0);
  const [selectedDate, setSelectedDate] = useState<number | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);

  // Simple weekend detection for demo (6,7,13,14,20,21,27,28)
  const isWeekend = (d: number) => [6, 7, 13, 14, 20, 21, 27, 28].includes(d);

  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold font-display text-slate-100 flex items-center gap-3">
          <CalendarCheck className="w-6 h-6 text-cyan-400" />
          Advisor Booking
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Book and manage appointments with your assigned advisor
        </p>
      </div>

      {/* Advisor Banner */}
      <GlassCard className="p-5 border-emerald-500/[0.08] bg-emerald-500/[0.02]">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-lg font-bold text-white shrink-0">
            AK
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-200">Dr. Ahmad Khan</p>
            <p className="text-xs text-slate-500">
              Your assigned academic advisor • CSE Department
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/15 shrink-0">
            Available
          </span>
        </div>
      </GlassCard>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-slate-900/40 backdrop-blur-xl border border-white/[0.04] rounded-xl overflow-x-auto">
        {tabs.map((tab, i) => (
          <button
            key={tab}
            onClick={() => setActiveTab(i)}
            className={`flex-1 min-w-max px-4 py-2.5 rounded-lg text-[11px] font-medium transition-all whitespace-nowrap ${
              activeTab === i
                ? 'bg-cyan-500/10 text-cyan-400 shadow-[0_0_10px_rgba(6,182,212,0.06)]'
                : 'text-slate-500 hover:text-slate-400'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* ── Book Appointment ── */}
      {activeTab === 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Date */}
          <GlassCard className="p-6">
            <h3 className="text-sm font-semibold text-slate-100 mb-4">Select a Date</h3>
            <div className="grid grid-cols-7 gap-1.5 text-center">
              {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
                <span key={d} className="text-[10px] text-slate-600 py-1">
                  {d}
                </span>
              ))}
              {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                <button
                  key={day}
                  disabled={isWeekend(day)}
                  onClick={() => { setSelectedDate(day); setSelectedSlot(null); }}
                  className={`py-2 rounded-lg text-xs font-medium transition-all ${
                    selectedDate === day
                      ? 'bg-cyan-500 text-white shadow-[0_0_12px_rgba(6,182,212,0.25)]'
                      : isWeekend(day)
                      ? 'text-slate-800 cursor-not-allowed'
                      : 'text-slate-400 hover:bg-white/[0.04]'
                  }`}
                >
                  {day}
                </button>
              ))}
            </div>
          </GlassCard>

          {/* Time Slots */}
          <GlassCard className="p-6">
            <h3 className="text-sm font-semibold text-slate-100 mb-4">
              Available Time Slots
            </h3>
            {selectedDate ? (
              <>
                <div className="grid grid-cols-3 gap-2">
                  {timeSlots.map((slot) => (
                    <button
                      key={slot}
                      onClick={() => setSelectedSlot(slot)}
                      className={`py-2.5 rounded-xl text-xs font-medium transition-all ${
                        selectedSlot === slot
                          ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/15'
                          : 'bg-white/[0.02] text-slate-400 border border-white/[0.04] hover:border-cyan-500/10 hover:text-slate-300'
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>

                {selectedSlot && (
                  <div className="mt-5 space-y-4 pt-5 border-t border-white/[0.04]">
                    <div>
                      <label className="text-[10px] text-slate-600 uppercase tracking-wider">
                        Location
                      </label>
                      <div className="flex gap-2 mt-2">
                        <button className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/15 text-[11px] font-medium">
                          <MapPin className="w-3.5 h-3.5" /> In-Person
                        </button>
                        <button className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.02] text-slate-400 border border-white/[0.04] text-[11px] font-medium hover:text-slate-300">
                          <Video className="w-3.5 h-3.5" /> Online
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-600 uppercase tracking-wider">
                        Reason
                      </label>
                      <textarea
                        rows={3}
                        placeholder="Briefly describe the purpose of your visit..."
                        className="mt-2 w-full px-4 py-3 bg-slate-800/40 border border-white/[0.06] rounded-xl text-sm text-slate-200 placeholder:text-slate-600 outline-none focus:border-cyan-500/20 resize-none transition-colors"
                      />
                    </div>
                    <button className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-semibold text-sm hover:shadow-[0_0_20px_rgba(6,182,212,0.2)] transition-all">
                      Book Appointment
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="h-48 flex items-center justify-center text-sm text-slate-700">
                Select a date to see available slots
              </div>
            )}
          </GlassCard>
        </div>
      )}

      {/* ── My Appointments ── */}
      {activeTab === 1 && (
        <div className="space-y-3">
          {appointments.map((apt) => (
            <GlassCard key={apt.id} hover className="p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400/[0.08] to-blue-500/[0.08] flex items-center justify-center shrink-0">
                    <Calendar className="w-5 h-5 text-cyan-400" />
                  </div>
                  <div>
                    <h3 className="text-sm font-medium text-slate-200">{apt.advisor}</h3>
                    <div className="flex items-center gap-2.5 mt-1 flex-wrap">
                      <span className="text-xs text-slate-500 flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> {apt.date}
                      </span>
                      <span className="text-xs text-slate-500 flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {apt.time} ({apt.duration})
                      </span>
                      <span className="text-xs text-slate-500 flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {apt.location}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{apt.reason}</p>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-medium shrink-0 ${
                    apt.status === 'Confirmed'
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/15'
                      : 'bg-amber-500/10 text-amber-400 border border-amber-500/15'
                  }`}
                >
                  {apt.status}
                </span>
              </div>
            </GlassCard>
          ))}
        </div>
      )}

      {/* ── Placeholder tabs ── */}
      {activeTab >= 2 && (
        <GlassCard className="p-14 text-center">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-400/[0.08] to-blue-500/[0.08] flex items-center justify-center mx-auto mb-4">
            <Calendar className="w-7 h-7 text-cyan-400" />
          </div>
          <h3 className="text-lg font-semibold text-slate-200 mb-2">{tabs[activeTab]}</h3>
          <p className="text-sm text-slate-500">
            This view will be available in the full production version.
          </p>
        </GlassCard>
      )}
    </div>
  );
};

export default AdvisorBooking;

import React from 'react';
import {
  Users,
  Video,
  Calendar,
  BookOpen,
  MessageCircle,
  Star,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';

const tutors = [
  { name: 'Sarah Johnson', subject: 'Mathematics', rating: 4.9, sessions: 120, bio: 'PhD in Applied Mathematics with 5 years of tutoring experience.' },
  { name: 'Ahmed Al-Rashid', subject: 'Computer Science', rating: 4.8, sessions: 95, bio: 'Software engineer specializing in algorithms and data structures.' },
  { name: 'Emily Chen', subject: 'Physics', rating: 4.7, sessions: 80, bio: 'Research assistant with expertise in classical and quantum mechanics.' },
  { name: 'Omar Hassan', subject: 'Engineering', rating: 4.9, sessions: 110, bio: 'Professional engineer with extensive industry and academic experience.' },
];

const features = [
  { icon: Video, title: 'Online & In-Person', desc: 'Choose your preferred session format' },
  { icon: Calendar, title: 'Flexible Scheduling', desc: 'Book sessions that fit your timetable' },
  { icon: BookOpen, title: 'All Subjects', desc: 'Coverage across all university courses' },
  { icon: MessageCircle, title: '24/7 Support', desc: 'Get help whenever you need it' },
];

const TutorServices: React.FC = () => {
  return (
    <div className="space-y-8 animate-fade-in">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl border border-white/[0.06] p-8 md:p-10">
        <div className="absolute inset-0 bg-gradient-to-br from-violet-500/[0.08] via-purple-500/[0.04] to-cyan-500/[0.08]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_80%_20%,rgba(139,92,246,0.1),transparent)]" />
        <div className="absolute top-0 right-0 w-80 h-80 morph-blob bg-violet-500/[0.06] blur-[140px] -translate-y-1/2 translate-x-1/3" />
        <div className="absolute bottom-0 left-0 w-56 h-56 morph-blob bg-cyan-500/[0.05] blur-[120px] translate-y-1/3 -translate-x-1/4" style={{ animationDelay: '-5s' }} />

        {/* Grid overlay */}
        <div className="absolute inset-0 opacity-[0.02]" style={{
          backgroundImage: 'linear-gradient(rgba(139,92,246,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(139,92,246,0.5) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
          maskImage: 'radial-gradient(ellipse 80% 80% at 50% 50%, black 30%, transparent)',
          WebkitMaskImage: 'radial-gradient(ellipse 80% 80% at 50% 50%, black 30%, transparent)',
        }} />

        <div className="relative z-10 max-w-xl">
          <h1 className="text-3xl font-bold font-display text-slate-100 mb-3">
            Boost Your Academic{' '}
            <span className="gradient-text">Performance</span>
          </h1>
          <p className="text-sm text-slate-400 mb-6 leading-relaxed">
            Get personalized academic support from qualified tutors across all subjects.
          </p>
          <div className="flex gap-3">
            <button className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 text-white text-sm font-medium hover:shadow-[0_0_25px_rgba(6,182,212,0.25)] transition-all flex items-center gap-2 group relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.1] to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
              <span className="relative z-10">Book a Session</span>
              <ExternalLink className="w-3.5 h-3.5 relative z-10" />
            </button>
            <button className="px-5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-slate-300 text-sm font-medium hover:bg-white/[0.06] hover:border-white/[0.12] transition-all">
              Browse Tutors
            </button>
          </div>
        </div>
      </div>

      {/* Stats – Enhanced */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { icon: Users, label: 'Active Tutors', value: '24', from: '#22d3ee', to: '#3b82f6' },
          { icon: CheckCircle2, label: 'Sessions Done', value: '1,200+', from: '#8b5cf6', to: '#a855f7' },
          { icon: Star, label: 'Avg Rating', value: '4.8', from: '#f59e0b', to: '#f97316' },
          { icon: BookOpen, label: 'Subjects', value: '30+', from: '#10b981', to: '#14b8a6' },
        ].map((stat, i) => (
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

      {/* Features – Enhanced */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {features.map((f, i) => (
          <GlassCard key={f.title} hover spotlight className="p-5 text-center animate-slide-up opacity-0" style={{ animationDelay: `${100 + i * 60}ms`, animationFillMode: 'forwards' }}>
            <div className="relative z-10">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cyan-400/[0.1] to-blue-500/[0.1] flex items-center justify-center mx-auto mb-3 group-hover:shadow-[0_0_15px_rgba(6,182,212,0.1)] transition-shadow">
                <f.icon className="w-5 h-5 text-cyan-400" />
              </div>
              <h3 className="text-sm font-semibold text-slate-200 mb-1">{f.title}</h3>
              <p className="text-xs text-slate-500 leading-relaxed">{f.desc}</p>
            </div>
          </GlassCard>
        ))}
      </div>

      {/* Featured Tutors */}
      <div>
        <h2 className="text-lg font-semibold font-display text-slate-100 mb-4 flex items-center gap-2">
          <span className="w-1 h-5 rounded-full bg-gradient-to-b from-violet-400 to-purple-500" />
          Featured Tutors
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tutors.map((tutor, i) => (
            <GlassCard key={tutor.name} hover spotlight className="p-5 animate-slide-up opacity-0" style={{ animationDelay: `${200 + i * 80}ms`, animationFillMode: 'forwards' }}>
              <div className="relative z-10 flex items-start gap-4">
                <div className="relative">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-400 to-purple-500 flex items-center justify-center text-sm font-bold text-white shrink-0">
                    {tutor.name.split(' ').map((n) => n[0]).join('')}
                  </div>
                  <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-400 rounded-full border-2 border-slate-900" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-slate-200">{tutor.name}</h3>
                  <p className="text-xs text-cyan-400">{tutor.subject}</p>
                  <p className="text-xs text-slate-500 mt-2 line-clamp-2">{tutor.bio}</p>
                  <div className="flex items-center gap-3 mt-2.5">
                    <div className="flex items-center gap-1">
                      <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                      <span className="text-xs font-medium text-slate-300">{tutor.rating}</span>
                    </div>
                    <span className="text-[8px] text-slate-700">•</span>
                    <span className="text-xs text-slate-500">{tutor.sessions} sessions</span>
                  </div>
                </div>
              </div>
            </GlassCard>
          ))}
        </div>
      </div>

      {/* CTA */}
      <div className="gradient-border-animated rounded-3xl">
        <GlassCard className="p-8 md:p-10 text-center !rounded-3xl relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_60%_at_50%_50%,rgba(6,182,212,0.04),transparent)]" />
          <div className="relative z-10">
            <h3 className="text-xl font-bold font-display text-slate-100 mb-2">
              Ready to Excel in Your Studies?
            </h3>
            <p className="text-sm text-slate-400 mb-6 max-w-md mx-auto">
              Book your personalized tutoring session today and see your grades improve
            </p>
            <button className="px-8 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-semibold text-sm hover:shadow-[0_0_35px_rgba(6,182,212,0.3)] transition-all relative overflow-hidden group">
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.1] to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
              <span className="relative z-10">Schedule Your Session</span>
            </button>
          </div>
        </GlassCard>
      </div>
    </div>
  );
};

export default TutorServices;

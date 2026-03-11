import React from 'react';
import {
  Bot,
  BookOpen,
  Calendar,
  Clock,
  HelpCircle,
  MessageCircle,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';

const suggestions = [
  { icon: BookOpen, title: 'Course Prerequisites', question: 'What are the prerequisites for CSC 460?', color: 'from-cyan-400/10 to-blue-500/10 text-cyan-400' },
  { icon: Calendar, title: 'Schedule Planning', question: 'What courses should I take next semester?', color: 'from-violet-400/10 to-purple-500/10 text-violet-400' },
  { icon: Clock, title: 'Deadlines', question: 'When is the last day to add/drop courses?', color: 'from-emerald-400/10 to-teal-500/10 text-emerald-400' },
  { icon: HelpCircle, title: 'Academic Policies', question: 'How does the grade appeal process work?', color: 'from-amber-400/10 to-orange-500/10 text-amber-400' },
];

const capabilities = [
  'Course prerequisites and corequisites',
  'Schedule planning and optimization',
  'Waitlist information and availability',
  'Graduation planning and requirements',
  'Degree requirements and progress',
  'Academic policies and procedures',
];

const AIAssistant: React.FC = () => {
  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold font-display text-slate-100 flex items-center gap-3">
          <Bot className="w-6 h-6 text-cyan-400" />
          AI Assistant
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Get instant answers to your academic questions
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chat Embed Area */}
        <div className="lg:col-span-2">
          <GlassCard className="overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.04] flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center shadow-[0_0_15px_rgba(6,182,212,0.15)]">
                <Bot className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-100">
                  ADVISE Assistant
                </h3>
                <div className="flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-[10px] text-slate-500">
                    Powered by Microsoft Copilot
                  </span>
                </div>
              </div>
            </div>
            <div className="h-[500px] flex items-center justify-center bg-[#040810]/60">
              <div className="text-center p-8">
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-cyan-400/[0.08] to-blue-500/[0.08] flex items-center justify-center mx-auto mb-5 animate-float">
                  <Sparkles className="w-9 h-9 text-cyan-400" />
                </div>
                <h3 className="text-lg font-semibold text-slate-200 mb-2">
                  AI Assistant Ready
                </h3>
                <p className="text-sm text-slate-500 max-w-sm">
                  In the production version, Microsoft Copilot Studio will be
                  embedded here to answer your academic questions.
                </p>
              </div>
            </div>
          </GlassCard>
        </div>

        {/* Sidebar */}
        <div className="space-y-5">
          <GlassCard className="p-6">
            <h3 className="text-sm font-semibold font-display text-slate-100 mb-4 flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-cyan-400" />
              Suggested Questions
            </h3>
            <div className="space-y-2.5">
              {suggestions.map((s) => (
                <button
                  key={s.title}
                  className="w-full text-left p-3 rounded-xl bg-white/[0.015] border border-white/[0.04] hover:border-cyan-500/15 transition-all group"
                >
                  <div className="flex items-center gap-2.5 mb-1">
                    <div
                      className={`w-7 h-7 rounded-lg bg-gradient-to-br ${s.color} flex items-center justify-center shrink-0`}
                    >
                      <s.icon className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-xs font-medium text-slate-300">
                      {s.title}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-600 pl-[38px] group-hover:text-slate-500 transition-colors">
                    {s.question}
                  </p>
                </button>
              ))}
            </div>
          </GlassCard>

          <GlassCard className="p-6">
            <h3 className="text-sm font-semibold font-display text-slate-100 mb-4 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-violet-400" />
              What I Can Help With
            </h3>
            <div className="space-y-2">
              {capabilities.map((cap) => (
                <div key={cap} className="flex items-center gap-2 text-xs text-slate-400">
                  <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                  {cap}
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
};

export default AIAssistant;

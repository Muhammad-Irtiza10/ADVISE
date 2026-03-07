import React, { useState } from 'react';
import {
  Sparkles,
  Send,
  Bot,
  MessageCircle,
  Zap,
  BookOpen,
  GraduationCap,
  Calendar,
  User,
} from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';

interface Message {
  role: 'user' | 'bot';
  text: string;
}

const suggestions = [
  { icon: BookOpen, label: 'What courses should I take next semester?', gradient: 'from-red-400/10 to-red-500/10', text: 'text-red-400' },
  { icon: GraduationCap, label: 'How many credits do I need to graduate?', gradient: 'from-rose-400/10 to-rose-500/10', text: 'text-rose-400' },
  { icon: Calendar, label: 'Build me an optimal schedule', gradient: 'from-amber-400/10 to-amber-500/10', text: 'text-amber-400' },
  { icon: Zap, label: 'Predict my GPA for next term', gradient: 'from-emerald-400/10 to-emerald-500/10', text: 'text-emerald-400' },
];

const AIAssistant: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');

  const sendMessage = (text?: string) => {
    const content = text || input.trim();
    if (!content) return;
    setMessages((prev) => [
      ...prev,
      { role: 'user', text: content },
      {
        role: 'bot',
        text: "Thanks for your question! I'm currently in prototype mode, but in the full version I'll be able to analyze your transcript, recommend courses, build schedules, predict GPAs, and much more.",
      },
    ]);
    setInput('');
  };

  return (
    <div className="h-[calc(100vh-7rem)] flex flex-col animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-3 mb-5">
        <div className="relative">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-500 to-red-600 flex items-center justify-center shadow-[0_0_25px_rgba(220,38,38,0.2)] relative z-10">
            <Bot className="w-5 h-5 text-white breathing-glow" />
          </div>
          <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-red-500 to-red-600 blur-lg opacity-30" />
        </div>
        <div>
          <h1 className="text-lg font-bold font-display text-slate-100 flex items-center gap-2">
            <span className="glitch-text">AI Academic Assistant</span>
            <span className="px-2 py-0.5 rounded-md bg-red-500/10 text-red-400 text-[9px] font-medium border border-red-500/15">
              Beta
            </span>
          </h1>
          <p className="text-xs text-slate-500">
            Powered by AI — ask about courses, schedules, GPA, and more
          </p>
        </div>
      </div>

      {/* Chat Area */}
      <GlassCard className="flex-1 flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto p-5 space-y-4 scrollbar-hidden">
          {messages.length === 0 ? (
            /* Empty State */
            <div className="h-full flex flex-col items-center justify-center">
              <div className="relative mb-6">
                <div className="w-20 h-20 rounded-3xl bg-[#040205] border border-white/[0.04] flex items-center justify-center">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-red-400/[0.08] to-red-500/[0.08] flex items-center justify-center">
                    <Sparkles className="w-7 h-7 text-red-400" />
                  </div>
                </div>
                <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-400 border-2 border-slate-900 flex items-center justify-center">
                  <Zap className="w-2.5 h-2.5 text-slate-900" />
                </div>
              </div>
              <h3 className="text-base font-semibold text-slate-200 mb-1">
                How can I help you today?
              </h3>
              <p className="text-xs text-slate-500 mb-6">Ask me anything about your academic journey</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-lg">
                {suggestions.map((s) => (
                  <button
                    key={s.label}
                    onClick={() => sendMessage(s.label)}
                    className={`flex items-center gap-3 p-3.5 rounded-xl bg-gradient-to-r ${s.gradient} border border-white/[0.04] hover:border-red-500/15 text-left transition-all group`}
                  >
                    <s.icon className={`w-4 h-4 ${s.text} shrink-0`} />
                    <span className="text-xs text-slate-300 group-hover:text-slate-200 transition-colors">
                      {s.label}
                    </span>
                  </button>
                ))}
              </div>

              <div className="mt-8 flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-rose-400" />
                <span className="text-[10px] text-slate-600">
                  What I Can Help With: Course Planning, GPA Prediction, Schedule Building,
                  Graduation Tracking
                </span>
              </div>
            </div>
          ) : (
            /* Messages */
            messages.map((msg, i) => (
              <div
                key={i}
                className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : ''} animate-slide-up`}
              >
                {msg.role === 'bot' && (
                  <div className="w-8 h-8 rounded-lg bg-red-400/10 flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4 text-red-400" />
                  </div>
                )}
                <div
                  className={`max-w-[75%] px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-r from-red-500 to-red-600 text-white rounded-br-md'
                      : 'bg-white/[0.03] border border-white/[0.06] text-slate-300 rounded-bl-md'
                  }`}
                >
                  {msg.text}
                </div>
                {msg.role === 'user' && (
                  <div className="w-8 h-8 rounded-lg bg-rose-400/10 flex items-center justify-center shrink-0">
                    <User className="w-4 h-4 text-rose-400" />
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Input */}
        <div className="p-4 border-t border-white/[0.04]">
          <div className="flex gap-2">
            <div className="flex-1 relative">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                placeholder="Ask me anything about your academics..."
                className="w-full px-4 py-3 bg-slate-900/40 border border-white/[0.06] rounded-xl text-sm text-slate-200 placeholder:text-slate-600 outline-none focus:border-red-500/20 focus:shadow-[0_0_20px_rgba(220,38,38,0.06)] transition-all"
              />
              <MessageCircle className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-red-400 opacity-50" />
            </div>
            <button
              onClick={() => sendMessage()}
              disabled={!input.trim()}
              className={`px-4 rounded-xl transition-all flex items-center justify-center ${
                input.trim()
                  ? 'bg-gradient-to-r from-red-500 to-red-600 text-white hover:shadow-[0_0_20px_rgba(220,38,38,0.25)] cursor-pointer'
                  : 'bg-white/[0.04] text-slate-600 cursor-not-allowed'
              }`}
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </GlassCard>
    </div>
  );
};

export default AIAssistant;

import React, { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send, Bot, User } from 'lucide-react';

interface Message {
  role: 'user' | 'bot';
  text: string;
}

const quickQuestions = [
  'What are my remaining courses?',
  'When is the registration deadline?',
  'How to improve my GPA?',
  'Who is my academic advisor?',
];

const Chatbot: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { role: 'bot', text: "Hello! I'm your AI academic assistant. How can I help you today?" },
  ]);
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = (text: string) => {
    if (!text.trim()) return;
    setMessages((prev) => [...prev, { role: 'user', text }]);
    setInput('');
    setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          role: 'bot',
          text: "Thanks for your question! This is a design prototype — in the full version, I'll be powered by AI to give you real answers.",
        },
      ]);
    }, 800);
  };

  return (
    <>
      {/* Floating Toggle */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full
                     bg-gradient-to-r from-cyan-500 to-blue-500
                     flex items-center justify-center
                     shadow-[0_0_30px_rgba(6,182,212,0.25)]
                     hover:shadow-[0_0_40px_rgba(6,182,212,0.4)]
                     hover:scale-110 transition-all duration-300"
        >
          <MessageCircle className="w-6 h-6 text-white" />
        </button>
      )}

      {/* Chat Window */}
      {isOpen && (
        <div className="fixed bottom-6 right-6 z-50 w-[380px] h-[580px]
                        bg-[#080d18]/95 backdrop-blur-2xl border border-white/[0.06]
                        rounded-2xl flex flex-col
                        shadow-[0_0_60px_rgba(6,182,212,0.08),0_20px_60px_rgba(0,0,0,0.4)]
                        animate-slide-up">
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.04]">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center shadow-[0_0_15px_rgba(6,182,212,0.2)]">
                <Bot className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-100">AI Assistant</h3>
                <div className="flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-[10px] text-slate-500">Always here to help</span>
                </div>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1.5 rounded-lg text-slate-600 hover:text-slate-300 hover:bg-white/[0.05] transition-all"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
            {messages.map((msg, i) => (
              <div key={i} className={`flex gap-2.5 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    msg.role === 'bot'
                      ? 'bg-cyan-400/10 text-cyan-400'
                      : 'bg-violet-400/10 text-violet-400'
                  }`}
                >
                  {msg.role === 'bot' ? <Bot className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
                </div>
                <div
                  className={`max-w-[78%] px-3.5 py-2.5 text-[13px] leading-relaxed ${
                    msg.role === 'bot'
                      ? 'bg-slate-800/40 text-slate-300 rounded-2xl rounded-tl-md'
                      : 'bg-gradient-to-r from-cyan-500 to-blue-500 text-white rounded-2xl rounded-tr-md'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />

            {/* Quick Questions */}
            {messages.length <= 2 && (
              <div className="space-y-1.5 pt-2">
                <p className="text-[10px] text-slate-600 font-medium uppercase tracking-wider px-1">Quick Questions</p>
                {quickQuestions.map((q) => (
                  <button
                    key={q}
                    onClick={() => sendMessage(q)}
                    className="block w-full text-left text-xs px-3 py-2 rounded-xl
                               bg-white/[0.02] border border-white/[0.04]
                               text-slate-500 hover:text-slate-300 hover:border-cyan-500/15
                               transition-all"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Input */}
          <div className="px-4 py-3 border-t border-white/[0.04]">
            <div className="flex items-center gap-2 bg-slate-800/30 rounded-xl px-3.5 py-2.5 border border-white/[0.04] focus-within:border-cyan-500/20 transition-colors">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendMessage(input)}
                placeholder="Type a message..."
                className="flex-1 bg-transparent text-sm text-slate-200 placeholder:text-slate-600 outline-none"
              />
              <button
                onClick={() => sendMessage(input)}
                disabled={!input.trim()}
                className="p-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-500 text-white
                           hover:opacity-90 transition-opacity disabled:opacity-30"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Chatbot;

import React, { useState } from 'react';
import {
  MessageSquare,
  Send,
  Star,
  ThumbsUp,
  Check,
} from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';

const categories = [
  'General',
  'Course Content',
  'Advising',
  'UI / UX',
  'Technical Issue',
  'Suggestion',
];

const Feedback: React.FC = () => {
  const [category, setCategory] = useState('General');
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = () => {
    if (!message.trim()) return;
    setSubmitted(true);
    setTimeout(() => {
      setSubmitted(false);
      setMessage('');
      setRating(0);
      setCategory('General');
    }, 3000);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold font-display text-slate-100 flex items-center gap-3">
          <MessageSquare className="w-6 h-6 text-red-400" />
          <span className="glitch-text">Feedback</span>
        </h1>
        <p className="text-sm text-slate-500 mt-1">Help us improve your experience</p>
      </div>

      {submitted ? (
        <GlassCard className="p-10 text-center animate-scale-in">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 flex items-center justify-center mx-auto mb-4">
            <Check className="w-8 h-8 text-emerald-400" />
          </div>
          <h3 className="text-lg font-semibold text-slate-100 mb-2">Thank You!</h3>
          <p className="text-sm text-slate-400">
            Your feedback has been submitted successfully. We appreciate your input.
          </p>
        </GlassCard>
      ) : (
        <>
          {/* Category */}
          <GlassCard className="p-6">
            <h3 className="text-sm font-semibold text-slate-200 mb-4">Category</h3>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`px-4 py-2 rounded-xl text-xs font-medium transition-all ${
                    category === cat
                      ? 'bg-red-500/10 text-red-400 border border-red-500/15 shadow-[0_0_10px_rgba(220,38,38,0.06)]'
                      : 'bg-white/[0.02] text-slate-500 border border-white/[0.04] hover:text-slate-400 hover:border-white/[0.08]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </GlassCard>

          {/* Rating */}
          <GlassCard className="p-6">
            <h3 className="text-sm font-semibold text-slate-200 mb-4">
              Overall Rating
            </h3>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  onClick={() => setRating(n)}
                  onMouseEnter={() => setHoverRating(n)}
                  onMouseLeave={() => setHoverRating(0)}
                  className="transition-transform hover:scale-110"
                >
                  <Star
                    className={`w-7 h-7 transition-colors ${
                      n <= (hoverRating || rating)
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-slate-700'
                    }`}
                  />
                </button>
              ))}
              {rating > 0 && (
                <span className="ml-2 text-xs text-slate-500 self-center">
                  {rating}/5
                </span>
              )}
            </div>
          </GlassCard>

          {/* Message */}
          <GlassCard className="p-6">
            <h3 className="text-sm font-semibold text-slate-200 mb-4">Your Feedback</h3>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Share your thoughts, suggestions, or report an issue..."
              rows={5}
              className="w-full bg-slate-800/40 border border-white/[0.06] rounded-xl px-4 py-3 text-sm text-slate-200 placeholder:text-slate-600 outline-none focus:border-red-500/20 focus:shadow-[0_0_20px_rgba(220,38,38,0.06)] resize-none transition-all"
            />
            <div className="flex justify-between items-center mt-4">
              <span className="text-[11px] text-slate-600">
                {message.length}/500
              </span>
              <button
                onClick={handleSubmit}
                disabled={!message.trim()}
                className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  message.trim()
                    ? 'bg-gradient-to-r from-red-500 to-red-600 text-white hover:shadow-[0_0_25px_rgba(220,38,38,0.25)] cursor-pointer'
                    : 'bg-white/[0.04] text-slate-600 cursor-not-allowed'
                }`}
              >
                <Send className="w-4 h-4" />
                Submit Feedback
              </button>
            </div>
          </GlassCard>

          {/* Quick Reactions */}
          <GlassCard className="p-5">
            <h3 className="text-sm font-semibold text-slate-200 mb-3">Quick Reactions</h3>
            <div className="flex gap-3">
              {[
                { emoji: '🎯', label: 'On Target' },
                { emoji: '🚀', label: 'Great Feature' },
                { emoji: '⚡', label: 'Fast' },
                { emoji: '🎨', label: 'Beautiful' },
                { emoji: '👍', label: 'Helpful' },
              ].map((r) => (
                <button
                  key={r.label}
                  className="flex flex-col items-center gap-1.5 px-4 py-3 rounded-xl bg-white/[0.02] border border-white/[0.04] hover:bg-white/[0.04] hover:border-white/[0.08] transition-all group"
                >
                  <span className="text-xl group-hover:scale-125 transition-transform">
                    {r.emoji}
                  </span>
                  <span className="text-[9px] text-slate-600 group-hover:text-slate-400 transition-colors">
                    {r.label}
                  </span>
                </button>
              ))}
            </div>
          </GlassCard>
        </>
      )}
    </div>
  );
};

export default Feedback;

import React, { useState } from 'react';
import { Star, Send, CheckCircle2 } from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';

const categories = ['Chatbot', 'Advising', 'Tutoring', 'General'];

const Feedback: React.FC = () => {
  const [category, setCategory] = useState('');
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 3000);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8 animate-fade-in">
      {/* Header */}
      <div className="text-center">
        <h1 className="text-3xl font-bold font-display gradient-text mb-2">
          ADVISE Feedback
        </h1>
        <p className="text-sm text-slate-500">Help us improve your experience</p>
      </div>

      {/* Success Banner */}
      {submitted && (
        <GlassCard className="p-4 border-emerald-500/15 bg-emerald-500/[0.03]">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            <p className="text-sm text-emerald-400">
              Thank you! Your feedback has been submitted.
            </p>
          </div>
        </GlassCard>
      )}

      {/* Form */}
      <GlassCard className="p-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Email */}
          <div>
            <label className="block text-[10px] font-medium text-slate-500 mb-2 uppercase tracking-[0.15em]">
              Email
            </label>
            <input
              type="email"
              value="john.doe@aurak.ac.ae"
              readOnly
              className="w-full px-4 py-3 bg-slate-800/25 border border-white/[0.04] rounded-xl text-sm text-slate-500 outline-none"
            />
          </div>

          {/* Category */}
          <div>
            <label className="block text-[10px] font-medium text-slate-500 mb-2 uppercase tracking-[0.15em]">
              Category
            </label>
            <div className="grid grid-cols-4 gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-4 py-2.5 rounded-xl text-[11px] font-medium transition-all ${
                    category === cat
                      ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/15 shadow-[0_0_15px_rgba(6,182,212,0.06)]'
                      : 'bg-white/[0.02] text-slate-500 border border-white/[0.04] hover:text-slate-400'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Star Rating */}
          <div>
            <label className="block text-[10px] font-medium text-slate-500 mb-3 uppercase tracking-[0.15em]">
              Rating
            </label>
            <div className="flex items-center gap-2 justify-center">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                  className="p-1 transition-transform hover:scale-110"
                >
                  <Star
                    className={`w-8 h-8 transition-colors ${
                      (hoverRating || rating) >= star
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-slate-700'
                    }`}
                  />
                </button>
              ))}
            </div>
            {rating > 0 && (
              <p className="text-center text-[10px] text-slate-500 mt-2">
                {['', 'Poor', 'Fair', 'Good', 'Very Good', 'Excellent'][rating]}
              </p>
            )}
          </div>

          {/* Text */}
          <div>
            <label className="block text-[10px] font-medium text-slate-500 mb-2 uppercase tracking-[0.15em]">
              Your Feedback
            </label>
            <textarea
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              rows={4}
              placeholder="Tell us what you think..."
              className="w-full px-4 py-3 bg-slate-800/40 border border-white/[0.06] rounded-xl text-sm text-slate-200 placeholder:text-slate-600 outline-none focus:border-cyan-500/20 resize-none transition-colors"
            />
          </div>

          {/* Submit */}
          <button
            type="submit"
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500
                       text-white font-semibold text-sm
                       hover:shadow-[0_0_30px_rgba(6,182,212,0.2)]
                       active:scale-[0.98] transition-all duration-300
                       flex items-center justify-center gap-2"
          >
            <Send className="w-4 h-4" />
            Submit Feedback
          </button>
        </form>
      </GlassCard>
    </div>
  );
};

export default Feedback;

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  Mail,
  Lock,
  ArrowRight,
  Eye,
  EyeOff,
  Sparkles,
  Users,
  Bot,
  BookOpen,
  Shield,
  Zap,
} from 'lucide-react';
import AnimatedBackground from '../components/ui/AnimatedBackground';

const features = [
  {
    icon: Sparkles,
    title: 'Smart Course Planning',
    desc: 'AI-powered recommendations for your academic path',
    gradient: 'from-cyan-400/15 to-blue-500/15',
    iconColor: 'text-cyan-400',
  },
  {
    icon: Users,
    title: 'Tutor Connect',
    desc: 'Find qualified tutors for any subject',
    gradient: 'from-violet-400/15 to-purple-500/15',
    iconColor: 'text-violet-400',
  },
  {
    icon: Bot,
    title: 'AI Academic Assistant',
    desc: '24/7 answers to your academic questions',
    gradient: 'from-emerald-400/15 to-teal-500/15',
    iconColor: 'text-emerald-400',
  },
  {
    icon: Shield,
    title: 'Graduation Tracking',
    desc: 'Real-time progress toward your degree completion',
    gradient: 'from-amber-400/15 to-orange-500/15',
    iconColor: 'text-amber-400',
  },
];

const stats = [
  { value: '2,500+', label: 'Students' },
  { value: '98%', label: 'Satisfaction' },
  { value: '150+', label: 'Courses' },
];

const Login: React.FC = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setTimeout(() => navigate('/dashboard'), 1000);
  };

  return (
    <div className="min-h-screen flex relative">
      <AnimatedBackground />

      {/* ─── Left Panel – Branding ─── */}
      <div className="hidden lg:flex lg:w-[55%] relative flex-col justify-center px-16 xl:px-24">
        {/* Animated mesh gradient backdrop */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute morph-blob w-[600px] h-[500px] -top-[10%] -left-[10%] bg-gradient-to-br from-cyan-500/[0.07] via-blue-500/[0.05] to-transparent blur-[160px]"
               style={{ animationDelay: '0s' }} />
          <div className="absolute morph-blob w-[500px] h-[400px] bottom-[5%] right-[5%] bg-gradient-to-tl from-violet-500/[0.07] via-purple-500/[0.04] to-transparent blur-[140px]"
               style={{ animationDelay: '-7s' }} />
          <div className="absolute morph-blob w-[300px] h-[250px] top-[40%] left-[30%] bg-gradient-to-br from-emerald-500/[0.05] to-transparent blur-[120px]"
               style={{ animationDelay: '-12s' }} />
        </div>

        {/* Floating geometric shapes */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {/* Orbiting ring */}
          <div className="absolute top-[15%] right-[10%] w-20 h-20 border border-cyan-500/[0.1] rounded-full animate-spin-slow" />
          <div className="absolute top-[18%] right-[12%] w-14 h-14 border border-violet-500/[0.08] rounded-full" style={{ animation: 'spin 25s linear infinite reverse' }} />

          {/* Floating dots */}
          <div className="absolute top-[25%] right-[25%] w-2 h-2 rounded-full bg-cyan-400/30 animate-float" />
          <div className="absolute top-[60%] right-[15%] w-1.5 h-1.5 rounded-full bg-violet-400/25 animate-float" style={{ animationDelay: '-3s' }} />
          <div className="absolute top-[75%] left-[15%] w-2 h-2 rounded-full bg-emerald-400/20 animate-float" style={{ animationDelay: '-6s' }} />

          {/* Gradient line accent */}
          <div className="absolute top-0 right-0 w-[1px] h-full bg-gradient-to-b from-transparent via-cyan-500/[0.1] to-transparent" />
        </div>

        <div className="relative z-10">
          {/* Logo */}
          <div className="flex items-center gap-4 mb-16">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center shadow-[0_0_50px_rgba(6,182,212,0.35)] relative">
              <GraduationCap className="w-8 h-8 text-white relative z-10" />
              <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-500 blur-xl opacity-40" />
            </div>
            <div>
              <h1 className="text-3xl font-bold font-display gradient-text">ADVISE</h1>
              <p className="text-[10px] text-slate-500 tracking-[0.25em] uppercase mt-0.5">
                Academic Portal
              </p>
            </div>
          </div>

          {/* Tagline */}
          <h2 className="text-4xl xl:text-5xl font-bold font-display text-slate-100 leading-[1.15] mb-5">
            Your Academic
            <br />
            <span className="gradient-text">Success Partner</span>
          </h2>
          <p className="text-base text-slate-400 mb-10 max-w-md leading-relaxed">
            Navigate your academic journey with intelligent tools, personalised
            insights, and expert guidance — all in one place.
          </p>

          {/* Stats bar */}
          <div className="flex items-center gap-8 mb-12 py-5 px-6 rounded-2xl bg-white/[0.02] border border-white/[0.04] backdrop-blur-sm">
            {stats.map((s, i) => (
              <React.Fragment key={s.label}>
                {i > 0 && <div className="w-[1px] h-8 bg-white/[0.06]" />}
                <div className="text-center">
                  <p className="text-xl font-bold text-slate-100">{s.value}</p>
                  <p className="text-[10px] text-slate-500 uppercase tracking-wider mt-0.5">{s.label}</p>
                </div>
              </React.Fragment>
            ))}
          </div>

          {/* Feature pills */}
          <div className="grid grid-cols-2 gap-3">
            {features.map((f, i) => (
              <div
                key={f.title}
                className="flex items-center gap-3 p-4 rounded-2xl
                           bg-white/[0.02] border border-white/[0.05] backdrop-blur-sm
                           hover:border-white/[0.1] hover:bg-white/[0.03]
                           transition-all duration-300 cursor-default
                           animate-slide-up opacity-0 group"
                style={{ animationDelay: `${200 + i * 100}ms`, animationFillMode: 'forwards' }}
              >
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${f.gradient} flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform`}>
                  <f.icon className={`w-4.5 h-4.5 ${f.iconColor}`} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-[13px] font-semibold text-slate-200">{f.title}</h3>
                  <p className="text-[11px] text-slate-500 leading-tight">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ─── Right Panel – Login Form ─── */}
      <div className="w-full lg:w-[45%] flex items-center justify-center px-6 sm:px-12 relative">
        {/* Subtle gradient backdrop for right side */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_50%_50%,rgba(6,182,212,0.03),transparent)]" />

        <div className="w-full max-w-md relative z-10">
          {/* Mobile logo */}
          <div className="flex items-center gap-3 mb-10 lg:hidden">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center shadow-[0_0_25px_rgba(6,182,212,0.3)]">
              <GraduationCap className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-2xl font-bold font-display gradient-text">ADVISE</h1>
          </div>

          {/* Glass card with gradient border */}
          <div className="relative gradient-border-animated rounded-3xl">
            <div className="bg-slate-900/60 backdrop-blur-2xl rounded-3xl p-8 sm:p-10 shadow-[0_0_80px_rgba(0,0,0,0.3)]">
              <div className="flex items-center gap-2 mb-1">
                <Zap className="w-4 h-4 text-cyan-400" />
                <span className="text-[10px] text-cyan-400/70 uppercase tracking-[0.2em] font-medium">Secure Login</span>
              </div>
              <h2 className="text-2xl font-bold font-display text-slate-100 mb-1.5">
                Welcome Back
              </h2>
              <p className="text-sm text-slate-500 mb-8">
                Sign in to continue your academic journey
              </p>

              <form onSubmit={handleLogin} className="space-y-5">
                {/* Email */}
                <div>
                  <label className="block text-[10px] font-medium text-slate-500 mb-2 uppercase tracking-[0.15em]">
                    Email
                  </label>
                  <div className="relative group">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600 group-focus-within:text-cyan-400 transition-colors" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@aurak.ac.ae"
                      className="w-full pl-11 pr-4 py-3.5 bg-slate-800/40 border border-white/[0.06] rounded-xl
                                 text-sm text-slate-200 placeholder:text-slate-600 outline-none
                                 focus:border-cyan-500/30 focus:shadow-[0_0_20px_rgba(6,182,212,0.08)]
                                 focus:bg-slate-800/60
                                 transition-all duration-300"
                    />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <label className="block text-[10px] font-medium text-slate-500 mb-2 uppercase tracking-[0.15em]">
                    Password
                  </label>
                  <div className="relative group">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600 group-focus-within:text-cyan-400 transition-colors" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-11 pr-12 py-3.5 bg-slate-800/40 border border-white/[0.06] rounded-xl
                                 text-sm text-slate-200 placeholder:text-slate-600 outline-none
                                 focus:border-cyan-500/30 focus:shadow-[0_0_20px_rgba(6,182,212,0.08)]
                                 focus:bg-slate-800/60
                                 transition-all duration-300"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-400 transition-colors"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Options row */}
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 cursor-pointer group">
                    <div className="w-4 h-4 rounded border border-white/[0.12] bg-slate-800/40 group-hover:border-cyan-500/30 transition-colors flex items-center justify-center">
                      <div className="w-2 h-2 rounded-sm bg-cyan-400 opacity-0 group-hover:opacity-50 transition-opacity" />
                    </div>
                    <span className="text-xs text-slate-500">Remember me</span>
                  </label>
                  <button
                    type="button"
                    className="text-xs text-cyan-400/80 hover:text-cyan-300 transition-colors animated-underline"
                  >
                    Forgot password?
                  </button>
                </div>

                {/* Submit */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500
                             text-white font-semibold text-sm relative overflow-hidden
                             hover:shadow-[0_0_35px_rgba(6,182,212,0.3)]
                             active:scale-[0.98] transition-all duration-300
                             disabled:opacity-60 flex items-center justify-center gap-2 group"
                >
                  {/* Shimmer overlay */}
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.1] to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <>
                      <span className="relative z-10">Sign In</span>
                      <ArrowRight className="w-4 h-4 relative z-10 group-hover:translate-x-0.5 transition-transform" />
                    </>
                  )}
                </button>
              </form>

              {/* Divider */}
              <div className="flex items-center gap-3 my-6">
                <div className="flex-1 h-[1px] bg-gradient-to-r from-transparent to-white/[0.06]" />
                <span className="text-[10px] text-slate-600 uppercase tracking-wider">or</span>
                <div className="flex-1 h-[1px] bg-gradient-to-l from-transparent to-white/[0.06]" />
              </div>

              <p className="text-center text-xs text-slate-600">
                Don't have an account?{' '}
                <button className="text-cyan-400/80 hover:text-cyan-300 transition-colors font-medium animated-underline">
                  Register here
                </button>
              </p>
            </div>
          </div>

          <p className="text-center text-[10px] text-slate-700 mt-6">
            © 2025 ADVISE Academic Portal. All rights reserved.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;

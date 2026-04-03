import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GraduationCap, BookOpen, Users, MessageCircle, ArrowRight, Eye, EyeOff, Loader2, Sparkles, Shield, Zap, Mail, Lock } from "lucide-react";
import RegisterModal from "@/components/RegisterModal";
import ForgotPasswordModal from "@/components/ForgotPasswordModal";
import { toast } from "sonner";
import AnimatedBackground from "@/components/ui/AnimatedBackground";
import { API_BASE_URL } from "@/lib/api";

const Login = () => {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [platformStats, setPlatformStats] = useState({
    students: '2,500+',
    advisors: '20+',
    courses: '150+',
    programs: '10+',
  });

  useEffect(() => {
    fetch(`${API_BASE_URL}/api/auth/platform-stats/`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data) return;
        setPlatformStats({
          students: data.students >= 1000 ? `${(data.students / 1000).toFixed(1)}k+` : `${data.students}+`,
          advisors: `${data.advisors}+`,
          courses: `${data.courses}+`,
          programs: `${data.programs}+`,
        });
      })
      .catch(() => { /* keep defaults on error */ });
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!email || !password) {
      toast.error("Missing Credentials", {
        description: "Please enter both email and password."
      });
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/login/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: email,
          password: password,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        
        // Store JWT tokens — always use localStorage so all pages can read them.
        // "remember_me" flag controls whether tokens survive a browser close.
        localStorage.setItem('access_token', data.access);
        localStorage.setItem('refresh_token', data.refresh);
        localStorage.setItem('user', JSON.stringify(data.user));
        localStorage.setItem('user_id', data.user.id.toString());
        localStorage.setItem('user_type', data.user.user_type || 'student');
        localStorage.setItem('is_advisor', data.user.is_advisor ? 'true' : 'false');
        localStorage.setItem('remember_me', rememberMe ? 'true' : 'false');
        // Mark the current browser session as live; gets cleared when the tab/browser closes
        sessionStorage.setItem('session_live', '1');
        
        toast.success("Login Successful!", {
          description: `Welcome back, ${data.user.first_name}!`
        });
        
        // Navigate based on user type
        setTimeout(() => {
          if (data.user.user_type === 'manager') {
            navigate("/manager/dashboard");
          } else {
            navigate("/dashboard");
          }
        }, 500);
      } else {
        const error = await response.json();
        
        if (response.status === 401) {
          toast.error("Invalid Credentials", {
            description: "The email or password you entered is incorrect."
          });
        } else if (response.status === 403) {
          toast.error("Email Not Verified", {
            description: error.message || "Please verify your email before logging in."
          });
        } else {
          toast.error("Login Failed", {
            description: error.message || "Unable to log in. Please try again."
          });
        }
      }
    } catch (error) {
      console.error("Login error:", error);
      toast.error("Connection Error", {
        description: "Unable to connect to the server. Please try again."
      });
    } finally {
      setLoading(false);
    }
  };

  const features = [
    { icon: Sparkles, title: "Smart Course Planning", desc: "AI-powered recommendations for your academic path", gradient: "from-cyan-400/15 to-blue-500/15", iconColor: "text-cyan-400" },
    { icon: Users, title: "Tutor Connect", desc: "Find qualified tutors for any subject", gradient: "from-violet-400/15 to-purple-500/15", iconColor: "text-violet-400" },
    { icon: MessageCircle, title: "AI Academic Assistant", desc: "24/7 answers to your academic questions", gradient: "from-emerald-400/15 to-teal-500/15", iconColor: "text-emerald-400" },
    { icon: Shield, title: "Graduation Tracking", desc: "Real-time progress toward your degree completion", gradient: "from-amber-400/15 to-orange-500/15", iconColor: "text-amber-400" },
  ];

  const stats = [
    { value: platformStats.students, label: 'Students' },
    { value: '98%',                   label: 'Satisfaction' },
    { value: platformStats.courses,  label: 'Courses' },
    { value: platformStats.advisors, label: 'Advisors' },
    { value: platformStats.programs, label: 'Programs' },
  ];

  return (
    <div className="min-h-screen flex relative overflow-x-clip">
      <AnimatedBackground />

      {/* Left Panel - Branding */}
      <div className="hidden lg:flex lg:w-[54%] 2xl:w-[58%] relative flex-col justify-start 2xl:justify-center px-8 xl:px-12 2xl:px-20 py-8 overflow-y-auto">
        {/* Animated mesh gradient backdrop */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute morph-blob w-[600px] h-[500px] -top-[10%] -left-[10%] bg-gradient-to-br from-cyan-500/[0.07] via-blue-500/[0.05] to-transparent blur-[160px]" style={{ animationDelay: '0s' }} />
          <div className="absolute morph-blob w-[500px] h-[400px] bottom-[5%] right-[5%] bg-gradient-to-tl from-violet-500/[0.07] via-purple-500/[0.04] to-transparent blur-[140px]" style={{ animationDelay: '-7s' }} />
          <div className="absolute morph-blob w-[300px] h-[250px] top-[40%] left-[30%] bg-gradient-to-br from-emerald-500/[0.05] to-transparent blur-[120px]" style={{ animationDelay: '-12s' }} />
        </div>

        {/* Floating geometric shapes */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-[15%] right-[10%] w-20 h-20 border border-cyan-500/[0.1] rounded-full" style={{ animation: 'spin 30s linear infinite' }} />
          <div className="absolute top-[18%] right-[12%] w-14 h-14 border border-violet-500/[0.08] rounded-full" style={{ animation: 'spin 25s linear infinite reverse' }} />
          <div className="absolute top-[25%] right-[25%] w-2 h-2 rounded-full bg-cyan-400/30 animate-float" />
          <div className="absolute top-[60%] right-[15%] w-1.5 h-1.5 rounded-full bg-violet-400/25 animate-float" style={{ animationDelay: '-3s' }} />
          <div className="absolute top-[75%] left-[15%] w-2 h-2 rounded-full bg-emerald-400/20 animate-float" style={{ animationDelay: '-6s' }} />
          <div className="absolute top-0 right-0 w-[1px] h-full bg-gradient-to-b from-transparent via-cyan-500/[0.1] to-transparent" />
        </div>

        <div className="relative z-10 w-full max-w-[54rem] mx-auto">
          {/* Logo */}
          <div className="flex items-center gap-4 mb-16">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center shadow-[0_0_50px_rgba(6,182,212,0.35)] relative">
              <GraduationCap className="w-8 h-8 text-white relative z-10" />
              <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-500 blur-xl opacity-40" />
            </div>
            <div>
              <h1 className="text-3xl font-bold font-display gradient-text">ADVISE</h1>
              <p className="text-[10px] text-slate-500 tracking-[0.25em] uppercase mt-0.5">Academic Portal</p>
            </div>
          </div>

          {/* Tagline */}
          <h2 className="text-4xl 2xl:text-5xl font-bold font-display text-slate-100 leading-[1.15] mb-5">
            Your Academic
            <br />
            <span className="gradient-text">Success Partner</span>
          </h2>
          <p className="text-base text-slate-400 mb-10 max-w-md leading-relaxed">
            Navigate your academic journey with intelligent tools, personalised
            insights, and expert guidance — all in one place.
          </p>

          {/* Stats bar */}
          <div className="w-full mb-12 py-4 px-4 sm:px-5 rounded-2xl bg-white/[0.02] border border-white/[0.04] backdrop-blur-sm">
            <div className="grid grid-cols-5 items-stretch">
            {stats.map((s, i) => (
              <div key={s.label} className={`text-center px-2 ${i > 0 ? 'border-l border-white/[0.06]' : ''}`}>
                  <p className="text-lg xl:text-xl font-bold text-slate-100 leading-tight">{s.value}</p>
                  <p className="text-[10px] text-slate-500 uppercase tracking-wider mt-0.5">{s.label}</p>
              </div>
            ))}
            </div>
          </div>

          {/* Feature pills */}
          <div className="grid grid-cols-1 2xl:grid-cols-2 gap-3">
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
                  <f.icon className={`w-4 h-4 ${f.iconColor}`} />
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

      {/* Right Panel - Login Form */}
      <div className="w-full lg:w-[45%] flex items-center justify-center px-6 sm:px-12 relative">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_50%_50%,rgba(6,182,212,0.03),transparent)]" />

        <div className="w-full max-w-md relative z-10">
          {/* Mobile Logo */}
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
              <h2 className="text-2xl font-bold font-display text-slate-100 mb-1.5">Welcome Back</h2>
              <p className="text-sm text-slate-500 mb-8">Sign in to continue your academic journey</p>

              <form onSubmit={handleLogin} className="space-y-5">
                {/* Email */}
                <div>
                  <label className="block text-[10px] font-medium text-slate-500 mb-2 uppercase tracking-[0.15em]">Email</label>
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
                      required
                    />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <label className="block text-[10px] font-medium text-slate-500 mb-2 uppercase tracking-[0.15em]">Password</label>
                  <div className="relative group">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600 group-focus-within:text-cyan-400 transition-colors" />
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-11 pr-12 py-3.5 bg-slate-800/40 border border-white/[0.06] rounded-xl
                                 text-sm text-slate-200 placeholder:text-slate-600 outline-none
                                 focus:border-cyan-500/30 focus:shadow-[0_0_20px_rgba(6,182,212,0.08)]
                                 focus:bg-slate-800/60
                                 transition-all duration-300"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-400 transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Options row */}
                <div className="flex items-center justify-between">
                  <label
                    className="flex items-center gap-2 cursor-pointer group"
                    onClick={() => setRememberMe(prev => !prev)}
                  >
                    <div className={`w-4 h-4 rounded border transition-colors flex items-center justify-center
                      ${rememberMe
                        ? 'border-cyan-500/60 bg-cyan-500/20'
                        : 'border-white/[0.12] bg-slate-800/40 group-hover:border-cyan-500/30'
                      }`}>
                      <div className={`w-2 h-2 rounded-sm bg-cyan-400 transition-opacity
                        ${rememberMe ? 'opacity-100' : 'opacity-0 group-hover:opacity-30'}`} />
                    </div>
                    <span className="text-xs text-slate-500">Remember me</span>
                  </label>
                  <button 
                    type="button" 
                    onClick={() => setShowForgotModal(true)}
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
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.1] to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
                  {loading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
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
                Don't have an account?{" "}
                <button 
                  onClick={() => setShowRegisterModal(true)}
                  className="text-cyan-400/80 hover:text-cyan-300 transition-colors font-medium animated-underline"
                >
                  Register here
                </button>
              </p>
            </div>
          </div>

          <p className="text-center text-[10px] text-slate-700 mt-6">
            By signing in, you agree to our Terms of Service and Privacy Policy
          </p>
        </div>
      </div>

      <RegisterModal 
        open={showRegisterModal} 
        onOpenChange={setShowRegisterModal}
        onSuccess={() => {
          toast.success("Registration Successful!", {
            description: "Please login with your credentials."
          });
        }}
      />

      <ForgotPasswordModal 
        open={showForgotModal} 
        onOpenChange={setShowForgotModal} 
        defaultEmail={email}
      />
    </div>
  );
};

export default Login;
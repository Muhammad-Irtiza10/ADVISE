import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import AnimatedBackground from "@/components/ui/AnimatedBackground";
import {
  ShieldCheck,
  BarChart2,
  Users,
  Calendar,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
} from "lucide-react";
import { toast } from "sonner";

const ManagerLogin = () => {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  // If already authenticated as manager/admin, redirect
  useEffect(() => {
    const userType = localStorage.getItem("user_type");
    const token = localStorage.getItem("access_token");
    if (token && (userType === "manager" || userType === "admin")) {
      navigate("/manager/dashboard");
    }
  }, [navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email || !password) {
      toast.error("Missing Credentials", {
        description: "Please enter both email and password.",
      });
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("http://localhost:8000/api/auth/login/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      if (response.ok) {
        const data = await response.json();
        const userType = data.user.user_type;

        if (userType !== "manager" && userType !== "admin") {
          toast.error("Access Denied", {
            description:
              "This portal is for Managers and Admins only. Please use the main ADVISE login.",
          });
          setLoading(false);
          return;
        }

        // Store tokens and user data
        localStorage.setItem("access_token", data.access);
        localStorage.setItem("refresh_token", data.refresh);
        localStorage.setItem("user", JSON.stringify(data.user));
        localStorage.setItem("user_id", data.user.id.toString());
        localStorage.setItem("user_type", userType);

        toast.success("Welcome!", {
          description: `Signed in as ${data.user.first_name} ${data.user.last_name}`,
        });

        setTimeout(() => navigate("/manager/dashboard"), 400);
      } else {
        const error = await response.json();
        if (response.status === 401) {
          toast.error("Invalid Credentials", {
            description: "The email or password you entered is incorrect.",
          });
        } else {
          toast.error("Login Failed", {
            description: error.message || "Unable to sign in. Please try again.",
          });
        }
      }
    } catch {
      toast.error("Connection Error", {
        description: "Unable to reach the server. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  const capabilities = [
    {
      icon: BarChart2,
      title: "Dashboard Overview",
      desc: "Monitor advisor leaves, session stats, and feedback at a glance",
    },
    {
      icon: Users,
      title: "Meeting Notes Repository",
      desc: "Access and download meeting notes across all advisors and students",
    },
    {
      icon: Calendar,
      title: "Generate Reports",
      desc: "Produce performance and comparison reports for any period",
    },
  ];

  return (
    <div className="min-h-screen flex relative overflow-hidden">
      {/* Shooting stars background */}
      <AnimatedBackground />
      {/* Background effects */}
      <div className="absolute inset-0 cyber-grid opacity-30 pointer-events-none" />
      <div className="absolute top-0 left-0 w-[600px] h-[600px] bg-red-600/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[400px] h-[400px] bg-red-900/8 rounded-full blur-[100px] pointer-events-none" />
      <div className="scan-line pointer-events-none" />

      {/* ── Left Panel – Branding ─────────────────────────────────────── */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-red-950/30 via-[#0d0203]/60 to-[#040205]" />
        <div className="absolute top-1/4 right-0 w-80 h-80 bg-red-600/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 left-0 w-64 h-64 bg-red-900/8 rounded-full blur-3xl" />

        {/* Animated border right edge */}
        <div className="absolute right-0 top-0 bottom-0 w-px bg-gradient-to-b from-transparent via-red-500/30 to-transparent" />

        <div className="relative z-10 flex flex-col justify-center px-16 py-12">
          {/* Logo */}
          <div className="flex items-center gap-3 mb-12">
            <div className="p-3 rounded-xl bg-red-600/20 border border-red-500/30 glow-red">
              <ShieldCheck className="w-8 h-8 text-red-400" />
            </div>
            <div>
              <span className="text-3xl font-bold text-white glitch-text" data-text="ADVISE">
                ADVISE
              </span>
              <div className="text-xs text-red-400/70 tracking-widest uppercase mt-0.5">
                Manager Portal
              </div>
            </div>
          </div>

          <h1 className="text-4xl font-bold text-white leading-tight mb-4">
            Centralized
            <span className="block gradient-text-red mt-1">Management Hub</span>
          </h1>

          <p className="text-base text-slate-400 mb-12 max-w-md leading-relaxed">
            Full visibility into advisor performance, session records, and
            operational data — all in one secure dashboard.
          </p>

          <div className="space-y-5">
            {capabilities.map((cap, i) => (
              <div
                key={i}
                className="flex items-start gap-4 stagger-reveal"
                style={{ animationDelay: `${i * 120}ms` }}
              >
                <div className="p-2 rounded-lg bg-red-900/30 border border-red-800/40 flex-shrink-0">
                  <cap.icon className="w-5 h-5 text-red-400" />
                </div>
                <div>
                  <h3 className="font-semibold text-white">{cap.title}</h3>
                  <p className="text-sm text-slate-400 mt-0.5">{cap.desc}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Decorative stat */}
          <div className="mt-12 glass rounded-2xl p-4 border-red-900/20 flex gap-6">
            {[
              { label: "Advisors", value: "Active" },
              { label: "Sessions", value: "Tracked" },
              { label: "Reports", value: "On-demand" },
            ].map((s, i) => (
              <div key={i} className="text-center flex-1">
                <div className="text-red-400 font-bold text-sm">{s.value}</div>
                <div className="text-xs text-slate-500 mt-0.5">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Right Panel – Login Form ───────────────────────────────────── */}
      <div className="w-full lg:w-1/2 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <div className="lg:hidden flex items-center justify-center gap-3 mb-8">
            <div className="p-3 rounded-xl bg-red-600/20 border border-red-500/30">
              <ShieldCheck className="w-8 h-8 text-red-400" />
            </div>
            <div>
              <span className="text-2xl font-bold text-white">ADVISE</span>
              <div className="text-xs text-red-400/70 tracking-widest uppercase">
                Manager Portal
              </div>
            </div>
          </div>

          {/* Card */}
          <div className="glass electric-border rounded-2xl p-8">
            {/* Header */}
            <div className="text-center mb-8">
              <div className="flex justify-center mb-4">
                <div className="p-4 rounded-full bg-red-600/15 border border-red-500/25 breathing-glow">
                  <Lock className="w-8 h-8 text-red-400" />
                </div>
              </div>
              <h2 className="text-2xl font-bold text-white mb-1">
                Manager Sign In
              </h2>
              <p className="text-slate-400 text-sm">
                Restricted access — authorised personnel only
              </p>
            </div>

            {/* Restricted badge */}
            <div className="flex items-center gap-2 bg-red-950/40 border border-red-800/40 rounded-lg px-4 py-2 mb-6">
              <ShieldCheck className="w-4 h-4 text-red-400 flex-shrink-0" />
              <span className="text-xs text-red-300/80 font-medium">
                This portal is for Managers only. Students and Advisors should
                use the main ADVISE login.
              </span>
            </div>

            <form onSubmit={handleLogin} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="email" className="text-white/80 text-sm">
                  Manager Email
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="manager@aurak.ac.ae"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-12 bg-red-950/20 border-red-900/40 focus:border-red-500/60 text-white placeholder:text-slate-600"
                  required
                  autoComplete="email"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-white/80 text-sm">
                  Password
                </Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-12 bg-red-950/20 border-red-900/40 focus:border-red-500/60 text-white placeholder:text-slate-600 pr-12"
                    required
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors"
                  >
                    {showPassword ? (
                      <EyeOff className="w-5 h-5" />
                    ) : (
                      <Eye className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 mt-2 flex items-center justify-center gap-2 rounded-lg font-semibold text-white
                           bg-gradient-to-r from-red-700 to-red-600 hover:from-red-600 hover:to-red-500
                           border border-red-500/30 shadow-lg shadow-red-900/20
                           transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]
                           disabled:opacity-60 disabled:cursor-not-allowed ripple"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Authenticating…
                  </>
                ) : (
                  <>
                    Access Dashboard
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>
            </form>

            {/* Back link */}
            <div className="mt-6 text-center">
              <a
                href="/"
                className="text-sm text-slate-500 hover:text-red-400 transition-colors animated-underline"
              >
                ← Back to main ADVISE login
              </a>
            </div>
          </div>

          <p className="text-center text-xs text-slate-600 mt-6">
            Secure access · American University of Ras Al Khaimah
          </p>
        </div>
      </div>
    </div>
  );
};

export default ManagerLogin;

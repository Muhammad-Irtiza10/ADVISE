import { useEffect } from "react";
import { Outlet, useNavigate, Link } from "react-router-dom";
import { ShieldCheck, LogOut, GraduationCap } from "lucide-react";
import { toast } from "sonner";
import AnimatedBackground from "@/components/ui/AnimatedBackground";

const ManagerLayout = () => {
  const navigate = useNavigate();

  // ── Auth guard ────────────────────────────────────────────────────────────
  useEffect(() => {
    const token    = localStorage.getItem("access_token");
    const userType = localStorage.getItem("user_type");
    if (!token || (userType !== "manager" && userType !== "admin")) {
      navigate("/manager");
    }
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    localStorage.removeItem("user");
    localStorage.removeItem("user_id");
    localStorage.removeItem("user_type");
    toast.success("Signed out", { description: "You have been logged out." });
    navigate("/manager");
  };

  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  })();

  return (
    <div className="min-h-screen flex flex-col relative">
      {/* Shooting stars background */}
      <AnimatedBackground />
      {/* ── Top Navigation Bar ─────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 h-14 border-b border-red-900/30
                         bg-gradient-to-r from-red-950/80 via-[#1a0507]/80 to-[#0d0203]/80
                         backdrop-blur-xl flex items-center px-6 gap-4">
        {/* Brand */}
        <Link to="/manager/dashboard" className="flex items-center gap-2 flex-shrink-0">
          <div className="p-1.5 rounded-lg bg-red-600/20 border border-red-500/30">
            <ShieldCheck className="w-5 h-5 text-red-400" />
          </div>
          <div className="flex flex-col leading-none">
            <span className="text-white font-bold text-sm tracking-wide glitch-text" data-text="ADVISE">
              ADVISE
            </span>
            <span className="text-red-400/70 text-[9px] tracking-widest uppercase">
              Manager Portal
            </span>
          </div>
        </Link>

        {/* Animated energy divider */}
        <div className="h-8 w-px bg-red-800/40 mx-1" />
        <div className="energy-line flex-1 max-w-xs opacity-50" />

        {/* Spacer */}
        <div className="flex-1" />

        {/* User info + logout */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex flex-col items-end leading-none">
            <span className="text-white text-sm font-medium">
              {user.first_name} {user.last_name}
            </span>
            <span className="text-red-400/70 text-xs tracking-wide">Manager</span>
          </div>
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-red-600 to-red-800
                          border border-red-500/40 flex items-center justify-center flex-shrink-0">
            <GraduationCap className="w-4 h-4 text-white" />
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm text-slate-400
                       hover:text-red-300 hover:bg-red-900/30 border border-transparent
                       hover:border-red-800/40 transition-all duration-200"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:block">Sign Out</span>
          </button>
        </div>
      </header>

      {/* ── Page Content ──────────────────────────────────────────────────── */}
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
};

export default ManagerLayout;

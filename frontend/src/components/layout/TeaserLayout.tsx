import { Outlet } from "react-router-dom";
import { GraduationCap } from "lucide-react";
import AnimatedBackground from "@/components/ui/AnimatedBackground";

export default function TeaserLayout() {
  return (
    <div className="min-h-screen text-foreground flex flex-col relative">
      <AnimatedBackground />
      <header className="border-b border-white/10 bg-black/20 backdrop-blur-xl px-6 py-4 flex items-center justify-between shadow-sm z-10">
        <div className="flex items-center gap-2 text-primary font-semibold text-lg">
          <GraduationCap className="h-6 w-6" />
          <span className="bg-gradient-to-r from-primary to-[#a760ff] bg-clip-text text-transparent">ADVISE Teaser Mode</span>
        </div>
        <div className="text-sm text-muted-foreground font-medium">
          Public Preview Sandbox
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto p-4 md:p-8 z-10 relative">
        <div className="bg-yellow-500/10 border border-yellow-500/20 text-yellow-200/90 px-4 py-3 rounded-md mb-6 shadow-sm backdrop-blur-sm">
          <strong className="text-yellow-400">Notice:</strong> You are viewing a public teaser. Features like account syncing and saving are disabled. Schedules generated here are stored temporarily in your browser.
        </div>
        <Outlet />
      </main>
    </div>
  );
}

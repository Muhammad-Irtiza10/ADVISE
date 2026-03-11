import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";
import Chatbot from "@/components/Chatbot";
import AnimatedBackground from "@/components/ui/AnimatedBackground";

const DashboardLayout = () => {
  return (
    <div className="flex min-h-screen">
      <AnimatedBackground />
      <Sidebar />
      <main className="flex-1 overflow-y-auto">
        <div className="max-w-7xl mx-auto px-8 py-8">
          <Outlet />
        </div>
      </main>
      <Chatbot />
    </div>
  );
};

export default DashboardLayout;
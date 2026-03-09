import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";
import Chatbot from "@/components/Chatbot";

const DashboardLayout = () => {
  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <main className="flex-1 overflow-auto relative">
        <Outlet />
      </main>
      <Chatbot />
    </div>
  );
};

export default DashboardLayout;
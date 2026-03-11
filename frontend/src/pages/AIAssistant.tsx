import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Bot,
  Sparkles,
  BookOpen,
  Calendar,
  Clock,
  HelpCircle,
  MessageCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ─────────────────────────────────────────────────────────────────────────────
// TODO: Replace the placeholder below with your actual Copilot Studio iframe URL.
//
// How to get it:
//  1. Go to https://copilotstudio.microsoft.com and open your agent.
//  2. Click "Publish" in the left sidebar and publish the agent if needed.
//  3. Go to Channels → Custom website.
//  4. Copy the iframe src URL from the snippet provided there.
//  5. Paste it as the value of COPILOT_IFRAME_URL below.
// ─────────────────────────────────────────────────────────────────────────────
const COPILOT_IFRAME_URL =
  "https://copilotstudio.microsoft.com/environments/Default-8644cd89-6ec4-47c4-9147-055c60b5ada2/bots/crd68_aurakAcademicAdvisor_zNutso/webchat?__version__=2";

const suggestedQuestions = [
  {
    icon: BookOpen,
    title: "Course Prerequisites",
    question: "What are the prerequisites for CENG 411?",
    color: "bg-year-1/20 text-year-1",
  },
  {
    icon: Calendar,
    title: "Course Availability",
    question: "Is MATH 225 offered next semester?",
    color: "bg-year-2/20 text-year-2",
  },
  {
    icon: Clock,
    title: "Waitlist Info",
    question: "How can I join the waitlist for ENGR 200?",
    color: "bg-year-3/20 text-year-3",
  },
  {
    icon: HelpCircle,
    title: "Graduation Requirements",
    question: "How many credits do I need to graduate?",
    color: "bg-year-4/20 text-year-4",
  },
];

const AIAssistant = () => {
  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold font-display text-slate-100 mb-1">AI Assistant</h1>
        <p className="text-sm text-slate-500">Get instant answers to your academic questions</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Copilot Studio Embed */}
        <div className="lg:col-span-2">
          <div className="bg-slate-900/30 backdrop-blur-sm border border-white/[0.06] rounded-2xl h-[600px] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.04] flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-gradient-to-br from-cyan-400/15 to-blue-500/15">
                  <Bot className="w-5 h-5 text-cyan-400" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold font-display text-slate-100">ADVISE Assistant</h3>
                  <p className="text-[10px] text-slate-600">
                    Powered by Microsoft Copilot • Always available
                  </p>
                </div>
                <div className="ml-auto flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-[10px] text-slate-500">Online</span>
                </div>
              </div>
            </div>

            {/* Copilot Studio iframe */}
            <div className="flex-1 overflow-hidden">
              <iframe
                src={COPILOT_IFRAME_URL}
                title="ADVISE Microsoft Copilot Agent"
                className="w-full h-full border-0"
                allow="microphone"
              />
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Quick Questions */}
          <div className="bg-slate-900/30 backdrop-blur-sm border border-white/[0.06] rounded-2xl overflow-hidden">
            <div className="px-5 pt-5 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-1 h-4 rounded-full bg-gradient-to-b from-cyan-400 to-blue-500" />
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-semibold font-display text-slate-100">Suggested Questions</h3>
              </div>
            </div>
            <div className="px-5 pb-5 space-y-2">
              {suggestedQuestions.map((item, index) => (
                <div
                  key={index}
                  className="w-full flex items-start gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/[0.04] hover:border-cyan-500/15 transition-all"
                >
                  <div className={cn("p-2 rounded-lg flex-shrink-0", item.color)}>
                    <item.icon className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <p className="font-medium text-slate-200 text-xs">{item.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{item.question}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Capabilities */}
          <div className="bg-slate-900/30 backdrop-blur-sm border border-white/[0.06] rounded-2xl overflow-hidden">
            <div className="px-5 pt-5 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-1 h-4 rounded-full bg-gradient-to-b from-violet-400 to-purple-500" />
                <MessageCircle className="w-4 h-4 text-violet-400" />
                <h3 className="text-sm font-semibold font-display text-slate-100">What I Can Help With</h3>
              </div>
            </div>
            <div className="px-5 pb-5">
              <ul className="space-y-2 text-xs text-slate-500">
                <li className="flex items-center gap-2">
                  <div className="w-1 h-1 rounded-full bg-cyan-400" />
                  Course prerequisites &amp; requirements
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-1 h-1 rounded-full bg-cyan-400" />
                  Class schedules &amp; availability
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-1 h-1 rounded-full bg-cyan-400" />
                  Waitlist information &amp; status
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-1 h-1 rounded-full bg-cyan-400" />
                  Graduation planning
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-1 h-1 rounded-full bg-cyan-400" />
                  Degree requirements
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-1 h-1 rounded-full bg-cyan-400" />
                  Academic policies
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AIAssistant;
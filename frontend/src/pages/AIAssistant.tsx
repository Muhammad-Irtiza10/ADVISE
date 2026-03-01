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
    <div className="p-8 max-w-5xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold text-foreground mb-2">AI Assistant</h1>
        <p className="text-muted-foreground">Get instant answers to your academic questions</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Copilot Studio Embed */}
        <div className="lg:col-span-2">
          <Card className="glass-card border-border/50 h-[600px] flex flex-col overflow-hidden">
            <CardHeader className="pb-3 border-b border-border/50 flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/20">
                  <Bot className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <CardTitle className="text-lg font-display">ADVISE Assistant</CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Powered by Microsoft Copilot • Always available
                  </p>
                </div>
                <div className="ml-auto flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-status-completed animate-pulse" />
                  <span className="text-xs text-muted-foreground">Online</span>
                </div>
              </div>
            </CardHeader>

            {/* Copilot Studio iframe */}
            <div className="flex-1 overflow-hidden">
              <iframe
                src={COPILOT_IFRAME_URL}
                title="ADVISE Microsoft Copilot Agent"
                className="w-full h-full border-0"
                allow="microphone"
              />
            </div>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Quick Questions */}
          <Card className="glass-card border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-display flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-primary" />
                Suggested Questions
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {suggestedQuestions.map((item, index) => (
                <div
                  key={index}
                  className="w-full flex items-start gap-3 p-3 rounded-xl bg-secondary/50 text-left"
                >
                  <div className={cn("p-2 rounded-lg flex-shrink-0", item.color)}>
                    <item.icon className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-medium text-foreground text-sm">{item.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{item.question}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Capabilities */}
          <Card className="glass-card border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-display flex items-center gap-2">
                <MessageCircle className="w-5 h-5 text-primary" />
                What I Can Help With
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                  Course prerequisites &amp; requirements
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                  Class schedules &amp; availability
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                  Waitlist information &amp; status
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                  Graduation planning
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                  Degree requirements
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                  Academic policies
                </li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default AIAssistant;
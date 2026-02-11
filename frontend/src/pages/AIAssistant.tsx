import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Bot, 
  Send, 
  Sparkles, 
  BookOpen, 
  Calendar, 
  Clock,
  HelpCircle,
  MessageCircle,
  User
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Message {
  id: number;
  text: string;
  isBot: boolean;
  timestamp: Date;
}

const suggestedQuestions = [
  {
    icon: BookOpen,
    title: "Course Prerequisites",
    question: "What are the prerequisites for CENG 411?",
    color: "bg-year-1/20 text-year-1"
  },
  {
    icon: Calendar,
    title: "Course Availability",
    question: "Is MATH 225 offered next semester?",
    color: "bg-year-2/20 text-year-2"
  },
  {
    icon: Clock,
    title: "Waitlist Info",
    question: "How can I join the waitlist for ENGR 200?",
    color: "bg-year-3/20 text-year-3"
  },
  {
    icon: HelpCircle,
    title: "Graduation Requirements",
    question: "How many credits do I need to graduate?",
    color: "bg-year-4/20 text-year-4"
  },
];

const initialMessages: Message[] = [
  {
    id: 1,
    text: "Hello! I'm your ADVISE AI Assistant. I'm here to help you with course planning, prerequisites, scheduling, and any other academic questions you might have. How can I assist you today?",
    isBot: true,
    timestamp: new Date(),
  },
];

const AIAssistant = () => {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [input, setInput] = useState("");

  const handleSend = (text: string = input) => {
    if (!text.trim()) return;

    const userMessage: Message = {
      id: messages.length + 1,
      text: text.trim(),
      isBot: false,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");

    // Simulate bot response
    setTimeout(() => {
      const botResponse: Message = {
        id: messages.length + 2,
        text: getBotResponse(text),
        isBot: true,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, botResponse]);
    }, 1000);
  };

  const getBotResponse = (question: string): string => {
    const q = question.toLowerCase();
    if (q.includes("ceng 411") || q.includes("prerequisite")) {
      return "CENG 411 (Computer Architecture) requires the following prerequisites:\n\n• CENG 335 - Digital Logic Design\n• CENG 336 - Computer Organization\n\nBased on your transcript, you've completed both prerequisites, so you're eligible to enroll in CENG 411 for Fall 2024!";
    }
    if (q.includes("math 225") || q.includes("offered")) {
      return "Yes, MATH 225 (Linear Algebra) is offered next semester (Fall 2024). Here are the available sections:\n\n• Section 001: MWF 10:00 AM - 10:50 AM (12 seats available)\n• Section 002: TTH 2:00 PM - 3:15 PM (8 seats available)\n• Section 003: Online Async (15 seats available)\n\nWould you like me to help you with registration?";
    }
    if (q.includes("waitlist") || q.includes("engr 200")) {
      return "To join the waitlist for ENGR 200:\n\n1. Log into the Student Portal\n2. Navigate to Course Registration\n3. Search for ENGR 200\n4. Click 'Join Waitlist' on your preferred section\n\nYou're currently #3 on the waitlist for Section 001. Based on historical data, there's an 85% chance a seat will open up before the semester starts.";
    }
    if (q.includes("graduate") || q.includes("credits")) {
      return "To graduate with a B.S. in Computer Engineering, you need:\n\n• Total Credits: 160\n• Your Progress: 126 completed + 15 in progress = 141\n• Remaining: 19 credits\n\nAt your current pace, you're on track to graduate in Spring 2025. Your remaining requirements include 2 technical electives and senior design project.";
    }
    return "I'd be happy to help you with that! Could you provide more details about your question? I can assist with:\n\n• Course prerequisites and requirements\n• Class schedules and availability\n• Waitlist information\n• Graduation requirements\n• Degree planning";
  };

  return (
    <div className="p-8 max-w-5xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold text-foreground mb-2">AI Assistant</h1>
        <p className="text-muted-foreground">Get instant answers to your academic questions</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chat Area */}
        <div className="lg:col-span-2">
          <Card className="glass-card border-border/50 h-[600px] flex flex-col">
            <CardHeader className="pb-3 border-b border-border/50">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/20">
                  <Bot className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <CardTitle className="text-lg font-display">ADVISE Assistant</CardTitle>
                  <p className="text-xs text-muted-foreground">Powered by AI • Always available</p>
                </div>
                <div className="ml-auto flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-status-completed animate-pulse" />
                  <span className="text-xs text-muted-foreground">Online</span>
                </div>
              </div>
            </CardHeader>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={cn(
                    "flex gap-3 animate-fade-in",
                    !message.isBot && "flex-row-reverse"
                  )}
                >
                  <div
                    className={cn(
                      "w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0",
                      message.isBot ? "bg-primary/20" : "bg-secondary"
                    )}
                  >
                    {message.isBot ? (
                      <Bot className="w-5 h-5 text-primary" />
                    ) : (
                      <User className="w-5 h-5 text-muted-foreground" />
                    )}
                  </div>
                  <div
                    className={cn(
                      "max-w-[80%] px-4 py-3 rounded-2xl",
                      message.isBot
                        ? "bg-secondary text-foreground rounded-tl-sm"
                        : "bg-primary text-primary-foreground rounded-tr-sm"
                    )}
                  >
                    <p className="text-sm whitespace-pre-line">{message.text}</p>
                    <p className={cn(
                      "text-xs mt-2",
                      message.isBot ? "text-muted-foreground" : "text-primary-foreground/70"
                    )}>
                      {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Input */}
            <div className="p-4 border-t border-border/50">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="flex gap-3"
              >
                <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask me anything about your courses..."
                  className="flex-1 h-12 bg-secondary/50 border-border text-base"
                />
                <Button type="submit" variant="gradient" size="lg" className="px-6">
                  <Send className="w-5 h-5" />
                </Button>
              </form>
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
                <button
                  key={index}
                  onClick={() => handleSend(item.question)}
                  className="w-full flex items-start gap-3 p-3 rounded-xl bg-secondary/50 hover:bg-secondary/80 transition-all text-left group"
                >
                  <div className={cn("p-2 rounded-lg flex-shrink-0", item.color)}>
                    <item.icon className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-medium text-foreground text-sm group-hover:text-primary transition-colors">
                      {item.title}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">{item.question}</p>
                  </div>
                </button>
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
                  Course prerequisites & requirements
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                  Class schedules & availability
                </li>
                <li className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                  Waitlist information & status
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
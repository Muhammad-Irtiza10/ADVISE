import { useState } from "react";
import { MessageCircle, X, Send, Bot, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface Message {
  id: number;
  text: string;
  isBot: boolean;
  timestamp: Date;
}

const initialMessages: Message[] = [
  {
    id: 1,
    text: "Hi! I'm your ADVISE AI Assistant. I can help you with course planning, prerequisites, class availability, and more. How can I help you today?",
    isBot: true,
    timestamp: new Date(),
  },
];

const quickQuestions = [
  "When should I take CSCI 312?",
  "Is MATH 225 offered next semester?",
  "What are the prerequisites for CENG 411?",
  "Can I join the waitlist for ENGR 200?",
];

const Chatbot = () => {
  const [isOpen, setIsOpen] = useState(false);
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
    if (q.includes("csci 312")) {
      return "CSCI 312 (Software Engineering) is typically taken in Year 3. Prerequisites include CSCI 211 and CSCI 326. It's offered in both Fall and Spring semesters.";
    }
    if (q.includes("math 225")) {
      return "MATH 225 (Linear Algebra) is scheduled for next semester. Currently, there are 12 seats available in Section 001 (MWF 10:00 AM) and 8 seats in Section 002 (TTH 2:00 PM).";
    }
    if (q.includes("ceng 411")) {
      return "CENG 411 (Computer Architecture) requires CENG 335 and CENG 336 as prerequisites. You've completed both, so you're eligible to enroll!";
    }
    if (q.includes("waitlist") || q.includes("engr 200")) {
      return "ENGR 200 is currently full. I can add you to the automatic waitlist notification. You'll be alerted when a seat opens up. Would you like me to do that?";
    }
    return "I can help you with course planning, prerequisites, class schedules, and more. Could you please provide more details about what you'd like to know?";
  };

  return (
    <>
      {/* Chat Button */}
      <button
        onClick={() => setIsOpen(true)}
        className={cn(
          "fixed bottom-6 right-6 p-4 rounded-full transition-all duration-300 z-50",
          "bg-primary text-primary-foreground shadow-lg hover:shadow-xl",
          "hover:scale-110 glow-effect",
          isOpen && "scale-0 opacity-0"
        )}
      >
        <MessageCircle className="w-6 h-6" />
      </button>

      {/* Chat Window */}
      <div
        className={cn(
          "fixed bottom-6 right-6 w-96 h-[600px] z-50 transition-all duration-300",
          "flex flex-col rounded-2xl overflow-hidden",
          "glass-card border border-border/50",
          isOpen ? "scale-100 opacity-100" : "scale-0 opacity-0 pointer-events-none"
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-primary/10 border-b border-border/50">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/20">
              <Bot className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">AI Assistant</h3>
              <p className="text-xs text-muted-foreground">Always here to help</p>
            </div>
          </div>
          <button
            onClick={() => setIsOpen(false)}
            className="p-2 rounded-lg hover:bg-secondary transition-colors"
          >
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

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
                  "w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0",
                  message.isBot ? "bg-primary/20" : "bg-secondary"
                )}
              >
                {message.isBot ? (
                  <Bot className="w-4 h-4 text-primary" />
                ) : (
                  <User className="w-4 h-4 text-muted-foreground" />
                )}
              </div>
              <div
                className={cn(
                  "max-w-[75%] px-4 py-2.5 rounded-2xl",
                  message.isBot
                    ? "bg-secondary text-foreground rounded-tl-sm"
                    : "bg-primary text-primary-foreground rounded-tr-sm"
                )}
              >
                <p className="text-sm">{message.text}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Quick Questions */}
        {messages.length <= 2 && (
          <div className="px-4 pb-2">
            <p className="text-xs text-muted-foreground mb-2">Quick questions:</p>
            <div className="flex flex-wrap gap-2">
              {quickQuestions.map((q, i) => (
                <button
                  key={i}
                  onClick={() => handleSend(q)}
                  className="text-xs px-3 py-1.5 rounded-full bg-secondary hover:bg-secondary/80 text-foreground transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Input */}
        <div className="p-4 border-t border-border/50">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex gap-2"
          >
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask me anything..."
              className="flex-1 bg-secondary/50 border-border"
            />
            <Button type="submit" size="icon" variant="gradient">
              <Send className="w-4 h-4" />
            </Button>
          </form>
        </div>
      </div>
    </>
  );
};

export default Chatbot;
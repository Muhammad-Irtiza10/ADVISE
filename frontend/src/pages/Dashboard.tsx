import { 
  BookOpen, 
  CheckCircle2, 
  Clock, 
  TrendingUp, 
  Calendar,
  FileText,
  Users,
  ArrowRight
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

const stats = [
  { 
    label: "Completed Courses", 
    value: "42", 
    icon: CheckCircle2, 
    color: "text-status-completed",
    bgColor: "bg-status-completed/10" 
  },
  { 
    label: "In Progress", 
    value: "5", 
    icon: Clock, 
    color: "text-status-in-progress",
    bgColor: "bg-status-in-progress/10" 
  },
  { 
    label: "Credits Earned", 
    value: "126", 
    icon: TrendingUp, 
    color: "text-primary",
    bgColor: "bg-primary/10" 
  },
  { 
    label: "GPA", 
    value: "3.45", 
    icon: BookOpen, 
    color: "text-year-4",
    bgColor: "bg-year-4/10" 
  },
];

const upcomingCourses = [
  { code: "CSCI 312", name: "Software Engineering", time: "MWF 10:00 AM", room: "ENG 201" },
  { code: "CENG 411", name: "Computer Architecture", time: "TTH 2:00 PM", room: "ENG 305" },
  { code: "MATH 214", name: "Differential Equations", time: "MWF 11:00 AM", room: "SCI 102" },
];

const quickActions = [
  { icon: FileText, label: "Upload Transcript", path: "/dashboard/transcript", color: "bg-year-1/20 text-year-1" },
  { icon: Calendar, label: "View Timeline", path: "/dashboard/timeline", color: "bg-year-2/20 text-year-2" },
  { icon: Users, label: "Book Tutor", path: "/dashboard/tutors", color: "bg-year-3/20 text-year-3" },
];

const Dashboard = () => {
  const navigate = useNavigate();

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold text-foreground mb-2">
          Welcome back, John! 👋
        </h1>
        <p className="text-muted-foreground">
          Here's an overview of your academic progress
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((stat, index) => (
          <Card key={index} className="glass-card border-border/50 hover:border-primary/30 transition-colors">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">{stat.label}</p>
                  <p className="text-3xl font-display font-bold text-foreground">{stat.value}</p>
                </div>
                <div className={`p-3 rounded-xl ${stat.bgColor}`}>
                  <stat.icon className={`w-6 h-6 ${stat.color}`} />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Current Semester */}
        <Card className="lg:col-span-2 glass-card border-border/50">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg font-display">Current Semester Courses</CardTitle>
              <span className="text-sm text-muted-foreground">Spring 2024</span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {upcomingCourses.map((course, index) => (
                <div 
                  key={index}
                  className="flex items-center justify-between p-4 rounded-xl bg-secondary/50 hover:bg-secondary/80 transition-colors"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-lg bg-primary/20 flex items-center justify-center">
                      <BookOpen className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-semibold text-foreground">{course.code}</p>
                      <p className="text-sm text-muted-foreground">{course.name}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-foreground">{course.time}</p>
                    <p className="text-xs text-muted-foreground">{course.room}</p>
                  </div>
                </div>
              ))}
            </div>
            <Button 
              variant="ghost" 
              className="w-full mt-4 text-primary"
              onClick={() => navigate("/dashboard/transcript")}
            >
              View All Courses
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card className="glass-card border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-display">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {quickActions.map((action, index) => (
                <button
                  key={index}
                  onClick={() => navigate(action.path)}
                  className="w-full flex items-center gap-4 p-4 rounded-xl bg-secondary/50 hover:bg-secondary/80 transition-all hover:scale-[1.02]"
                >
                  <div className={`p-3 rounded-lg ${action.color}`}>
                    <action.icon className="w-5 h-5" />
                  </div>
                  <span className="font-medium text-foreground">{action.label}</span>
                  <ArrowRight className="w-4 h-4 ml-auto text-muted-foreground" />
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Progress Overview */}
      <Card className="mt-6 glass-card border-border/50">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-display">Degree Progress</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="text-muted-foreground">Core Requirements</span>
                <span className="text-foreground font-medium">85%</span>
              </div>
              <div className="h-2 bg-secondary rounded-full overflow-hidden">
                <div className="h-full bg-year-1 rounded-full transition-all" style={{ width: "85%" }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="text-muted-foreground">Major Courses</span>
                <span className="text-foreground font-medium">72%</span>
              </div>
              <div className="h-2 bg-secondary rounded-full overflow-hidden">
                <div className="h-full bg-year-4 rounded-full transition-all" style={{ width: "72%" }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="text-muted-foreground">General Education</span>
                <span className="text-foreground font-medium">90%</span>
              </div>
              <div className="h-2 bg-secondary rounded-full overflow-hidden">
                <div className="h-full bg-year-2 rounded-full transition-all" style={{ width: "90%" }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="text-muted-foreground">Electives</span>
                <span className="text-foreground font-medium">60%</span>
              </div>
              <div className="h-2 bg-secondary rounded-full overflow-hidden">
                <div className="h-full bg-year-3 rounded-full transition-all" style={{ width: "60%" }} />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Dashboard;
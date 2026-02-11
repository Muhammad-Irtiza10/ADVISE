import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { GraduationCap, CheckCircle2, Clock, Circle, Calendar, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

interface Semester {
  name: string;
  year: string;
  status: "completed" | "current" | "upcoming";
  courses: number;
  credits: number;
  gpa?: number;
}

const timelineData: Semester[] = [
  { name: "Fall 2021", year: "Year 1", status: "completed", courses: 5, credits: 17, gpa: 3.6 },
  { name: "Spring 2022", year: "Year 1", status: "completed", courses: 5, credits: 16, gpa: 3.5 },
  { name: "Fall 2022", year: "Year 2", status: "completed", courses: 5, credits: 16, gpa: 3.4 },
  { name: "Spring 2023", year: "Year 2", status: "completed", courses: 6, credits: 18, gpa: 3.5 },
  { name: "Fall 2023", year: "Year 3", status: "completed", courses: 5, credits: 15, gpa: 3.4 },
  { name: "Spring 2024", year: "Year 3", status: "current", courses: 5, credits: 15 },
  { name: "Fall 2024", year: "Year 4", status: "upcoming", courses: 5, credits: 15 },
  { name: "Spring 2025", year: "Year 4", status: "upcoming", courses: 4, credits: 14 },
];

const milestones = [
  { title: "Core Requirements", progress: 85, total: "34/40 credits" },
  { title: "Major Courses", progress: 72, total: "54/75 credits" },
  { title: "General Education", progress: 90, total: "27/30 credits" },
  { title: "Electives", progress: 60, total: "9/15 credits" },
];

const GraduationTimeline = () => {
  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckCircle2 className="w-5 h-5 text-status-completed" />;
      case "current":
        return <Clock className="w-5 h-5 text-status-in-progress" />;
      default:
        return <Circle className="w-5 h-5 text-status-pending" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed":
        return "border-status-completed bg-status-completed/10";
      case "current":
        return "border-status-in-progress bg-status-in-progress/10";
      default:
        return "border-status-pending bg-status-pending/10";
    }
  };

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold text-foreground mb-2">Graduation Timeline</h1>
        <p className="text-muted-foreground">Track your progress towards graduation</p>
      </div>

      {/* Graduation Card */}
      <Card className="glass-card border-primary/30 bg-gradient-to-r from-primary/10 to-transparent mb-8">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row items-center gap-6">
            <div className="p-4 rounded-2xl bg-primary/20 border border-primary/30">
              <GraduationCap className="w-12 h-12 text-primary" />
            </div>
            <div className="text-center md:text-left">
              <h2 className="text-2xl font-display font-bold text-foreground mb-1">
                Expected Graduation: Spring 2025
              </h2>
              <p className="text-muted-foreground">
                You're on track! Just 2 more semesters to complete your degree.
              </p>
            </div>
            <div className="ml-auto text-center">
              <div className="text-4xl font-display font-bold gradient-text">79%</div>
              <p className="text-sm text-muted-foreground">Complete</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Timeline */}
        <div className="lg:col-span-2">
          <Card className="glass-card border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-display flex items-center gap-2">
                <Calendar className="w-5 h-5 text-primary" />
                Semester Timeline
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="relative">
                {/* Timeline Line */}
                <div className="absolute left-[22px] top-0 bottom-0 w-0.5 bg-border" />

                {/* Timeline Items */}
                <div className="space-y-4">
                  {timelineData.map((semester, index) => (
                    <div key={index} className="relative flex items-start gap-4 pl-2">
                      {/* Status Icon */}
                      <div className="relative z-10 p-1 rounded-full bg-background">
                        {getStatusIcon(semester.status)}
                      </div>

                      {/* Content */}
                      <div 
                        className={cn(
                          "flex-1 p-4 rounded-xl border-2 transition-all hover:scale-[1.02]",
                          getStatusColor(semester.status)
                        )}
                      >
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold text-foreground">{semester.name}</h3>
                              <span className="text-xs px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">
                                {semester.year}
                              </span>
                            </div>
                            <p className="text-sm text-muted-foreground mt-1">
                              {semester.courses} courses • {semester.credits} credits
                              {semester.gpa && ` • GPA: ${semester.gpa}`}
                            </p>
                          </div>
                          <div className="text-right">
                            {semester.status === "completed" && (
                              <span className="text-xs font-medium text-status-completed">Completed</span>
                            )}
                            {semester.status === "current" && (
                              <span className="text-xs font-medium text-status-in-progress">In Progress</span>
                            )}
                            {semester.status === "upcoming" && (
                              <span className="text-xs font-medium text-status-pending">Upcoming</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Requirements Progress */}
        <div>
          <Card className="glass-card border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-display flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-primary" />
                Degree Requirements
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {milestones.map((milestone, index) => (
                <div key={index}>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-foreground font-medium">{milestone.title}</span>
                    <span className="text-muted-foreground">{milestone.total}</span>
                  </div>
                  <div className="h-3 bg-secondary rounded-full overflow-hidden">
                    <div 
                      className={cn(
                        "h-full rounded-full transition-all duration-500",
                        index === 0 ? "bg-year-1" :
                        index === 1 ? "bg-year-4" :
                        index === 2 ? "bg-year-2" : "bg-year-3"
                      )}
                      style={{ width: `${milestone.progress}%` }}
                    />
                  </div>
                  <p className="text-right text-xs text-muted-foreground mt-1">{milestone.progress}%</p>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Quick Stats */}
          <Card className="mt-6 glass-card border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-display">Quick Stats</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between items-center py-2 border-b border-border/50">
                <span className="text-muted-foreground">Total Credits Required</span>
                <span className="text-foreground font-semibold">160</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-border/50">
                <span className="text-muted-foreground">Credits Completed</span>
                <span className="text-status-completed font-semibold">126</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-border/50">
                <span className="text-muted-foreground">Credits In Progress</span>
                <span className="text-status-in-progress font-semibold">15</span>
              </div>
              <div className="flex justify-between items-center py-2">
                <span className="text-muted-foreground">Credits Remaining</span>
                <span className="text-status-pending font-semibold">19</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default GraduationTimeline;
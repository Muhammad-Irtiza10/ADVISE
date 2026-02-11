import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface Course {
  code: string;
  status: "completed" | "in-progress" | "pending";
}

interface Semester {
  name: string;
  courses: Course[];
}

interface YearData {
  year: number;
  color: string;
  semesters: Semester[];
}

const courseFlowData: YearData[] = [
  {
    year: 1,
    color: "year-1",
    semesters: [
      {
        name: "Fall",
        courses: [
          { code: "ENGL 101", status: "completed" },
          { code: "ENGR 107", status: "completed" },
          { code: "ENVS 102", status: "completed" },
          { code: "MATH 113", status: "completed" },
          { code: "PHYS 110", status: "completed" },
          { code: "PHYS 111", status: "completed" },
          { code: "UNIV 100", status: "completed" },
        ],
      },
      {
        name: "Spring",
        courses: [
          { code: "ARAB 101/110", status: "completed" },
          { code: "CSCI 112", status: "completed" },
          { code: "CSCI 113", status: "completed" },
          { code: "MATH 114", status: "completed" },
          { code: "MEST 100", status: "completed" },
          { code: "PHYS 220", status: "completed" },
          { code: "PHYS 221", status: "completed" },
        ],
      },
    ],
  },
  {
    year: 2,
    color: "year-2",
    semesters: [
      {
        name: "Fall",
        courses: [
          { code: "CSCI 211", status: "completed" },
          { code: "EEEN 280", status: "completed" },
          { code: "EEEN 281", status: "completed" },
          { code: "ENGR 200", status: "completed" },
          { code: "MATH 213", status: "completed" },
          { code: "MATH 225", status: "completed" },
        ],
      },
      {
        name: "Spring",
        courses: [
          { code: "CSCI 215", status: "completed" },
          { code: "EEEN 220", status: "completed" },
          { code: "EEEN 221", status: "completed" },
          { code: "EEEN 331", status: "completed" },
          { code: "EEEN 332", status: "completed" },
          { code: "MATH 203", status: "completed" },
          { code: "PHIL 100/ENGL 200", status: "completed" },
        ],
      },
    ],
  },
  {
    year: 3,
    color: "year-3",
    semesters: [
      {
        name: "Fall",
        courses: [
          { code: "CENG 335", status: "in-progress" },
          { code: "CENG 336", status: "in-progress" },
          { code: "CSCI 312", status: "in-progress" },
          { code: "CSCI 326", status: "in-progress" },
          { code: "EEEN 333", status: "in-progress" },
          { code: "EEEN 334", status: "in-progress" },
        ],
      },
      {
        name: "Spring",
        courses: [
          { code: "CENG 315", status: "pending" },
          { code: "CENG 316", status: "pending" },
          { code: "CSCI 462", status: "pending" },
          { code: "CSCI 463", status: "pending" },
          { code: "MATH 214", status: "in-progress" },
          { code: "UAES 200", status: "pending" },
          { code: "UNIV 200", status: "pending" },
        ],
      },
    ],
  },
  {
    year: 4,
    color: "year-4",
    semesters: [
      {
        name: "Fall",
        courses: [
          { code: "CENG 411", status: "pending" },
          { code: "CENG 492", status: "pending" },
          { code: "CSAI 350", status: "pending" },
          { code: "CSAI 484", status: "pending" },
          { code: "ENGR 450", status: "pending" },
          { code: "GEN ED", status: "pending" },
        ],
      },
      {
        name: "Spring",
        courses: [
          { code: "CENG 431", status: "pending" },
          { code: "CENG 432", status: "pending" },
          { code: "CENG 493", status: "pending" },
          { code: "Technical Elective I", status: "pending" },
          { code: "Technical Elective II", status: "pending" },
        ],
      },
    ],
  },
];

const CourseFlow = () => {
  const getYearBgClass = (year: number) => {
    switch (year) {
      case 1: return "bg-year-1";
      case 2: return "bg-year-2";
      case 3: return "bg-year-3";
      case 4: return "bg-year-4";
      default: return "bg-muted";
    }
  };

  const getYearBorderClass = (year: number) => {
    switch (year) {
      case 1: return "border-year-1/50";
      case 2: return "border-year-2/50";
      case 3: return "border-year-3/50";
      case 4: return "border-year-4/50";
      default: return "border-muted";
    }
  };

  const getCourseStyle = (year: number, status: string) => {
    const baseYear = getYearBgClass(year);
    if (status === "completed") return `${baseYear} text-background`;
    if (status === "in-progress") return `${baseYear}/70 text-background border-2 border-white/30`;
    return `${baseYear}/30 text-foreground border border-dashed ${getYearBorderClass(year)}`;
  };

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold text-foreground mb-2">Course Flow Diagram</h1>
        <p className="text-muted-foreground">Visual representation of your academic journey by year</p>
      </div>

      {/* Year Color Legend */}
      <Card className="glass-card border-border/50 mb-8">
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center justify-center gap-4">
            <span className="text-sm text-muted-foreground mr-2">Year Color Guide:</span>
            {[1, 2, 3, 4].map((year) => (
              <div key={year} className="flex items-center gap-2">
                <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center text-sm font-semibold", getYearBgClass(year), "text-background")}>
                  {year}
                </div>
                <span className="text-sm text-foreground">Year {year}</span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-6 mt-4 pt-4 border-t border-border/50">
            <span className="text-sm text-muted-foreground mr-2">Status:</span>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded bg-year-1" />
              <span className="text-sm text-foreground">Completed</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded bg-year-1/70 border-2 border-white/30" />
              <span className="text-sm text-foreground">In Progress</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded bg-year-1/30 border border-dashed border-year-1/50" />
              <span className="text-sm text-foreground">Pending</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Course Flow Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {courseFlowData.map((yearData) => (
          <Card key={yearData.year} className="glass-card border-border/50">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-display flex items-center gap-3">
                <div className={cn("w-10 h-10 rounded-lg flex items-center justify-center text-lg font-bold", getYearBgClass(yearData.year), "text-background")}>
                  {yearData.year}
                </div>
                Year {yearData.year}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {yearData.semesters.map((semester, semIndex) => (
                  <div key={semIndex}>
                    <h4 className="text-sm font-medium text-muted-foreground mb-3">{semester.name} Semester</h4>
                    <div className="flex flex-wrap gap-2">
                      {semester.courses.map((course, courseIndex) => (
                        <div
                          key={courseIndex}
                          className={cn(
                            "px-3 py-2 rounded-lg text-sm font-medium transition-all hover:scale-105 cursor-pointer",
                            getCourseStyle(yearData.year, course.status)
                          )}
                        >
                          {course.code}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Summary */}
      <Card className="mt-8 glass-card border-border/50">
        <CardContent className="p-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
            <div>
              <p className="text-3xl font-display font-bold text-year-1">26</p>
              <p className="text-sm text-muted-foreground">Year 1 & 2 Courses</p>
            </div>
            <div>
              <p className="text-3xl font-display font-bold text-year-3">6</p>
              <p className="text-sm text-muted-foreground">In Progress</p>
            </div>
            <div>
              <p className="text-3xl font-display font-bold text-year-4">17</p>
              <p className="text-sm text-muted-foreground">Pending</p>
            </div>
            <div>
              <p className="text-3xl font-display font-bold text-primary">49</p>
              <p className="text-sm text-muted-foreground">Total Courses</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default CourseFlow;
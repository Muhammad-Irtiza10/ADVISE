import { useState, useMemo, useCallback, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Calculator,
  GraduationCap,
  RotateCcw,
  Plus,
  Trash2,
  TrendingUp,
  Award,
  AlertTriangle,
  Info,
  Loader2,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const GRADE_POINTS: Record<string, number> = {
  A: 4.0,
  "A-": 3.7,
  "B+": 3.3,
  B: 3.0,
  "B-": 2.7,
  "C+": 2.3,
  C: 2.0,
  "C-": 1.7,
  "D+": 1.3,
  D: 1.0,
  F: 0.0,
};

const GRADES = Object.keys(GRADE_POINTS);

interface CourseEntry {
  id: string;
  course_code: string;
  course_title: string;
  credits: number;
  expected_grade: string | null;
}

function getGPAColor(gpa: number): string {
  if (gpa >= 3.5) return "text-success";
  if (gpa >= 3.0) return "text-primary";
  if (gpa >= 2.5) return "text-warning";
  if (gpa >= 2.0) return "text-[hsl(30,90%,50%)]";
  return "text-destructive";
}

function getGPABgColor(gpa: number): string {
  if (gpa >= 3.5) return "border-success/30 bg-success/10";
  if (gpa >= 3.0) return "border-primary/30 bg-primary/10";
  if (gpa >= 2.5) return "border-warning/30 bg-warning/10";
  if (gpa >= 2.0) return "border-[hsl(30,90%,50%)]/30 bg-[hsl(30,90%,50%)]/10";
  return "border-destructive/30 bg-destructive/10";
}

function getStanding(gpa: number): { label: string; icon: React.ReactNode; color: string } {
  if (gpa >= 3.75)
    return { label: "Dean's List", icon: <Award className="h-4 w-4" />, color: "text-success" };
  if (gpa >= 2.0)
    return { label: "Good Standing", icon: <TrendingUp className="h-4 w-4" />, color: "text-primary" };
  if (gpa >= 1.75)
    return { label: "Academic Warning", icon: <AlertTriangle className="h-4 w-4" />, color: "text-warning" };
  return { label: "Academic Probation", icon: <AlertTriangle className="h-4 w-4" />, color: "text-destructive" };
}

let nextId = 1;

export default function GPACalculator() {
  const [currentGPA, setCurrentGPA] = useState<string>("");
  const [earnedCredits, setEarnedCredits] = useState<string>("");
  const [courses, setCourses] = useState<CourseEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  // Fetch transcript data on mount
  useEffect(() => {
    const fetchTranscriptData = async () => {
      try {
        const token = localStorage.getItem("access_token");
        if (!token) {
          setIsLoading(false);
          return;
        }

        const userType = localStorage.getItem("user_type");
        const currentStudentId = localStorage.getItem("current_student_id");
        
        // Build query params for advisor
        const queryParams = (userType === 'advisor' && currentStudentId) 
          ? `?student_id=${currentStudentId}` 
          : '';

        const response = await fetch(`http://localhost:8000/api/transcript/gpa-data/${queryParams}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          throw new Error("Failed to fetch transcript data");
        }

        const data = await response.json();

        // Set current GPA and credits
        if (data.current_cgpa > 0) {
          setCurrentGPA(data.current_cgpa.toFixed(2));
        }
        if (data.earned_credits > 0) {
          setEarnedCredits(data.earned_credits.toString());
        }

        // Set in-progress courses
        if (data.in_progress_courses && data.in_progress_courses.length > 0) {
          const inProgressCourses = data.in_progress_courses.map((course: any) => ({
            id: `course-${nextId++}`,
            course_code: course.course_code || "",
            course_title: course.course_title || "",
            credits: course.credits || 3,
            expected_grade: null,
          }));
          setCourses(inProgressCourses);

          toast({
            title: "Transcript Data Loaded",
            description: `Loaded ${data.in_progress_courses.length} in-progress course${data.in_progress_courses.length > 1 ? 's' : ''} from your transcript.`,
          });
        }
      } catch (error) {
        console.error("Error fetching transcript data:", error);
        // Silently fail - user can still manually enter data
      } finally {
        setIsLoading(false);
      }
    };

    fetchTranscriptData();
  }, [toast]);

  const addCourse = useCallback(() => {
    setCourses((prev) => [
      ...prev,
      {
        id: `course-${nextId++}`,
        course_code: "",
        course_title: "",
        credits: 3,
        expected_grade: null,
      },
    ]);
  }, []);

  const removeCourse = useCallback((id: string) => {
    setCourses((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const updateCourse = useCallback(
    (id: string, field: keyof CourseEntry, value: string | number | null) => {
      setCourses((prev) =>
        prev.map((c) => (c.id === id ? { ...c, [field]: value } : c))
      );
    },
    []
  );

  const { termGPA, estimatedCumulativeGPA, totalTermCredits, totalTermQP } = useMemo(() => {
    let totalQP = 0;
    let totalCr = 0;

    for (const c of courses) {
      if (c.expected_grade && GRADE_POINTS[c.expected_grade] !== undefined) {
        totalQP += GRADE_POINTS[c.expected_grade] * c.credits;
        totalCr += c.credits;
      }
    }

    const tGPA = totalCr > 0 ? totalQP / totalCr : 0;

    const priorGPA = parseFloat(currentGPA) || 0;
    const priorCredits = parseFloat(earnedCredits) || 0;
    const priorQP = priorGPA * priorCredits;
    const allCredits = priorCredits + totalCr;
    const cumGPA = allCredits > 0 ? (priorQP + totalQP) / allCredits : 0;

    return {
      termGPA: tGPA,
      estimatedCumulativeGPA: cumGPA,
      totalTermCredits: totalCr,
      totalTermQP: totalQP,
    };
  }, [courses, currentGPA, earnedCredits]);

  const resetAll = () => {
    setCurrentGPA("");
    setEarnedCredits("");
    setCourses([]);
  };

  const hasGrades = courses.some((c) => c.expected_grade !== null);
  const standing = hasGrades ? getStanding(estimatedCumulativeGPA) : null;

  // Loading state
  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col items-center justify-center py-24">
          <Loader2 className="h-10 w-10 text-cyan-400 animate-spin mb-4" />
          <p className="text-sm text-slate-500">Loading transcript data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-display text-slate-100 flex items-center gap-2">
            <Calculator className="h-5 w-5 text-cyan-400" />
            GPA & CGPA Calculator
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Predict your term and cumulative GPA based on expected grades
          </p>
        </div>
      </div>

      {/* Info banner */}
      <div className="bg-slate-900/30 backdrop-blur-sm border border-cyan-500/15 rounded-2xl p-4 flex items-start gap-3">
        <Info className="h-5 w-5 text-cyan-400 shrink-0 mt-0.5" />
        <p className="text-sm text-slate-400">
          {courses.length > 0
            ? "Your in-progress courses have been loaded from your transcript. Select expected grades to predict your GPA in real-time."
            : "Your current GPA has been loaded from your transcript. Add your in-progress courses and select expected grades to predict your GPA in real-time."
          }
        </p>
      </div>

      {/* Current Academic Record */}
      <div className="bg-slate-900/30 backdrop-blur-sm border border-white/[0.06] rounded-2xl overflow-hidden">
        <div className="px-6 pt-6 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-1 h-4 rounded-full bg-gradient-to-b from-cyan-400 to-blue-500" />
            <GraduationCap className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-semibold font-display text-slate-100">Current Academic Record</h3>
          </div>
        </div>
        <div className="px-6 pb-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-[10px] font-medium text-slate-500 uppercase tracking-[0.15em]">
                Current Cumulative GPA
              </label>
              <Input
                type="number"
                min="0"
                max="4"
                step="0.01"
                placeholder="e.g. 3.45"
                value={currentGPA}
                onChange={(e) => setCurrentGPA(e.target.value)}
                className="bg-slate-800/40 border-white/[0.06] text-slate-200 focus:border-cyan-500/30"
              />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-medium text-slate-500 uppercase tracking-[0.15em]">
                Total Earned Credits
              </label>
              <Input
                type="number"
                min="0"
                step="1"
                placeholder="e.g. 45"
                value={earnedCredits}
                onChange={(e) => setEarnedCredits(e.target.value)}
                className="bg-slate-800/40 border-white/[0.06] text-slate-200 focus:border-cyan-500/30"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Course Prediction Table */}
      <div className="bg-slate-900/30 backdrop-blur-sm border border-white/[0.06] rounded-2xl overflow-hidden">
        <div className="px-6 pt-6 pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-1 h-4 rounded-full bg-gradient-to-b from-violet-400 to-purple-500" />
              <h3 className="text-sm font-semibold font-display text-slate-100">⏳ Predict Your Grades</h3>
            </div>
            <button onClick={addCourse} className="px-3 py-1.5 rounded-lg bg-cyan-500/15 text-cyan-400 text-xs font-medium border border-cyan-500/20 hover:bg-cyan-500/20 transition-colors flex items-center gap-1">
              <Plus className="h-3.5 w-3.5" /> Add Course
            </button>
          </div>
          <p className="text-xs text-slate-500 mt-1 ml-3">
            Add your current semester courses and select expected grades
          </p>
        </div>
        <div className="px-6 pb-6">
          {courses.length === 0 ? (
            <div className="text-center py-10">
              <Calculator className="h-10 w-10 mx-auto mb-3 text-slate-700" />
              <p className="font-medium text-slate-400">No courses added yet</p>
              <p className="text-sm mt-1 text-slate-600">Click "Add Course" to start predicting your GPA</p>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Desktop table header */}
              <div className="hidden md:grid grid-cols-[1fr_1.5fr_80px_140px_80px_40px] gap-3 px-3 pb-2 border-b border-white/[0.04] text-[10px] font-medium text-slate-500 uppercase tracking-[0.15em]">
                <span>Course Code</span>
                <span>Course Title</span>
                <span>Credits</span>
                <span>Expected Grade</span>
                <span>QP</span>
                <span />
              </div>

              {courses.map((course) => {
                const qp =
                  course.expected_grade && GRADE_POINTS[course.expected_grade] !== undefined
                    ? (GRADE_POINTS[course.expected_grade] * course.credits).toFixed(1)
                    : "—";

                return (
                  <div
                    key={course.id}
                    className="grid grid-cols-1 md:grid-cols-[1fr_1.5fr_80px_140px_80px_40px] gap-3 items-center p-3 rounded-xl bg-white/[0.02] border border-white/[0.04]"
                  >
                    <Input
                      placeholder="e.g. CSC 201"
                      value={course.course_code}
                      onChange={(e) => updateCourse(course.id, "course_code", e.target.value)}
                      className="bg-slate-800/40 border-white/[0.06] font-mono text-sm text-slate-200 focus:border-cyan-500/30"
                    />
                    <Input
                      placeholder="Course Title"
                      value={course.course_title}
                      onChange={(e) => updateCourse(course.id, "course_title", e.target.value)}
                      className="bg-slate-800/40 border-white/[0.06] text-sm text-slate-200 focus:border-cyan-500/30"
                    />
                    <Input
                      type="number"
                      min="0"
                      max="6"
                      step="1"
                      value={course.credits}
                      onChange={(e) =>
                        updateCourse(course.id, "credits", parseFloat(e.target.value) || 0)
                      }
                      className="bg-slate-800/40 border-white/[0.06] text-sm text-slate-200 focus:border-cyan-500/30"
                    />
                    <Select
                      value={course.expected_grade || ""}
                      onValueChange={(v) =>
                        updateCourse(course.id, "expected_grade", v || null)
                      }
                    >
                      <SelectTrigger className="bg-slate-800/40 border-white/[0.06] text-sm text-slate-200">
                        <SelectValue placeholder="— Select —" />
                      </SelectTrigger>
                      <SelectContent>
                        {GRADES.map((g) => (
                          <SelectItem key={g} value={g}>
                            {g} ({GRADE_POINTS[g].toFixed(1)})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <span className="text-sm font-semibold text-slate-200 text-center md:text-left">
                      {qp}
                    </span>
                    <button
                      onClick={() => removeCourse(course.id)}
                      className="text-slate-600 hover:text-rose-400 transition-colors justify-self-center"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Results */}
      {hasGrades && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <div className="w-1 h-4 rounded-full bg-gradient-to-b from-emerald-400 to-teal-500" />
            <h2 className="text-sm font-semibold font-display text-slate-100">📈 Results</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div
              className={`bg-slate-900/30 backdrop-blur-sm rounded-2xl p-6 text-center border ${getGPABgColor(termGPA)}`}
            >
              <p className="text-xs font-medium text-slate-500 mb-2">
                Estimated Term GPA
              </p>
              <p className={`text-4xl font-bold font-display ${getGPAColor(termGPA)}`}>
                {termGPA.toFixed(2)}
              </p>
              <p className="text-[10px] text-slate-600 mt-2">
                {totalTermCredits} credits · {totalTermQP.toFixed(1)} quality points
              </p>
            </div>
            <div
              className={`bg-slate-900/30 backdrop-blur-sm rounded-2xl p-6 text-center border ${getGPABgColor(estimatedCumulativeGPA)}`}
            >
              <p className="text-xs font-medium text-slate-500 mb-2">
                Estimated Cumulative GPA
              </p>
              <p className={`text-4xl font-bold font-display ${getGPAColor(estimatedCumulativeGPA)}`}>
                {estimatedCumulativeGPA.toFixed(2)}
              </p>
              {standing && (
                <div className={`flex items-center justify-center gap-1.5 mt-2 text-xs ${standing.color}`}>
                  {standing.icon}
                  <span className="font-medium">{standing.label}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reset */}
      <div className="flex justify-end">
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" size="sm" disabled={courses.length === 0 && !currentGPA && !earnedCredits}>
              <RotateCcw className="h-4 w-4 mr-1" /> Reset Calculator
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Reset Calculator?</AlertDialogTitle>
              <AlertDialogDescription>
                This will clear all courses and your academic record. This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={resetAll}>Reset</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}

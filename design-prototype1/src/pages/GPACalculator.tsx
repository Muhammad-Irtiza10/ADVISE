import React, { useState, useMemo } from 'react';
import {
  Calculator,
  Plus,
  Trash2,
  Info,
  Award,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';

interface CourseRow {
  id: number;
  code: string;
  title: string;
  credits: number;
  grade: string;
}

const gradePoints: Record<string, number> = {
  A: 4.0, 'A-': 3.7, 'B+': 3.3, B: 3.0, 'B-': 2.7,
  'C+': 2.3, C: 2.0, 'C-': 1.7, 'D+': 1.3, D: 1.0, F: 0.0,
};

const initialCourses: CourseRow[] = [
  { id: 1, code: 'CSC 490', title: 'Senior Design Project II', credits: 3, grade: '' },
  { id: 2, code: 'CSC 460', title: 'Machine Learning', credits: 3, grade: '' },
  { id: 3, code: 'CSC 445', title: 'Computer Networks', credits: 3, grade: '' },
  { id: 4, code: 'MTH 302', title: 'Numerical Analysis', credits: 3, grade: '' },
  { id: 5, code: 'ENG 204', title: 'Technical Writing', credits: 3, grade: '' },
];

const GPACalculator: React.FC = () => {
  const [courses, setCourses] = useState<CourseRow[]>(initialCourses);
  const [currentGPA, setCurrentGPA] = useState(3.72);
  const [earnedCredits, setEarnedCredits] = useState(96);

  const addCourse = () => {
    setCourses([...courses, { id: Date.now(), code: '', title: '', credits: 3, grade: '' }]);
  };
  const removeCourse = (id: number) => setCourses(courses.filter((c) => c.id !== id));
  const updateCourse = (id: number, field: keyof CourseRow, value: string | number) => {
    setCourses(courses.map((c) => (c.id === id ? { ...c, [field]: value } : c)));
  };

  const hasGrades = courses.some((c) => c.grade);

  const { termGPA, cumulativeGPA, termCredits, termQualityPoints } = useMemo(() => {
    const graded = courses.filter((c) => c.grade && gradePoints[c.grade] !== undefined);
    if (!graded.length) return { termGPA: 0, cumulativeGPA: currentGPA, termCredits: 0, termQualityPoints: 0 };
    const tc = graded.reduce((s, c) => s + c.credits, 0);
    const tqp = graded.reduce((s, c) => s + c.credits * gradePoints[c.grade], 0);
    const tg = tqp / tc;
    const total = earnedCredits + tc;
    const cg = (currentGPA * earnedCredits + tqp) / total;
    return { termGPA: tg, cumulativeGPA: cg, termCredits: tc, termQualityPoints: tqp };
  }, [courses, currentGPA, earnedCredits]);

  const gpaColor = (g: number) => {
    if (g >= 3.5) return 'text-emerald-400';
    if (g >= 3.0) return 'text-cyan-400';
    if (g >= 2.5) return 'text-amber-400';
    return 'text-rose-400';
  };

  const standing =
    cumulativeGPA >= 3.5
      ? "Dean's List"
      : cumulativeGPA >= 2.0
      ? 'Good Standing'
      : 'Academic Warning';

  const standingStyle =
    cumulativeGPA >= 3.5
      ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/15'
      : cumulativeGPA >= 2.0
      ? 'text-cyan-400 bg-cyan-500/10 border-cyan-500/15'
      : 'text-rose-400 bg-rose-500/10 border-rose-500/15';

  return (
    <div className="max-w-5xl mx-auto space-y-8 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold font-display text-slate-100 flex items-center gap-3">
          <Calculator className="w-6 h-6 text-cyan-400" />
          GPA & CGPA Calculator
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Predict your term and cumulative GPA based on expected grades
        </p>
      </div>

      {/* Info */}
      <GlassCard className="p-4 border-cyan-500/[0.08]">
        <div className="flex items-start gap-3">
          <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
          <p className="text-xs text-slate-400">
            Your in-progress courses have been auto-loaded. Select expected grades to
            see your predicted GPA.
          </p>
        </div>
      </GlassCard>

      {/* Current Record */}
      <div className="grid grid-cols-2 gap-4">
        <GlassCard className="p-5">
          <label className="text-[10px] text-slate-600 uppercase tracking-wider">
            Current Cumulative GPA
          </label>
          <input
            type="number"
            value={currentGPA}
            onChange={(e) => setCurrentGPA(parseFloat(e.target.value) || 0)}
            step={0.01}
            className="mt-2 w-full px-4 py-3 bg-slate-800/40 border border-white/[0.06] rounded-xl text-lg font-bold text-slate-200 outline-none focus:border-cyan-500/20 transition-colors"
          />
        </GlassCard>
        <GlassCard className="p-5">
          <label className="text-[10px] text-slate-600 uppercase tracking-wider">
            Total Earned Credits
          </label>
          <input
            type="number"
            value={earnedCredits}
            onChange={(e) => setEarnedCredits(parseInt(e.target.value) || 0)}
            className="mt-2 w-full px-4 py-3 bg-slate-800/40 border border-white/[0.06] rounded-xl text-lg font-bold text-slate-200 outline-none focus:border-cyan-500/20 transition-colors"
          />
        </GlassCard>
      </div>

      {/* Course Table */}
      <GlassCard className="p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-sm font-semibold font-display text-slate-100">
            Predict Your Grades
          </h2>
          <button
            onClick={addCourse}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/10 text-cyan-400 text-[11px] font-medium hover:bg-cyan-500/15 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> Add Course
          </button>
        </div>

        <div className="space-y-2">
          {/* Header */}
          <div className="grid grid-cols-12 gap-3 px-3 pb-2 border-b border-white/[0.04]">
            <span className="col-span-2 text-[10px] text-slate-600 uppercase tracking-wider">Code</span>
            <span className="col-span-4 text-[10px] text-slate-600 uppercase tracking-wider">Title</span>
            <span className="col-span-1 text-[10px] text-slate-600 uppercase tracking-wider text-center">Cr</span>
            <span className="col-span-2 text-[10px] text-slate-600 uppercase tracking-wider text-center">Grade</span>
            <span className="col-span-2 text-[10px] text-slate-600 uppercase tracking-wider text-center">Pts</span>
            <span className="col-span-1" />
          </div>

          {courses.map((course) => (
            <div
              key={course.id}
              className="grid grid-cols-12 gap-3 items-center px-3 py-2.5 rounded-xl bg-white/[0.015] hover:bg-white/[0.025] transition-colors"
            >
              <input
                value={course.code}
                onChange={(e) => updateCourse(course.id, 'code', e.target.value)}
                className="col-span-2 bg-transparent text-sm text-cyan-400 font-medium outline-none"
                placeholder="CSC 101"
              />
              <input
                value={course.title}
                onChange={(e) => updateCourse(course.id, 'title', e.target.value)}
                className="col-span-4 bg-transparent text-sm text-slate-300 outline-none"
                placeholder="Course Title"
              />
              <input
                type="number"
                value={course.credits}
                onChange={(e) => updateCourse(course.id, 'credits', parseInt(e.target.value) || 0)}
                className="col-span-1 bg-transparent text-sm text-slate-400 text-center outline-none"
              />
              <select
                value={course.grade}
                onChange={(e) => updateCourse(course.id, 'grade', e.target.value)}
                className="col-span-2 bg-slate-800/40 border border-white/[0.06] rounded-lg px-2 py-1.5 text-sm text-slate-200 outline-none focus:border-cyan-500/20 text-center cursor-pointer"
              >
                <option value="">Select</option>
                {Object.keys(gradePoints).map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
              <span className="col-span-2 text-sm text-slate-500 text-center">
                {course.grade ? (course.credits * gradePoints[course.grade]).toFixed(1) : '-'}
              </span>
              <button
                onClick={() => removeCourse(course.id)}
                className="col-span-1 flex justify-center text-slate-700 hover:text-rose-400 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </GlassCard>

      {/* Results */}
      {hasGrades && (
        <div className="grid grid-cols-2 gap-4 animate-slide-up">
          <GlassCard className="p-6 text-center">
            <p className="text-[10px] text-slate-600 uppercase tracking-wider mb-2">
              Estimated Term GPA
            </p>
            <p className={`text-4xl font-bold ${gpaColor(termGPA)}`}>
              {termGPA.toFixed(2)}
            </p>
            <p className="text-xs text-slate-600 mt-2">
              {termQualityPoints.toFixed(1)} quality points • {termCredits} credits
            </p>
          </GlassCard>
          <GlassCard className="p-6 text-center">
            <p className="text-[10px] text-slate-600 uppercase tracking-wider mb-2">
              Estimated Cumulative GPA
            </p>
            <p className={`text-4xl font-bold ${gpaColor(cumulativeGPA)}`}>
              {cumulativeGPA.toFixed(2)}
            </p>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-medium mt-3 border ${standingStyle}`}
            >
              {cumulativeGPA >= 3.5 ? (
                <Award className="w-3 h-3" />
              ) : (
                <AlertTriangle className="w-3 h-3" />
              )}
              {standing}
            </span>
          </GlassCard>
        </div>
      )}

      {/* Reset */}
      <div className="flex justify-center">
        <button
          onClick={() => setCourses(initialCourses)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs text-slate-600 hover:text-slate-400 hover:bg-white/[0.02] transition-all"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Calculator
        </button>
      </div>
    </div>
  );
};

export default GPACalculator;

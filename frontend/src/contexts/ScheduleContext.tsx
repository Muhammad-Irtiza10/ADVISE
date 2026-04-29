import React, { createContext, useContext, useState, useCallback, ReactNode, Dispatch, SetStateAction } from "react";
import { Section, CourseSelections } from "@/types/course";
import { TERMS, fetchCoursesFromAPI } from "@/services/scheduleService";
import { useToast } from "@/hooks/use-toast";

interface ScheduleState {
  selectedTerm: string;
  setSelectedTerm: (term: string) => void;
  sections: Section[];
  setSections: (sections: Section[]) => void;
  courseSelections: CourseSelections;
  setCourseSelections: Dispatch<SetStateAction<CourseSelections>>;
  addCourse: (courseCode: string) => void;
  removeCourse: (courseCode: string) => void;
  updatePreference: (courseCode: string, field: "instructor" | "day_pattern", value: string | null) => void;
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;
  fetchCourses: () => Promise<void>;
}

const ScheduleContext = createContext<ScheduleState | undefined>(undefined);

export function ScheduleProvider({ children }: { children: ReactNode }) {
  const [selectedTerm, setSelectedTerm] = useState(TERMS[0]?.id ?? "");
  const [sections, setSections] = useState<Section[]>([]);
  const [courseSelections, setCourseSelections] = useState<CourseSelections>({});
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const fetchCourses = useCallback(async () => {
    if (!selectedTerm) {
      setSections([]);
      return;
    }

    setIsLoading(true);
    try {
      const courses = await fetchCoursesFromAPI(selectedTerm);
      setSections(courses);
      toast({
        title: "Success",
        description: `Fetched ${courses.length} course sections`,
      });
    } catch (error) {
      console.error("Error fetching courses:", error);
      toast({
        title: "Failed to fetch courses",
        description: "Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [selectedTerm, toast]);

  const addCourse = (courseCode: string) => {
    setCourseSelections((prev) => ({
      ...prev,
      [courseCode]: { instructor: null, day_pattern: null },
    }));
  };

  const removeCourse = (courseCode: string) => {
    setCourseSelections((prev) => {
      const next = { ...prev };
      delete next[courseCode];
      return next;
    });
  };

  const updatePreference = (courseCode: string, field: "instructor" | "day_pattern", value: string | null) => {
    setCourseSelections((prev) => ({
      ...prev,
      [courseCode]: {
        ...prev[courseCode],
        [field]: value,
        ...(field === "instructor" ? { day_pattern: null } : {}),
      },
    }));
  };

  return (
    <ScheduleContext.Provider
      value={{
        selectedTerm,
        setSelectedTerm,
        sections,
        setSections,
        courseSelections,
        setCourseSelections,
        addCourse,
        removeCourse,
        updatePreference,
        isLoading,
        setIsLoading,
        fetchCourses,
      }}
    >
      {children}
    </ScheduleContext.Provider>
  );
}

export function useScheduleState() {
  const context = useContext(ScheduleContext);
  if (!context) throw new Error("useScheduleState must be used within ScheduleProvider");
  return context;
}

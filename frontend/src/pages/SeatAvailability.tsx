import { useState, useMemo, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useScheduleState } from "@/contexts/ScheduleContext";
import { Section, ScheduleOption } from "@/types/course";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Search, Download, Plus, X, ChevronDown, ChevronUp, ChevronLeft, ChevronRight, Bell, BellOff } from "lucide-react";
import { TERMS, fetchTermsFromAPI, parseTimeSlots, getDayPattern, generateSchedules, detectCourseConflicts } from "@/services/scheduleService";
import { useToast } from "@/hooks/use-toast";

interface ScheduleExportMeta {
  studentName: string;
  studentId: string;
  generatedByAdvisor: boolean;
}

export default function SeatAvailability() {
  const {
    selectedTerm,
    setSelectedTerm,
    sections,
    fetchCourses,
    isLoading,
    courseSelections,
    removeCourse,
    updatePreference,
    setCourseSelections,
  } = useScheduleState();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [search, setSearch] = useState("");
  const [showFull, setShowFull] = useState(false);
  const [expandedCourse, setExpandedCourse] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 30;
  const hasFetchedOnMount = useRef(false);
  const [watchlist, setWatchlist] = useState<Set<string>>(new Set());
  const [showAdvisorIdentityDialog, setShowAdvisorIdentityDialog] = useState(false);
  const [advisorStudentNameInput, setAdvisorStudentNameInput] = useState("");
  const [advisorStudentIdInput, setAdvisorStudentIdInput] = useState("");

  const [showTeaserDialog, setShowTeaserDialog] = useState(false);
  const [teaserEmail, setTeaserEmail] = useState("");
  const [teaserPendingSection, setTeaserPendingSection] = useState<Section | null>(null);
  const isTeaserMode = window.location.pathname.startsWith('/teaser');
  const apiBaseUrl = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/$/, "");

  const submitTeaserWatchlist = async () => {
    if (!teaserEmail || !teaserEmail.includes('@') || !teaserPendingSection) {
      toast({ title: "Invalid email", variant: "destructive" });
      return;
    }
    try {
      const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:8000";
      const res = await fetch(`${apiUrl}/api/schedule/public/watchlist/add/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: teaserEmail,
          course_code: teaserPendingSection.course_code,
          section_no: teaserPendingSection.section_number,
          term: selectedTerm
        })
      });
      if (res.ok) {
        toast({ title: "Added to Public Watchlist!", description: "You will receive an email if a seat opens." });
        setWatchlist((prev) => {
          const next = new Set(prev);
          next.add(teaserPendingSection.section_key);
          return next;
        });
        setShowTeaserDialog(false);
      } else {
        const d = await res.json();
        toast({ title: "Error", description: d.error || "Failed", variant: "destructive" });
      }
    } catch (e) {
      toast({ title: "Network error", variant: "destructive" });
    }
  };

  const pendingScheduleOptionsRef = useRef<ScheduleOption[] | null>(null);
  const isTeaser = window.location.pathname.includes('/teaser');
  const userType = isTeaser ? "student" : (localStorage.getItem("user_type") || "student");
  const advisorContextStudentId = isTeaser ? "" : (localStorage.getItem("current_student_id") || "").trim();
  const advisorContextStudentName = isTeaser ? "" : (localStorage.getItem("current_student_name") || "").trim();

  const filtered = useMemo(() => {
    let result = sections;
    if (showFull) {
      result = result.filter((s) => s.is_full);
    } else {
      result = result.filter((s) => !s.is_full);
    }
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (s) =>
          s.course_code.toLowerCase().includes(q) ||
          s.course_title.toLowerCase().includes(q) ||
          s.teacher.toLowerCase().includes(q)
      );
    }
    return result;
  }, [sections, search, showFull]);

  const totalPages = Math.ceil(filtered.length / pageSize);

  const displayedSections = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    return filtered.slice(startIndex, endIndex);
  }, [filtered, currentPage, pageSize]);

  // Reset to page 1 when search changes or new courses are fetched
  useEffect(() => {
    setCurrentPage(1);
  }, [search, sections]);

  // Auto-fetch courses on mount with Spring 2026 as default
  useEffect(() => {
    if (!hasFetchedOnMount.current) {
      hasFetchedOnMount.current = true;
      fetchCourses();
    }
  }, [fetchCourses]);

  // Fetch terms from backend on mount
  useEffect(() => {
    const loadTerms = async () => {
      try {
        const loadedTerms = await fetchTermsFromAPI();
        if (loadedTerms.length > 0 && !loadedTerms.some((t) => t.id === selectedTerm)) {
          setSelectedTerm(loadedTerms[0].id);
        }
      } catch (error) {
        console.error("Error loading terms:", error);
      }
    };
    
    loadTerms();
  }, [selectedTerm, setSelectedTerm]);

  // Load watchlist from backend
  useEffect(() => {
    const loadWatchlist = async () => {
      try {
        const token = localStorage.getItem("access_token");
        if (!token) return;

        const userType = isTeaser ? "student" : (localStorage.getItem("user_type") || "student");
        const currentStudentId = isTeaser ? null : localStorage.getItem("current_student_id");
        
        // Build query params for advisor
        const queryParams = (userType === 'advisor' && currentStudentId) 
          ? `&student_id=${currentStudentId}` 
          : '';

        console.log("[WATCHLIST] Loading watchlist...");
        console.log("[WATCHLIST] User type:", userType);
        console.log("[WATCHLIST] Current student ID:", currentStudentId);
        console.log("[WATCHLIST] Query params:", queryParams);
        console.log("[WATCHLIST] Full URL:", `${apiBaseUrl}/api/schedule/watchlist/?term=${selectedTerm}${queryParams}`);

        const response = await fetch(
          `${apiBaseUrl}/api/schedule/watchlist/?term=${selectedTerm}${queryParams}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );

        if (response.ok) {
          const data = (await response.json()) as Array<{ section_key: string }>;
          console.log("[WATCHLIST] Response received:", data);
          console.log("[WATCHLIST] Number of items:", data.length);
          const watchedKeys = new Set<string>(data.map((item) => item.section_key));
          console.log("[WATCHLIST] Watchlist keys:", Array.from(watchedKeys));
          setWatchlist(watchedKeys);
        } else {
          console.error("[WATCHLIST] Error response:", response.status, response.statusText);
        }
      } catch (error) {
        console.error("[WATCHLIST] Error loading watchlist:", error);
      }
    };

    if (selectedTerm) {
      loadWatchlist();
    }
  }, [selectedTerm, isTeaser]);

  // Handle watchlist toggle
  const toggleWatchlist = async (section: Section) => {
    if (isTeaserMode) {
      setTeaserPendingSection(section);
      setShowTeaserDialog(true);
      return;
    }

    const token = localStorage.getItem("access_token");
    if (!token) {
      toast({
        title: "Authentication required",
        description: "Please log in to use the watchlist feature.",
        variant: "destructive",
      });
      return;
    }

    const isWatched = watchlist.has(section.section_key);

    try {
      if (isWatched) {
        // Remove from watchlist
        const userType = isTeaser ? "student" : (localStorage.getItem("user_type") || "student");
        const currentStudentId = isTeaser ? null : localStorage.getItem("current_student_id");
        
        // Build query params for advisor
        const queryParams = (userType === 'advisor' && currentStudentId) 
          ? `?student_id=${currentStudentId}` 
          : '';
        
        const response = await fetch(
          `${apiBaseUrl}/api/schedule/watchlist/remove/${encodeURIComponent(section.section_key)}/${queryParams}`,
          {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
          }
        );

        if (response.ok) {
          setWatchlist((prev) => {
            const next = new Set(prev);
            next.delete(section.section_key);
            return next;
          });
          toast({
            title: "Removed from watchlist",
            description: `${section.course_code} removed. You won't be notified.`,
          });
        } else {
          // Handle error response
          const errorData = await response.json().catch(() => ({}));
          toast({
            title: "Failed to remove from watchlist",
            description: errorData.detail || errorData.error || "Please log in again and try.",
            variant: "destructive",
          });
        }
      } else {
        // Add to watchlist
        const userType = isTeaser ? "student" : (localStorage.getItem("user_type") || "student");
        const currentStudentId = isTeaser ? null : localStorage.getItem("current_student_id");
        
        // Build query params for advisor
        const queryParams = (userType === 'advisor' && currentStudentId) 
          ? `?student_id=${currentStudentId}` 
          : '';
        
        const response = await fetch(
          `${apiBaseUrl}/api/schedule/watchlist/add/${queryParams}`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              term: selectedTerm,
              course_code: section.course_code,
              section_number: section.section_number,
              section_key: section.section_key,
            }),
          }
        );

        if (response.ok) {
          setWatchlist((prev) => new Set(prev).add(section.section_key));
          toast({
            title: "Added to watchlist",
            description: `You'll be notified when a seat opens in ${section.course_code}.`,
          });
        } else {
          // Handle error response
          const errorData = await response.json().catch(() => ({}));
          toast({
            title: "Failed to add to watchlist",
            description: errorData.detail || errorData.error || "Please log in again and try.",
            variant: "destructive",
          });
        }
      }
    } catch (error) {
      console.error("Error toggling watchlist:", error);
      toast({
        title: "Error",
        description: "Failed to update watchlist. Please try again.",
        variant: "destructive",
      });
    }
  };

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    const showEllipsisThreshold = 7;

    if (totalPages <= showEllipsisThreshold) {
      // Show all pages if total is 7 or less
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      // Always show first page
      pages.push(1);

      if (currentPage > 3) {
        pages.push('...');
      }

      // Show pages around current page
      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);

      for (let i = start; i <= end; i++) {
        pages.push(i);
      }

      if (currentPage < totalPages - 2) {
        pages.push('...');
      }

      // Always show last page
      if (totalPages > 1) {
        pages.push(totalPages);
      }
    }

    return pages;
  };

  const uniqueCourses = useMemo(() => {
    const map = new Map<string, string>();
    sections.forEach((s) => map.set(s.course_code, s.course_title));
    return map;
  }, [sections]);

  const getInstructors = (courseCode: string) => {
    const instructors = new Set<string>();
    sections.filter((s) => s.course_code === courseCode).forEach((s) => instructors.add(s.teacher));
    return Array.from(instructors);
  };

  const getDayPatterns = (courseCode: string, instructor: string | null) => {
    const patterns = new Set<string>();
    sections
      .filter((s) => s.course_code === courseCode && (!instructor || s.teacher === instructor))
      .forEach((s) => patterns.add(getDayPattern(parseTimeSlots(s.day_time_raw))));
    return Array.from(patterns);
  };

  const getMatchingSections = (courseCode: string, instructor: string | null, dayPattern: string | null) => {
    return sections.filter((s) => {
      if (s.course_code !== courseCode) return false;
      if (instructor && s.teacher !== instructor) return false;
      if (dayPattern && getDayPattern(parseTimeSlots(s.day_time_raw)) !== dayPattern) return false;
      return true;
    });
  };

  const getAutoPreferencesForCourse = (courseCode: string) => {
    const courseSections = sections.filter((s) => s.course_code === courseCode);
    const instructors = Array.from(new Set(courseSections.map((s) => s.teacher).filter(Boolean)));

    if (instructors.length !== 1) {
      return { instructor: null, day_pattern: null };
    }

    const onlyInstructor = instructors[0];
    const dayPatterns = Array.from(
      new Set(
        courseSections
          .filter((s) => s.teacher === onlyInstructor)
          .map((s) => getDayPattern(parseTimeSlots(s.day_time_raw)))
      )
    ).filter((pattern) => pattern !== "No Schedule");

    if (dayPatterns.length === 1) {
      return { instructor: onlyInstructor, day_pattern: dayPatterns[0] };
    }

    return { instructor: onlyInstructor, day_pattern: null };
  };

  const handleAddCourse = (courseCode: string) => {
    if (courseSelections[courseCode]) return;

    const defaults = getAutoPreferencesForCourse(courseCode);
    setCourseSelections((prev) => ({
      ...prev,
      [courseCode]: defaults,
    }));
  };

  const allPrefsSelected = Object.values(courseSelections).every((p) => p.instructor && p.day_pattern);
  const hasSelections = Object.keys(courseSelections).length > 0;

  const resolveAdvisorExportMeta = (): ScheduleExportMeta | null => {
    if (userType !== "advisor") return null;

    const studentId = localStorage.getItem("current_student_id")?.trim() || "";
    const studentName = localStorage.getItem("current_student_name")?.trim() || "";

    if (studentId) {
      return {
        studentName: studentName || "Selected Student",
        studentId,
        generatedByAdvisor: true,
      };
    }

    return null;
  };

  const finalizeScheduleGeneration = (scheduleOptions: ScheduleOption[], exportMeta: ScheduleExportMeta | null = null) => {
    sessionStorage.setItem("scheduleResults", JSON.stringify(scheduleOptions));
    if (exportMeta) {
      sessionStorage.setItem("scheduleResultsMeta", JSON.stringify(exportMeta));
    } else {
      sessionStorage.removeItem("scheduleResultsMeta");
    }

    toast({
      title: "✓ Schedules Generated",
      description: `Found ${scheduleOptions.length} valid schedule option${scheduleOptions.length > 1 ? "s" : ""}.`,
    });

    setGenerating(false);
      
      if (isTeaser) {
      navigate("/teaser/schedule-results");
    } else {
      navigate("/dashboard/schedule-results");
    }
  };

    const submitAdvisorIdentity = () => {
    const studentName = advisorStudentNameInput.trim();
    const studentId = advisorStudentIdInput.trim();

    if (!studentName || !studentId) {
      toast({
        title: "Missing student details",
        description: "Enter both student name and student ID before continuing.",
        variant: "destructive",
      });
      return;
    }

    const pending = pendingScheduleOptionsRef.current;
    if (!pending) {
      setShowAdvisorIdentityDialog(false);
      setGenerating(false);
      return;
    }

    setShowAdvisorIdentityDialog(false);
    finalizeScheduleGeneration(pending, {
      studentName,
      studentId,
      generatedByAdvisor: true,
    });
    pendingScheduleOptionsRef.current = null;
  };

  const handleGenerate = () => {
    setGenerating(true);
    setTimeout(() => {
      const sectionsByCourse = new Map<string, Section[]>();
      for (const [code, prefs] of Object.entries(courseSelections)) {
        const matching = getMatchingSections(code, prefs.instructor, prefs.day_pattern);
        sectionsByCourse.set(code, matching);
      }

      // Check for total conflicts first
      const conflicts = detectCourseConflicts(sectionsByCourse);
      
      if (conflicts.length > 0) {
        // Build a detailed conflict message
        const conflictMessages = conflicts.map(conflict => {
          const times = conflict.conflictTimes.map(ct => `${ct.day} (${ct.time1} vs ${ct.time2})`).join(", ");
          return `• ${conflict.course1} conflicts with ${conflict.course2} on ${times}`;
        }).join("\n");
        
        toast({
          title: "⚠️ Course Conflicts Detected",
          description: `The following courses have complete scheduling conflicts:\n\n${conflictMessages}\n\nPlease adjust your instructor or day preferences to resolve these conflicts.`,
          variant: "destructive",
        });
        setGenerating(false);
        return;
      }

      // Generate schedules
      const schedules = generateSchedules(sectionsByCourse);
      
      if (schedules.length === 0) {
        toast({
          title: "No Valid Schedules Found",
          description: "Could not find any conflict-free schedule combinations. Try adjusting your preferences.",
          variant: "destructive",
        });
        setGenerating(false);
        return;
      }

      const scheduleOptions = schedules.map((scheduleSections) => ({ sections: scheduleSections }));

      if (userType === "advisor" || isTeaser) {
        const exportMeta = resolveAdvisorExportMeta();
        if (exportMeta) {
          finalizeScheduleGeneration(scheduleOptions, exportMeta);
          return;
        }

        pendingScheduleOptionsRef.current = scheduleOptions;
        setAdvisorStudentNameInput("");
        setAdvisorStudentIdInput("");
        setShowAdvisorIdentityDialog(true);
        setGenerating(false);
        return;
      }

      finalizeScheduleGeneration(scheduleOptions);
    }, 600);
  };

  return (
    <>
      <Dialog
        open={showAdvisorIdentityDialog}
        onOpenChange={(open) => {
          setShowAdvisorIdentityDialog(open);
          if (!open) {
            pendingScheduleOptionsRef.current = null;
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Student Details Required</DialogTitle>
            <DialogDescription>
              Enter student name and ID to attach this generated schedule to CSV and PDF exports.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-sm text-muted-foreground">Student Name</label>
              <Input
                value={advisorStudentNameInput}
                onChange={(e) => setAdvisorStudentNameInput(e.target.value)}
                placeholder="Enter full name"
              />
            </div>
            <div>
              <label className="text-sm text-muted-foreground">Student ID</label>
              <Input
                value={advisorStudentIdInput}
                onChange={(e) => setAdvisorStudentIdInput(e.target.value)}
                placeholder="Enter student ID"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdvisorIdentityDialog(false)}>
              Cancel
            </Button>
            <Button onClick={submitAdvisorIdentity}>Continue</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-6 animate-fade-in">
      {/* Header with term selector */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Seat Availability</h1>
          <p className="text-muted-foreground mt-1">Browse courses and build your schedule</p>
          {userType === "advisor" && (
            <p className="text-sm mt-2 inline-flex items-center gap-2 bg-cyan-500/10 text-cyan-300/90 rounded-xl px-3 py-1.5 border border-cyan-500/20">
              <span className="w-2 h-2 rounded-full bg-cyan-400" />
              {advisorContextStudentId
                ? `Export target: ${advisorContextStudentName || "Selected Student"} (ID: ${advisorContextStudentId})`
                : "No student transcript selected yet. You will be asked for student name and ID before schedule export."}
            </p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <Select value={selectedTerm} onValueChange={setSelectedTerm}>
            <SelectTrigger className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TERMS.map((term) => (
                <SelectItem key={term.id} value={term.id}>
                  {term.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={fetchCourses} disabled={isLoading} size="sm">
            {isLoading ? "Loading..." : "Fetch Courses"}
          </Button>
        </div>
      </div>

      {sections.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24">
          <div className="glass-card p-8 text-center max-w-md">
            <Download className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-foreground mb-2">No Courses Loaded</h2>
            <p className="text-muted-foreground mb-6">
              Select a term above and click "Fetch Courses" to get started.
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by code, title, or instructor..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 bg-card border-border"
              />
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={showFull} onCheckedChange={setShowFull} />
              <span className="text-sm text-muted-foreground">Show only full sections</span>
            </div>
          </div>

          {/* Course table */}
          <div className="glass-card overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-secondary/20">
              <p className="text-sm text-muted-foreground">
                Showing <span className="font-medium text-foreground">{(currentPage - 1) * pageSize + 1}</span> to <span className="font-medium text-foreground">{Math.min(currentPage * pageSize, filtered.length)}</span> of <span className="font-medium text-foreground">{filtered.length}</span> courses
              </p>
              {totalPages > 1 && (
                <p className="text-sm text-muted-foreground">
                  Page <span className="font-medium text-foreground">{currentPage}</span> of <span className="font-medium text-foreground">{totalPages}</span>
                </p>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-secondary/30">
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Code</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Section</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Title</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Seats</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Instructor</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Days/Times</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Action</th>
                    <th className="text-left px-4 py-3 font-medium text-muted-foreground">Watch</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedSections.map((section) => (
                    <tr key={section.section_key} className="border-b border-border/50 hover:bg-secondary/20">
                      <td className="px-4 py-3 font-medium text-foreground">{section.course_code}</td>
                      <td className="px-4 py-3 text-muted-foreground">{section.section_number}</td>
                      <td className="px-4 py-3 text-foreground">{section.course_title}</td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={section.is_full ? "destructive" : section.available_seats < 10 ? "default" : "secondary"}
                          className={
                            section.is_full
                              ? ""
                              : section.available_seats < 10
                              ? "bg-warning/20 text-warning border-warning/30"
                              : "bg-success/20 text-success border-success/30"
                          }
                        >
                          {section.available_seats}/{section.capacity}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{section.teacher}</td>
                      <td className="px-4 py-3 text-muted-foreground max-w-xs truncate">{section.day_time_raw}</td>
                      <td className="px-4 py-3">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            if (!courseSelections[section.course_code]) {
                              handleAddCourse(section.course_code);
                            }
                          }}
                          disabled={!!courseSelections[section.course_code]}
                        >
                          <Plus className="h-4 w-4 mr-1" /> Add
                        </Button>
                      </td>
                      <td className="px-4 py-3">
                        {section.is_full ? (
                          <Button
                            size="sm"
                            variant={watchlist.has(section.section_key) ? "secondary" : "ghost"}
                            onClick={() => toggleWatchlist(section)}
                            className="h-7 text-xs"
                          >
                            {watchlist.has(section.section_key) ? (
                              <>
                                <BellOff className="h-3 w-3 mr-1" /> Watching
                              </>
                            ) : (
                              <>
                                <Bell className="h-3 w-3 mr-1" /> Notify Me
                              </>
                            )}
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 px-4 py-3 border-t border-border bg-secondary/10">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                  className="h-8 w-8 p-0"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                
                {getPageNumbers().map((page, idx) => (
                  page === '...' ? (
                    <span key={`ellipsis-${idx}`} className="px-2 text-muted-foreground">...</span>
                  ) : (
                    <Button
                      key={page}
                      size="sm"
                      variant={currentPage === page ? "default" : "outline"}
                      onClick={() => setCurrentPage(page as number)}
                      className={`h-8 w-8 p-0 ${currentPage === page ? 'bg-primary text-primary-foreground' : ''}`}
                    >
                      {page}
                    </Button>
                  )
                ))}
                
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                  className="h-8 w-8 p-0"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>

          {/* Selected courses & preferences */}
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-foreground">Course Preferences</h2>
            {hasSelections && (
              <Button
                onClick={handleGenerate}
                disabled={!allPrefsSelected || generating}
                className="bg-primary hover:bg-primary/90"
              >
                {generating ? "Generating..." : "Generate Schedules"}
              </Button>
            )}
          </div>

          {!hasSelections ? (
            <div className="glass-card p-8 text-center">
              <p className="text-muted-foreground">
                Add courses from the table above to start building your schedule.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {Object.entries(courseSelections).map(([code, prefs]) => {
                const courseTitle = uniqueCourses.get(code);
                const instructors = getInstructors(code);
                const dayPatterns = getDayPatterns(code, prefs.instructor);
                const matchingSections = getMatchingSections(code, prefs.instructor, prefs.day_pattern);
                const isExpanded = expandedCourse === code;

                return (
                  <div key={code} className="glass-card p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h3 className="font-semibold text-foreground">{code}</h3>
                        <p className="text-sm text-muted-foreground">{courseTitle}</p>
                      </div>
                      <Button size="icon" variant="ghost" onClick={() => removeCourse(code)}>
                        <X className="h-4 w-4" />
                      </Button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                      <div>
                        <label className="text-xs text-muted-foreground mb-1.5 block">Instructor</label>
                        <Select
                          value={prefs.instructor || ""}
                          onValueChange={(val) => updatePreference(code, "instructor", val)}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select instructor" />
                          </SelectTrigger>
                          <SelectContent>
                            {instructors.map((inst) => (
                              <SelectItem key={inst} value={inst}>
                                {inst}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div>
                        <label className="text-xs text-muted-foreground mb-1.5 block">Day Pattern</label>
                        <Select
                          value={prefs.day_pattern || ""}
                          onValueChange={(val) => updatePreference(code, "day_pattern", val)}
                          disabled={!prefs.instructor}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select days" />
                          </SelectTrigger>
                          <SelectContent>
                            {dayPatterns.map((pattern) => (
                              <SelectItem key={pattern} value={pattern}>
                                {pattern}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {prefs.instructor && prefs.day_pattern && (
                      <div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setExpandedCourse(isExpanded ? null : code)}
                          className="w-full justify-between text-muted-foreground hover:text-foreground"
                        >
                          <span className="text-xs">
                            {matchingSections.length} matching section{matchingSections.length !== 1 ? "s" : ""}
                          </span>
                          {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                        </Button>

                        {isExpanded && (
                          <div className="mt-2 space-y-1 border-t border-border pt-2">
                            {matchingSections.map((sec) => (
                              <div
                                key={sec.section_key}
                                className="text-xs p-2 rounded bg-secondary/30 flex justify-between items-center"
                              >
                                <div>
                                  <span className="font-medium text-foreground">Section {sec.section_number}</span>
                                  <span className="text-muted-foreground ml-2">{sec.day_time_raw}</span>
                                </div>
                                <Badge
                                  variant="secondary"
                                  className={
                                    sec.is_full
                                      ? "bg-destructive/20 text-destructive"
                                      : sec.available_seats < 10
                                      ? "bg-warning/20 text-warning"
                                      : "bg-success/20 text-success"
                                  }
                                >
                                  {sec.available_seats}/{sec.capacity}
                                </Badge>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
      </div>
      {/* TEASER WATCHLIST DIALOG */}
      <Dialog open={showTeaserDialog} onOpenChange={setShowTeaserDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Public Watchlist Preview</DialogTitle>
            <DialogDescription>
              Enter your email to receive a demo notification if a seat opens in this course section.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Email Address</label>
              <Input
                placeholder="student@example.com"
                type="email"
                value={teaserEmail}
                onChange={(e) => setTeaserEmail(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowTeaserDialog(false)}>Cancel</Button>
            <Button onClick={submitTeaserWatchlist}>Notify Me</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

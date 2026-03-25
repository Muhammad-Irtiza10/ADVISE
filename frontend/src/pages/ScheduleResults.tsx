import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { ScheduleOption } from "@/types/course";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ChevronLeft, ChevronRight, AlertCircle, Download, CalendarDays, List, Trash2 } from "lucide-react";
import { parseTimeSlots, timeToMinutes, getDayPattern } from "@/services/scheduleService";
import { useToast } from "@/hooks/use-toast";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import html2canvas from "html2canvas";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const HOURS = Array.from({ length: 13 }, (_, i) => i + 8); // 8AM to 8PM

const COLORS = [
  "bg-primary/30 border-primary/50 text-primary",
  "bg-warning/30 border-warning/50 text-warning",
  "bg-destructive/30 border-destructive/50 text-destructive",
  "bg-success/30 border-success/50 text-success",
  "bg-[hsl(262,80%,60%)]/30 border-[hsl(262,80%,60%)]/50 text-[hsl(262,80%,60%)]",
  "bg-[hsl(200,80%,50%)]/30 border-[hsl(200,80%,50%)]/50 text-[hsl(200,80%,50%)]",
];

interface ScheduleExportMeta {
  studentName: string;
  studentId: string;
  generatedByAdvisor: boolean;
}

const csvEscape = (value: string | number | null | undefined): string => {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
};

function parseSlots(raw: string) {
  const slots = parseTimeSlots(raw);
  return slots.map((slot) => ({
    day: slot.day,
    start: timeToMinutes(slot.start),
    end: timeToMinutes(slot.end),
    label: `${slot.start}-${slot.end}`,
  }));
}

export default function ScheduleResults() {
  const [schedules, setSchedules] = useState<ScheduleOption[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [view, setView] = useState<"calendar" | "list">("calendar");
  const [exportMeta, setExportMeta] = useState<ScheduleExportMeta | null>(null);
  const [showClearDialog, setShowClearDialog] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();
  const calendarExportRef = useRef<HTMLDivElement | null>(null);
  const isTeaser = window.location.pathname.includes('/teaser');
  const userType = isTeaser ? "student" : localStorage.getItem("user_type") || "student";
  const canClearSchedules = isTeaser || userType === "advisor" || userType === "student";

  useEffect(() => {
    const data = sessionStorage.getItem("scheduleResults");
    if (data) {
      try {
        setSchedules(JSON.parse(data));
      } catch {
        setSchedules([]);
      }
    }

    const metaData = sessionStorage.getItem("scheduleResultsMeta");
    if (metaData) {
      try {
        setExportMeta(JSON.parse(metaData));
      } catch {
        setExportMeta(null);
      }
    } else {
      setExportMeta(null);
    }
  }, []);

  const currentSchedule = schedules[currentIndex];

  const colorMap = useMemo(() => {
    if (!currentSchedule) return new Map<string, string>();
    const map = new Map<string, string>();
    const codes = [...new Set(currentSchedule.sections.map((s) => s.course_code))];
    codes.forEach((code, i) => map.set(code, COLORS[i % COLORS.length]));
    return map;
  }, [currentSchedule]);

  const calendarEvents = useMemo(() => {
    if (!currentSchedule) return [];
    return currentSchedule.sections.flatMap((sec) =>
      parseSlots(sec.day_time_raw).map((slot) => ({
        ...slot,
        code: sec.course_code,
        section: sec.section_number,
        color: colorMap.get(sec.course_code) || COLORS[0],
      }))
    );
  }, [currentSchedule, colorMap]);

  const exportCSV = () => {
    if (!currentSchedule) return;
    const metadataLines =
      exportMeta && exportMeta.generatedByAdvisor
        ? `Student Name,${csvEscape(exportMeta.studentName)}\nStudent ID,${csvEscape(exportMeta.studentId)}\n\n`
        : "";

    const header = "Course Code,Section,Title,Instructor,Days/Time\n";
    const rows = currentSchedule.sections
      .map(
        (s) => `${csvEscape(s.course_code)},${csvEscape(s.section_number)},${csvEscape(s.course_title)},${csvEscape(s.teacher)},${csvEscape(s.day_time_raw)}`
      )
      .join("\n");
    const blob = new Blob([metadataLines + header + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `schedule-${currentIndex + 1}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPDF = () => {
    if (!currentSchedule) return;

    const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
    const marginLeft = 40;
    let y = 42;

    doc.setFontSize(16);
    doc.text(`Generated Schedule ${currentIndex + 1}`, marginLeft, y);
    y += 18;

    if (exportMeta && exportMeta.generatedByAdvisor) {
      doc.setFontSize(11);
      doc.text(`Student Name: ${exportMeta.studentName}`, marginLeft, y);
      y += 14;
      doc.text(`Student ID: ${exportMeta.studentId}`, marginLeft, y);
      y += 16;
    }

    autoTable(doc, {
      startY: y,
      head: [["Course Code", "Section", "Title", "Instructor", "Days/Time"]],
      body: currentSchedule.sections.map((section) => [
        section.course_code,
        section.section_number,
        section.course_title,
        section.teacher,
        section.day_time_raw,
      ]),
      styles: {
        fontSize: 9,
        cellPadding: 4,
      },
      headStyles: {
        fillColor: [31, 41, 55],
      },
      margin: { left: marginLeft, right: marginLeft },
      tableWidth: "auto",
    });

    doc.save(`schedule-${currentIndex + 1}.pdf`);
  };

  const exportCalendarAsImage = async () => {
    if (view !== "calendar") {
      toast({
        title: "Switch to Calendar View",
        description: "Open the calendar view first, then export the image.",
        variant: "destructive",
      });
      return;
    }

    const node = calendarExportRef.current;
    if (!node) {
      toast({
        title: "Calendar Not Ready",
        description: "Please try again in a moment.",
        variant: "destructive",
      });
      return;
    }

    try {
      const canvas = await html2canvas(node, {
        backgroundColor: "#0b1220",
        scale: 2,
        useCORS: true,
      });

      const imageUrl = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.href = imageUrl;
      link.download = `schedule-${currentIndex + 1}-calendar.png`;
      link.click();
    } catch (error) {
      console.error("Failed to export calendar image:", error);
      toast({
        title: "Export Failed",
        description: "Could not download calendar image. Please try again.",
        variant: "destructive",
      });
    }
  };

  const clearGeneratedSchedules = () => {
    sessionStorage.removeItem("scheduleResults");
    sessionStorage.removeItem("scheduleResultsMeta");
    setSchedules([]);
    setExportMeta(null);
    setCurrentIndex(0);
    setShowClearDialog(false);
  };

  if (schedules.length === 0) {
    return (
      <div className="p-6 lg:p-8 max-w-7xl mx-auto flex flex-col items-center justify-center py-24 animate-fade-in">
        <div className="glass-card p-8 text-center max-w-md">
          <AlertCircle className="h-12 w-12 text-warning mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-foreground mb-2">No Schedules Generated</h2>
          <p className="text-muted-foreground mb-4">
            {sessionStorage.getItem("scheduleResults")
              ? "No conflict-free schedules found. Try changing your preferences."
              : "Build your course preferences first and generate schedules."}
          </p>
          <Button onClick={() => navigate(isTeaser ? "/teaser/seat-availability" : "/dashboard/seat-availability")}>Go to Seat Availability</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-6 animate-fade-in">
      <AlertDialog open={showClearDialog} onOpenChange={setShowClearDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear Generated Schedules?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove all generated schedules stored in this browser session.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={clearGeneratedSchedules}>Clear</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Button variant="ghost" size="sm" className="h-auto p-0 text-muted-foreground hover:text-foreground mb-2" onClick={() => navigate(isTeaser ? "/teaser/seat-availability" : "/dashboard/seat-availability")}>
              <ChevronLeft className="h-4 w-4 mr-1" /> Back to Seat Availability
            </Button>
          </div>
          <h1 className="text-2xl font-bold text-foreground">Generated Schedules</h1>
          <p className="text-muted-foreground mt-1">
            {schedules.length} conflict-free schedule{schedules.length !== 1 ? "s" : ""} found
          </p>
          {exportMeta?.generatedByAdvisor && (
            <p className="text-sm text-cyan-300/90 mt-2">
              Student: {exportMeta.studentName} (ID: {exportMeta.studentId})
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {canClearSchedules && (
            <Button variant="destructive" size="sm" onClick={() => setShowClearDialog(true)}>
              <Trash2 className="h-4 w-4 mr-1" /> Clear
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={exportCSV}>
            <Download className="h-4 w-4 mr-1" /> CSV
          </Button>
          <Button variant="outline" size="sm" onClick={exportPDF}>
            <Download className="h-4 w-4 mr-1" /> PDF
          </Button>
          <Button variant="outline" size="sm" onClick={exportCalendarAsImage}>
            <Download className="h-4 w-4 mr-1" /> Calendar Image
          </Button>
          <div className="flex bg-secondary rounded-lg p-0.5">
            <button
              onClick={() => setView("calendar")}
              className={`p-1.5 rounded-md transition-colors ${
                view === "calendar" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <CalendarDays className="h-4 w-4" />
            </button>
            <button
              onClick={() => setView("list")}
              className={`p-1.5 rounded-md transition-colors ${
                view === "list" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Schedule selector */}
      <div className="glass-card p-3 flex items-center justify-center gap-4">
        <Button
          variant="outline"
          size="icon"
          onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
          disabled={currentIndex === 0}
          className="h-8 w-8"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="text-sm font-medium text-foreground">
          Schedule {currentIndex + 1} of {schedules.length}
        </span>
        <Button
          variant="outline"
          size="icon"
          onClick={() => setCurrentIndex((i) => Math.min(schedules.length - 1, i + 1))}
          disabled={currentIndex === schedules.length - 1}
          className="h-8 w-8"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {view === "list" ? (
        /* List view */
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary/30">
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Code</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Section</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Title</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Instructor</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Days/Times</th>
                  <th className="text-left px-4 py-3 font-medium text-muted-foreground">Seats</th>
                </tr>
              </thead>
              <tbody>
                {currentSchedule.sections.map((s) => (
                  <tr key={s.section_key} className="border-b border-border/50">
                    <td className="px-4 py-3 font-medium text-foreground">{s.course_code}</td>
                    <td className="px-4 py-3 text-muted-foreground">{s.section_number}</td>
                    <td className="px-4 py-3 text-foreground">{s.course_title}</td>
                    <td className="px-4 py-3 text-muted-foreground">{s.teacher}</td>
                    <td className="px-4 py-3 text-muted-foreground">{s.day_time_raw}</td>
                    <td className="px-4 py-3">
                      <Badge
                        variant="secondary"
                        className={
                          s.is_full
                            ? "bg-destructive/20 text-destructive border-destructive/30"
                            : s.available_seats < 10
                            ? "bg-warning/20 text-warning border-warning/30"
                            : "bg-success/20 text-success border-success/30"
                        }
                      >
                        {s.available_seats}/{s.capacity}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Calendar view */
        <div ref={calendarExportRef} className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <div className="min-w-[700px]">
              {/* Day headers */}
              <div className="grid grid-cols-[70px_repeat(6,1fr)] border-b border-border">
                <div className="px-2 py-3 text-xs font-medium text-muted-foreground">Time</div>
                {DAYS.map((d) => (
                  <div key={d} className="px-2 py-3 text-center text-xs font-medium text-muted-foreground">
                    {d}
                  </div>
                ))}
              </div>

              {/* Time rows */}
              <div className="relative">
                {HOURS.map((hour) => (
                  <div key={hour} className="grid grid-cols-[70px_repeat(6,1fr)] border-b border-border/30">
                    <div className="px-2 py-2 text-xs text-muted-foreground">
                      {hour > 12 ? hour - 12 : hour}:00 {hour >= 12 ? "PM" : "AM"}
                    </div>
                    {DAYS.map((day) => (
                      <div key={`${hour}-${day}`} className="border-l border-border/30 min-h-[60px]"></div>
                    ))}
                  </div>
                ))}

                {/* Event blocks */}
                {calendarEvents.map((event, idx) => {
                  const dayIndex = DAYS.indexOf(event.day);
                  if (dayIndex === -1) return null;
                  const startHour = Math.floor(event.start / 60);
                  const startMinute = event.start % 60;
                  const duration = event.end - event.start;
                  const topOffset = ((startHour - 8) * 60 + startMinute) * (60 / 60);
                  const height = (duration * 60) / 60;

                  return (
                    <div
                      key={idx}
                      className={`absolute rounded-md border-2 ${event.color} px-2 py-1 text-xs font-medium overflow-hidden`}
                      style={{
                        left: `calc(70px + ${dayIndex} * (100% - 70px) / 6 + 4px)`,
                        width: `calc((100% - 70px) / 6 - 8px)`,
                        top: `${topOffset}px`,
                        height: `${height}px`,
                      }}
                    >
                      <div className="font-semibold">{event.code}</div>
                      <div className="text-[10px] opacity-80">Sec {event.section}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}



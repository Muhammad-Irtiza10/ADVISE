import { Section, Term } from "@/types/course";
import { MOCK_SECTIONS } from "@/data/mockData";

const API_BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/$/, "");
const IS_DEV = import.meta.env.DEV;

interface RetryOptions {
  timeoutMs: number;
  retries: number;
  initialDelayMs: number;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function isRetriableStatus(status: number): boolean {
  return status === 408 || status === 425 || status === 429 || (status >= 500 && status <= 599);
}

function isRetriableNetworkError(error: unknown): boolean {
  if (error instanceof DOMException) {
    return error.name === "AbortError" || error.name === "TimeoutError";
  }
  return error instanceof TypeError;
}

async function fetchJsonWithRetry(url: string, options: RetryOptions): Promise<any> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= options.retries; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(options.timeoutMs) });

      if (!response.ok) {
        if (isRetriableStatus(response.status) && attempt < options.retries) {
          const delay = options.initialDelayMs * Math.pow(2, attempt);
          await sleep(delay);
          continue;
        }
        throw new Error(`Request failed (${response.status} ${response.statusText})`);
      }

      return await response.json();
    } catch (error) {
      lastError = error;

      if (!isRetriableNetworkError(error) || attempt >= options.retries) {
        break;
      }

      const delay = options.initialDelayMs * Math.pow(2, attempt);
      await sleep(delay);
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Request failed after retries");
}

// Terms are now fetched from backend API
// Use fetchTermsFromAPI() to get available terms
export let TERMS: Term[] = [
  {
    id: "2026SP",
    name: "Spring 2026",
  },
];

/**
 * Fetch available terms from the backend
 */
export async function fetchTermsFromAPI(): Promise<Term[]> {
  try {
    const data = await fetchJsonWithRetry(`${API_BASE_URL}/api/schedule/terms/`, {
      timeoutMs: 20000,
      retries: 3,
      initialDelayMs: 2000,
    });
    
    // Transform API response to Term interface
    const terms = data.map((item: any) => ({
      id: item.term_code,
      name: item.term_name,
    }));
    
    // Update the exported TERMS array
    TERMS = terms;
    
    return terms;
  } catch (error) {
    console.error("Error fetching terms:", error);
    if (IS_DEV) {
      // Keep local development convenient when backend is down.
      return TERMS;
    }
    throw error;
  }
}

/**
 * Fetch courses from the backend Django API
 * Endpoint: /api/flowchart/schedule/?term=2026SP
 * Falls back to mock data if API is unavailable
 */
export async function fetchCoursesFromAPI(termCode: string): Promise<Section[]> {
  try {
    const data = await fetchJsonWithRetry(`${API_BASE_URL}/api/schedule/courses/?term=${termCode}`, {
      timeoutMs: 45000,
      retries: 2,
      initialDelayMs: 3000,
    }); // Render cold starts + upstream scraping can be slow

    // The backend returns { sections: [...], term: "...", total_sections: ... }
    const sections = data.sections || [];

    // Transform the API response to match our Section interface
    return sections.map((item: any) => ({
      course_code: item.course_code || "",
      section_number: item.section_number || "",
      course_title: item.course_title || "",
      credits: typeof item.credits === "number" ? item.credits : parseInt(item.credits || "0", 10),
      available_seats: typeof item.available_seats === "number" ? item.available_seats : parseInt(item.available_seats || "0", 10),
      registered: typeof item.registered === "number" ? item.registered : parseInt(item.registered || "0", 10),
      capacity: item.capacity || 0,
      is_full: item.is_full || false,
      teacher: item.teacher || "",
      day_time_raw: item.day_time_raw || "",
      term: item.term || termCode,
      section_key: item.section_key || `${termCode}|${item.course_code}|${item.section_number}`,
    }));
  } catch (error) {
    if (IS_DEV) {
      console.warn("API unavailable, using mock data:", error);
      return MOCK_SECTIONS.filter((s) => s.term === termCode);
    }
    throw error;
  }
}

/**
 * Parse day/time/room field into time slots
 * Example: "Mon 9:00AM-10:15AM On G-204, Wed 9:00AM-10:15AM On G-204"
 */
export function parseTimeSlots(dayTimeRaw: string): { day: string; start: string; end: string }[] {
  if (!dayTimeRaw || typeof dayTimeRaw !== "string" || dayTimeRaw.trim() === "") {
    return [];
  }

  const slots: { day: string; start: string; end: string }[] = [];
  const parts = dayTimeRaw.split(",").map((p) => p.trim());

  for (const part of parts) {
    const match = part.match(/(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+(\d{1,2}:\d{2}[AP]M)-(\d{1,2}:\d{2}[AP]M)/);
    if (match) {
      slots.push({ day: match[1], start: match[2], end: match[3] });
    }
  }

  return slots;
}

/**
 * Convert time string like '9:00AM' to minutes since midnight
 */
export function timeToMinutes(timeStr: string): number {
  const match = timeStr.match(/(\d+):(\d+)(AM|PM)/);
  if (!match) return 0;

  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const period = match[3];

  if (period === "PM" && hours !== 12) {
    hours += 12;
  }
  if (period === "AM" && hours === 12) {
    hours = 0;
  }

  return hours * 60 + minutes;
}

/**
 * Check if two time slots conflict
 */
export function hasTimeConflict(
  slot1: { day: string; start: string; end: string },
  slot2: { day: string; start: string; end: string }
): boolean {
  if (slot1.day !== slot2.day) {
    return false;
  }

  const s1Start = timeToMinutes(slot1.start);
  const s1End = timeToMinutes(slot1.end);
  const s2Start = timeToMinutes(slot2.start);
  const s2End = timeToMinutes(slot2.end);

  // Conflicts if one starts before the other ends
  return !(s1End <= s2Start || s2End <= s1Start);
}

/**
 * Check if two sections have any time conflicts
 */
export function sectionsConflict(section1: Section, section2: Section): boolean {
  const slots1 = parseTimeSlots(section1.day_time_raw);
  const slots2 = parseTimeSlots(section2.day_time_raw);

  for (const slot1 of slots1) {
    for (const slot2 of slots2) {
      if (hasTimeConflict(slot1, slot2)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Extract day pattern from time slots (e.g., 'Mon/Wed' or 'Tue/Thu')
 */
export function getDayPattern(slots: { day: string; start: string; end: string }[]): string {
  if (!slots || slots.length === 0) {
    return "No Schedule";
  }

  const days = [...new Set(slots.map((slot) => slot.day))].sort();
  return days.join("/");
}

/**
 * Generate all possible schedule combinations without conflicts
 */
export function generateSchedules(sectionsByCourse: Map<string, Section[]>): Section[][] {
  const courses = Array.from(sectionsByCourse.keys());
  if (courses.length === 0) return [];

  const results: Section[][] = [];

  function backtrack(courseIndex: number, currentSchedule: Section[]) {
    if (courseIndex === courses.length) {
      results.push([...currentSchedule]);
      return;
    }

    const courseSections = sectionsByCourse.get(courses[courseIndex]) || [];

    for (const section of courseSections) {
      // Check if this section conflicts with any section in current schedule
      let hasConflict = false;
      for (const existingSection of currentSchedule) {
        if (sectionsConflict(section, existingSection)) {
          hasConflict = true;
          break;
        }
      }

      if (!hasConflict) {
        currentSchedule.push(section);
        backtrack(courseIndex + 1, currentSchedule);
        currentSchedule.pop();
      }
    }
  }

  backtrack(0, []);
  return results;
}

/**
 * Detect which courses have conflicting time slots
 * Returns detailed conflict information for debugging
 */
export function detectCourseConflicts(sectionsByCourse: Map<string, Section[]>): Array<{
  course1: string;
  course2: string;
  course1Title: string;
  course2Title: string;
  course1Instructor: string;
  course2Instructor: string;
  course1Days: string;
  course2Days: string;
  conflictTimes: Array<{
    day: string;
    time1: string;
    time2: string;
  }>;
}> {
  const courses = Array.from(sectionsByCourse.keys());
  const conflicts: Array<any> = [];

  // Check every pair of courses
  for (let i = 0; i < courses.length; i++) {
    for (let j = i + 1; j < courses.length; j++) {
      const course1 = courses[i];
      const course2 = courses[j];

      const sections1 = sectionsByCourse.get(course1) || [];
      const sections2 = sectionsByCourse.get(course2) || [];

      // Check if ALL sections of these courses conflict
      let allConflict = true;

      for (const section1 of sections1) {
        let hasNonConflict = false;
        for (const section2 of sections2) {
          if (!sectionsConflict(section1, section2)) {
            hasNonConflict = true;
            break;
          }
        }
        if (hasNonConflict) {
          allConflict = false;
          break;
        }
      }

      // If all sections conflict, gather details
      if (allConflict && sections1.length > 0 && sections2.length > 0) {
        const section1 = sections1[0];
        const section2 = sections2[0];

        const conflictingTimes: Array<{ day: string; time1: string; time2: string }> = [];
        const slots1 = parseTimeSlots(section1.day_time_raw);
        const slots2 = parseTimeSlots(section2.day_time_raw);

        for (const slot1 of slots1) {
          for (const slot2 of slots2) {
            if (hasTimeConflict(slot1, slot2)) {
              conflictingTimes.push({
                day: slot1.day,
                time1: `${slot1.start}-${slot1.end}`,
                time2: `${slot2.start}-${slot2.end}`,
              });
            }
          }
        }

        conflicts.push({
          course1,
          course2,
          course1Title: section1.course_title,
          course2Title: section2.course_title,
          course1Instructor: section1.teacher,
          course2Instructor: section2.teacher,
          course1Days: getDayPattern(slots1),
          course2Days: getDayPattern(slots2),
          conflictTimes: conflictingTimes,
        });
      }
    }
  }

  return conflicts;
}

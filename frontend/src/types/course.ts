export interface Section {
  course_code: string;
  section_number: string;
  course_title: string;
  credits: number;
  available_seats: number;
  registered: number;
  capacity: number;
  is_full: boolean;
  teacher: string;
  day_time_raw: string;
  term: string;
  section_key: string;
}

export interface CoursePreference {
  instructor: string | null;
  day_pattern: string | null;
}

export interface CourseSelections {
  [courseCode: string]: CoursePreference;
}

export interface ScheduleOption {
  sections: Section[];
}

export interface Term {
  id: string;
  name: string;
}

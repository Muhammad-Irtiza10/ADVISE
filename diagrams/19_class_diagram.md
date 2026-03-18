```mermaid
classDiagram
    %% Base User and Roles (Inheritance)
    class User {
        +int id
        +String username
        +String email
        +String password
        +String role
        +Date date_joined
        +login()
        +logout()
        +resetPassword()
    }

    class Student {
        +String student_id
        +float current_gpa
        +int total_credits
        +uploadTranscript()
        +generateSchedule()
        +bookAppointment()
    }

    class Advisor {
        +String advisor_id
        +String department
        +String office_location
        +setAvailability()
        +addMeetingNotes()
        +fetchStudentTranscript()
        +createTempTranscript()
        +clearTempTranscript()
        +generateStudentSchedule()
    }

    class Manager {
        +String manager_id
        +manageSystemSettings()
        +manageUsers()
        +addProgram()
        +addCoursePrerequisites()
        +viewReports()
    }

    User <|-- Student : inherits
    User <|-- Advisor : inherits
    User <|-- Manager : inherits

    %% Academic & Core Data Models
    class Program {
        +String program_code
        +String program_name
        +int required_credits
        +String description
    }

    class Course {
        +String course_code
        +String title
        +int credits
        +String description
        +getPrerequisites()
    }

    class CoursePrerequisite {
        +String requires_course_code
        +boolean is_corequisite
    }

    class Transcript {
        +int transcript_id
        +Date upload_date
        +String file_path
        +boolean is_temporary
        +parseTranscript()
        +calculateGPA()
    }

    class TranscriptRecord {
        +String term
        +String grade
        +boolean is_transfer
        +int points
    }

    %% Scheduling and Appointments
    class Schedule {
        +int schedule_id
        +String term
        +Date created_at
        +boolean is_finalized
        +exportSchedule()
    }

    class Appointment {
        +int appointment_id
        +Date meeting_date
        +Time meeting_time
        +String status
        +String meeting_notes
        +approve()
        +cancel()
    }

    class Feedback {
        +int feedback_id
        +String subject
        +String message
        +Date submitted_at
        +submitFeedback()
    }

    %% Relationships and Associations
    Manager "1" -- "*" Program : manages / adds
    Manager "1" -- "*" CoursePrerequisite : manages / adds
    
    Student "*" --> "1" Program : enrolled in
    Program "1" o-- "*" Course : contains

    Course "1" <-- "*" CoursePrerequisite : has
    Course "1" <-- "*" CoursePrerequisite : requires

    Student "1" *-- "1..*" Transcript : owns (permanent)
    Advisor "1" .. "*" Transcript : fetches / creates (temp)
    
    Transcript "1" *-- "*" TranscriptRecord : contains
    TranscriptRecord "*" --> "1" Course : references (completed)

    Student "1" --> "*" Schedule : creates / saves
    Advisor "1" --> "*" Schedule : generates / views
    Schedule "*" --> "*" Course : includes

    Student "1" -- "*" Appointment : requests
    Advisor "1" -- "*" Appointment : hosts

    Student "1" -- "*" Feedback : submits
```
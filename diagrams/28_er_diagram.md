```mermaid
erDiagram
    %% Core Users
    USER ||--o| STUDENT : "extends"
    USER ||--o| ADVISOR : "extends"
    USER ||--o| MANAGER : "extends"

    %% Academics
    PROGRAM ||--|{ STUDENT : "enrolls"
    PROGRAM ||--|{ COURSE : "contains"
    COURSE ||--o{ COURSE_PREREQ : "has prerequisite"

    %% Transcripts
    STUDENT ||--|{ TRANSCRIPT : "owns"
    TRANSCRIPT ||--|{ TRANSCRIPT_RECORD : "contains"
    TRANSCRIPT_RECORD }o--|| COURSE : "references"

    %% Scheduling
    STUDENT ||--|{ SCHEDULE : "creates"
    SCHEDULE ||--|{ SCHEDULE_COURSE : "contains"
    SCHEDULE_COURSE }o--|| COURSE : "references"

    %% Advising
    STUDENT ||--o{ APPOINTMENT : "requests"
    ADVISOR ||--o{ APPOINTMENT : "hosts"

    %% Exact Model attributes (Logical Level)
    USER {
        int id PK
        string email
        string password_hash
        string role
        boolean is_active
    }
    
    STUDENT {
        int id PK
        int user_id FK
        string program_code FK
        float current_gpa
        int total_credits
    }
    
    ADVISOR {
        int id PK
        int user_id FK
        string department
    }
    
    PROGRAM {
        string program_code PK
        string title
        int max_credits
    }

    COURSE {
        string course_code PK
        string title
        int credits
    }

    TRANSCRIPT {
        int id PK
        int student_id FK
        date upload_date
        boolean is_temporary
    }

    TRANSCRIPT_RECORD {
        int id PK
        int transcript_id FK
        string course_code FK
        string grade
        int points
    }

    APPOINTMENT {
        int id PK
        int student_id FK
        int advisor_id FK
        datetime scheduled_time
        string status
        string notes
    }
```